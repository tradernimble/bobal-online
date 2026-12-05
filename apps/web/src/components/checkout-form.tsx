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

const fieldClass =
  "min-h-12 w-full rounded-bobal border border-[#dcded7] bg-white px-3.5 py-2.5 font-poppins text-sm text-bobal-teal outline-none focus:border-bobal-orange focus:outline-2 focus:outline-bobal-orange/35";
const labelClass = "grid gap-2 font-poppins text-[13px] font-bold text-[#40534b]";
const cardClass = "rounded-2xl border border-[#e9e3d8] bg-[#f7f5f2] p-6";
const ctaClass =
  "inline-flex min-h-[61px] w-full items-center justify-center rounded-bobal border-0 bg-bobal-orange px-7 font-poppins text-xl font-bold text-white hover:bg-[#e4570c] disabled:cursor-wait disabled:opacity-60";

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
    <form className="grid grid-cols-1 items-start gap-7 lg:grid-cols-[minmax(0,1.2fr)_380px]" onSubmit={submit}>
      <div className="grid gap-[18px]">
        <fieldset className={cardClass} disabled={Boolean(heldBooking)}>
          <h2 className="m-0 mb-2 font-poppins text-[22px] font-bold text-bobal-teal">Ticket for</h2>
          <p className="m-0 text-sm text-[#707070]">{session?.user?.email ?? "username.surname@gmail.com"}</p>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className={labelClass}>
              Name of ticket
              <input
                className={fieldClass}
                name="attendeeName"
                autoComplete="name"
                placeholder="Username Surname"
                defaultValue={session?.user?.name ?? ""}
                required
              />
            </label>
            <label className={labelClass}>
              Mobile Number
              <input
                className={fieldClass}
                name="attendeeMobile"
                type="tel"
                autoComplete="tel"
                placeholder="9000000000"
                required
              />
            </label>
            <label className={labelClass}>
              Book tickets for
              <select
                className={fieldClass}
                value={quantity}
                onChange={(event) => setQuantity(Number(event.target.value))}
              >
                {Array.from({ length: maxQuantity }, (_, index) => index + 1).map((count) => (
                  <option key={count} value={count}>{count} Person{count > 1 ? "s" : ""}</option>
                ))}
              </select>
            </label>
            <div>
              <span className={labelClass}>Select Type of Ticket</span>
              {tickets.length > 0 ? (
                <div className="mt-2 flex flex-wrap gap-2.5" role="radiogroup" aria-label="Ticket type">
                  {tickets.map((item) => {
                    const itemPrice = item.pricePaise !== undefined || item.priceInPaise !== undefined
                      ? formatPaise(item.pricePaise ?? item.priceInPaise)
                      : formatPrice(item.price);
                    const selected = (ticket?.id ?? "") === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        className={`inline-flex min-h-12 items-center gap-2 rounded-bobal border px-4 font-poppins text-sm ${
                          selected
                            ? "border-bobal-teal bg-bobal-teal text-white"
                            : "border-[#dcded7] bg-white text-bobal-teal"
                        }`}
                        disabled={item.remaining === 0 || item.inventory === 0}
                        onClick={() => setTicketId(item.id)}
                      >
                        <span
                          className={`size-4 rounded-full border-2 ${
                            selected
                              ? "border-white shadow-[inset_0_0_0_4px_white]"
                              : "border-bobal-teal/45"
                          }`}
                          aria-hidden="true"
                        />
                        {itemPrice}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="inline-notice mt-2">Ticket types will be available when this show is configured for booking.</p>
              )}
            </div>
            <label className={`${labelClass} sm:col-span-2`}>
              Email address
              <input
                className={fieldClass}
                name="attendeeEmail"
                type="email"
                autoComplete="email"
                defaultValue={session?.user?.email ?? ""}
                required
              />
            </label>
            {slots.length > 1 ? (
              <label className={`${labelClass} sm:col-span-2`}>
                Showtime
                <select
                  className={fieldClass}
                  value={selectedShowtime}
                  onChange={(event) => {
                    setSelectedShowtime(event.target.value);
                    const nextSlot = slots.find((slot) => slot.id === event.target.value);
                    setTicketId(nextSlot?.ticketTypes?.[0]?.id ?? "");
                    setQuantity(1);
                  }}
                >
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

        <section className={cardClass}>
          <h2 className="m-0 mb-2 font-poppins text-[22px] font-bold text-bobal-teal">Pay with</h2>
          <p className="m-0 text-sm text-[#707070]">
            Card and UPI details are entered only in Razorpay Checkout (not stored by Bobal).
          </p>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <span className={labelClass}>Payment method</span>
              <div className={`${fieldClass} mt-2 flex items-center text-[#707070]`}>
                UPI - Phone Pay, Gpay, Paytm
              </div>
            </div>
            <div>
              <span className={labelClass}>Handled by Razorpay</span>
              <div className={`${fieldClass} mt-2 flex items-center text-[#707070]`}>
                Cards · UPI · Netbanking
              </div>
            </div>
          </div>
        </section>
      </div>

      <aside className="sticky top-4 rounded-2xl border border-[#e9e3d8] bg-white p-6 text-[#68756e] max-lg:static">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          className="mb-3.5 h-[180px] w-full rounded-xl object-cover"
          src={show.imageUrl ?? show.coverImageUrl ?? show.mediaUrl ?? "/figma/upcoming-main.png"}
          alt=""
        />
        <h2 className="m-0 mb-1 font-poppins text-lg font-bold text-bobal-teal">{showLabel}</h2>
        <p className="m-0 text-sm text-bobal-ink">⌖ {venueName}</p>
        <p className="mt-2 flex flex-wrap items-center gap-2 text-sm">
          {when
            ? new Date(when).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })
            : "Sunday, 20th December"}
          <span className="inline-flex min-h-8 items-center rounded-bobal border border-bobal-teal/20 bg-bobal-teal/5 px-3 text-[13px] font-bold text-bobal-teal">
            {when
              ? new Date(when).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })
              : "6:30 – 8:30"}
          </span>
        </p>
        <div className="mt-4 flex justify-between gap-3 border-b border-[#e9e3d8] py-3 text-sm">
          <span>Tickets</span>
          <strong className="text-right text-bobal-teal">
            {bookedAmounts ? formatPaise(bookedAmounts.ticketTotalPaise) : price !== undefined ? formatPrice(feePreview * quantity) : "—"}
          </strong>
        </div>
        <div className="flex justify-between gap-3 border-b border-[#e9e3d8] py-3 text-sm">
          <span>Bobal fee</span>
          <strong className="text-right text-bobal-teal">
            {bookedAmounts ? formatPaise(bookedAmounts.platformFeePaise) : "After hold"}
          </strong>
        </div>
        <div className="flex justify-between gap-3 border-b border-[#e9e3d8] py-3 text-sm">
          <span>GST</span>
          <strong className="text-right text-bobal-teal">
            {bookedAmounts ? formatPaise(bookedAmounts.gstPaise) : "After hold"}
          </strong>
        </div>
        <div className="mt-2 flex justify-between gap-3 py-3 text-[15px] font-bold text-bobal-teal">
          <span>To Pay</span>
          <strong className="font-poppins text-xl font-extrabold">
            {bookedAmounts ? formatPaise(bookedAmounts.totalPaise) : "After hold"}
          </strong>
        </div>
        {error && <p className="form-error" role="alert">{error}</p>}
        {!session && (
          <p className="inline-notice">
            Sign in is required to complete secure payment.{" "}
            <Link
              className="font-bold text-bobal-orange"
              href={`/signin?next=${encodeURIComponent(`/checkout/${show.id}${selectedShowtime ? `?showtimeId=${selectedShowtime}` : ""}`)}`}
            >
              Sign in
            </Link>
          </p>
        )}
        <button className={ctaClass} type="submit" disabled={pending || !ticket || availableTickets === 0}>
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
