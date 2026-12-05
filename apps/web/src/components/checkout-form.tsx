"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  apiRequest,
  formatPaise,
  formatPrice,
  readSession,
  type AuthSession,
  type CatalogShow,
} from "@/lib/api";

interface CheckoutFormProps {
  show: CatalogShow;
  showtimeId?: string;
}

interface BookingResponse {
  id?: string;
  bookingId?: string;
  ticketTotalPaise?: number | string;
  platformFeePaise?: number | string;
  gstPaise?: number | string;
  totalPaise?: number | string;
  ticketReference?: string;
  ticketRef?: string;
  amountBreakdown?: Record<string, number>;
  pricing?: Record<string, number>;
  booking?: BookingResponse;
  data?: BookingResponse;
}

interface RazorpayOrder {
  id?: string;
  orderId?: string;
  keyId?: string;
  key_id?: string;
  amount?: number;
  currency?: string;
}

interface HeldBooking {
  id: string;
  ticketReference?: string;
  attendeeName: string;
  attendeeMobile: string;
  attendeeEmail: string;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open(): void;
    };
  }
}

export function CheckoutForm({ show, showtimeId: preferredShowtime }: CheckoutFormProps) {
  const router = useRouter();
  const slots = show.showtimes ?? [];
  const [selectedShowtime, setSelectedShowtime] = useState(
    preferredShowtime ?? slots[0]?.id ?? "",
  );
  const selectedSlot = slots.find((slot) => slot.id === selectedShowtime) ?? slots[0];
  const tickets = selectedSlot?.ticketTypes ?? [];
  const [ticketId, setTicketId] = useState(tickets[0]?.id ?? "");
  const ticket = tickets.find((item) => item.id === ticketId) ?? tickets[0];
  const [quantity, setQuantity] = useState(1);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [bookedAmounts, setBookedAmounts] = useState<Record<string, number> | null>(null);
  const [heldBooking, setHeldBooking] = useState<HeldBooking | null>(null);
  const [session, setSession] = useState<AuthSession | null>(null);

  useEffect(() => {
    setSession(readSession());
  }, []);

  const pricePaise = ticket?.pricePaise ?? ticket?.priceInPaise;
  const price = pricePaise !== undefined
    ? Number(pricePaise) / 100
    : ticket?.price;
  const availableTickets = ticket?.remaining ?? ticket?.inventory;
  const maxQuantity = Math.min(10, availableTickets ?? 10);
  const feePreview = useMemo(() => {
    return price ?? 0;
  }, [price]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    const session = readSession();
    if (!session) {
      setError("Sign in to continue to secure payment.");
      setPending(false);
      return;
    }
    const formData = new FormData(event.currentTarget);
    const values: HeldBooking = heldBooking ?? {
      id: "",
      attendeeName: String(formData.get("attendeeName") ?? ""),
      attendeeMobile: String(formData.get("attendeeMobile") ?? ""),
      attendeeEmail: String(formData.get("attendeeEmail") ?? ""),
    };
    const headers: Record<string, string> = session
      ? { Authorization: `Bearer ${session.accessToken}` }
      : {};
    try {
      let bookingId = heldBooking?.id;
      if (!heldBooking) {
        const result = await apiRequest<BookingResponse>("bookings", {
          method: "POST",
          headers,
          body: JSON.stringify({
            showtimeId: selectedShowtime,
            ticketTypeId: ticket?.id,
            quantity,
            attendeeName: values.attendeeName,
            attendeeMobile: values.attendeeMobile,
            attendeeEmail: values.attendeeEmail,
          }),
        });
        const booking = result.booking ?? result.data ?? result;
        bookingId = booking.id ?? booking.bookingId;
        if (!bookingId) throw new Error("The booking service did not return a booking reference.");
        setHeldBooking({
          ...values,
          id: bookingId,
          ticketReference: booking.ticketReference ?? booking.ticketRef,
        });
        setBookedAmounts({
          ticketTotalPaise: Number(booking.ticketTotalPaise ?? booking.amountBreakdown?.ticketTotalPaise ?? 0),
          platformFeePaise: Number(booking.platformFeePaise ?? booking.amountBreakdown?.platformFeePaise ?? 0),
          gstPaise: Number(booking.gstPaise ?? booking.amountBreakdown?.gstPaise ?? 0),
          totalPaise: Number(booking.totalPaise ?? booking.amountBreakdown?.totalPaise ?? 0),
        });
        setPending(false);
        return;
      }
      if (!bookingId) throw new Error("The booking service did not return a booking reference.");

      const order = await apiRequest<RazorpayOrder>(`payments/bookings/${encodeURIComponent(bookingId)}/order`, {
        method: "POST",
        headers,
      });
      const orderId = order.id ?? order.orderId;
      const keyId = order.keyId ?? order.key_id ?? process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
      if (!orderId || !keyId) {
        const params = new URLSearchParams({
          bookingId,
          status: "pending",
          show: show.title ?? show.name ?? "Experience",
          ticket: ticket?.name ?? "Selected ticket",
          quantity: String(quantity),
          venue: show.venue?.name ?? show.venueName ?? "",
          showtime: selectedSlot?.startsAt ?? selectedSlot?.dateTime ?? "",
        });
        router.push(`/booking/confirmation?${params.toString()}`);
        return;
      }

      await loadRazorpay();
      if (!window.Razorpay) throw new Error("Razorpay Checkout could not be loaded.");
      const checkout = new window.Razorpay({
        key: keyId,
        order_id: orderId,
        amount: order.amount,
        currency: order.currency ?? "INR",
        name: "Bobal",
        description: show.title ?? show.name ?? "Ticket booking",
        prefill: {
          name: values.attendeeName,
          email: values.attendeeEmail,
          contact: values.attendeeMobile,
        },
        handler: async (payment: Record<string, string>) => {
          try {
            const verified = await apiRequest<BookingResponse>("payments/verify", {
              method: "POST",
              headers,
              body: JSON.stringify({ bookingId, ...payment }),
            });
            const confirmation = verified.booking ?? verified.data ?? verified;
            const reference = confirmation.ticketReference ?? confirmation.ticketRef ?? heldBooking.ticketReference;
            const params = new URLSearchParams({
              bookingId,
              status: "confirmed",
              show: show.title ?? show.name ?? "Experience",
              ticket: ticket?.name ?? "Selected ticket",
              quantity: String(quantity),
              venue: show.venue?.name ?? show.venueName ?? "",
              showtime: selectedSlot?.startsAt ?? selectedSlot?.dateTime ?? "",
            });
            if (reference) params.set("ticketReference", reference);
            router.push(`/booking/confirmation?${params.toString()}`);
          } catch (reason) {
            setError(reason instanceof Error ? reason.message : "Payment verification failed.");
          } finally {
            setPending(false);
          }
        },
        modal: {
          ondismiss: () => setPending(false),
        },
      });
      checkout.open();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to start checkout.");
      setPending(false);
    }
  }

  const venueName = show.venue?.name ?? show.venueName ?? "Ravindra Mandap";
  const showLabel = show.title ?? show.name ?? "Theater Name";
  const when = selectedSlot?.startsAt ?? selectedSlot?.dateTime;

  return (
    <form className="figma-checkout-layout" onSubmit={submit}>
      <div className="figma-checkout-main">
        <fieldset className="figma-checkout-card" disabled={Boolean(heldBooking)}>
          <h2>Ticket for</h2>
          <p className="figma-muted">{session?.user?.email ?? "username.surname@gmail.com"}</p>
          <div className="figma-checkout-grid">
            <label>
              Name of ticket
              <input name="attendeeName" autoComplete="name" defaultValue={session?.user?.name ?? ""} required />
            </label>
            <label>
              Mobile Number
              <input name="attendeeMobile" type="tel" autoComplete="tel" required />
            </label>
            <label>
              Book tickets for
              <select value={quantity} onChange={(event) => setQuantity(Number(event.target.value))}>
                {Array.from({ length: maxQuantity }, (_, index) => index + 1).map((count) => (
                  <option key={count} value={count}>{count} Person{count > 1 ? "s" : ""}</option>
                ))}
              </select>
            </label>
            <div>
              <span className="figma-field-label">Select Type of Ticket</span>
              {tickets.length > 0 ? (
                <div className="figma-ticket-types" role="radiogroup" aria-label="Ticket type">
                  {tickets.map((item) => {
                    const itemPrice = item.pricePaise !== undefined || item.priceInPaise !== undefined
                      ? formatPaise(item.pricePaise ?? item.priceInPaise)
                      : formatPrice(item.price);
                    const selected = (ticket?.id ?? "") === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        className={selected ? "is-selected" : undefined}
                        disabled={item.remaining === 0 || item.inventory === 0}
                        onClick={() => setTicketId(item.id)}
                      >
                        <span className="figma-radio" aria-hidden="true" />
                        {itemPrice}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="inline-notice">Ticket types will be available when this show is configured for booking.</p>
              )}
            </div>
            <label className="figma-full">
              Email address
              <input name="attendeeEmail" type="email" autoComplete="email" defaultValue={session?.user?.email ?? ""} required />
            </label>
            {slots.length > 1 ? (
              <label className="figma-full">
                Showtime
                <select value={selectedShowtime} onChange={(event) => {
                  setSelectedShowtime(event.target.value);
                  const nextSlot = slots.find((slot) => slot.id === event.target.value);
                  setTicketId(nextSlot?.ticketTypes?.[0]?.id ?? "");
                  setQuantity(1);
                }}>
                  {slots.map((slot) => (
                    <option value={slot.id} key={slot.id}>
                      {slot.startsAt ?? slot.dateTime ?? slot.id}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
          </div>
        </fieldset>

        <section className="figma-checkout-card">
          <h2>Pay with</h2>
          <p className="figma-muted">
            Card and UPI details are entered only in Razorpay Checkout (not stored by Bobal).
          </p>
          <div className="figma-pay-row">
            <div>
              <span className="figma-field-label">Payment method</span>
              <div className="figma-pay-fake">UPI - Phone Pay, Gpay, Paytm</div>
            </div>
            <div>
              <span className="figma-field-label">Handled by Razorpay</span>
              <div className="figma-pay-fake">Cards · UPI · Netbanking</div>
            </div>
          </div>
        </section>
      </div>

      <aside className="figma-checkout-summary">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={show.imageUrl ?? show.coverImageUrl ?? show.mediaUrl ?? "/figma/upcoming-main.png"} alt="" />
        <h2>{showLabel}</h2>
        <p>⌖ {venueName}</p>
        <p>
          {when
            ? new Date(when).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })
            : "Sunday, 20th December"}
          {" · "}
          <span className="figma-time-pill compact">
            {when
              ? new Date(when).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })
              : "6:30 - 8:30"}
          </span>
        </p>
        <div className="summary-line"><span>Tickets</span><strong>{bookedAmounts ? formatPaise(bookedAmounts.ticketTotalPaise) : price !== undefined ? formatPrice(feePreview * quantity) : "—"}</strong></div>
        <div className="summary-line"><span>Bobal fee</span><strong>{bookedAmounts ? formatPaise(bookedAmounts.platformFeePaise) : "After hold"}</strong></div>
        <div className="summary-line"><span>GST on fee</span><strong>{bookedAmounts ? formatPaise(bookedAmounts.gstPaise) : "After hold"}</strong></div>
        <div className="summary-total"><span>To Pay</span><strong>{bookedAmounts ? formatPaise(bookedAmounts.totalPaise) : "After hold"}</strong></div>
        {error && <p className="form-error" role="alert">{error}</p>}
        {!session && (
          <p className="inline-notice">
            Sign in is required to complete secure payment.{" "}
            <Link href={`/signin?next=${encodeURIComponent(`/checkout/${show.id}${selectedShowtime ? `?showtimeId=${selectedShowtime}` : ""}`)}`}>
              Sign in
            </Link>
          </p>
        )}
        <button className="figma-cta figma-cta-wide" type="submit" disabled={pending || !ticket || availableTickets === 0}>
          {pending ? "Starting…" : heldBooking ? "Confirm Payment" : "Hold tickets"}
        </button>
        <Link className="back-link" href={`/shows/${encodeURIComponent(show.id)}`}>← Back to show</Link>
      </aside>
    </form>
  );
}

async function loadRazorpay() {
  if (window.Razorpay) return;
  await new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Unable to load Razorpay Checkout."));
    document.body.appendChild(script);
  });
}
