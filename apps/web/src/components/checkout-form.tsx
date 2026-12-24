"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  apiRequest,
  formatPaise,
  formatPrice,
  mediaSrc,
  readSession,
  type AuthSession,
  type CatalogShow,
} from "@/lib/api";
import { bookingMobileError } from "@/lib/profile-mobile";
import { formatShowDateLong, formatShowTimeRange } from "@/lib/show-time";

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

function checkoutReturnPath(showId: string, showtimeId: string) {
  return `/checkout/${showId}${showtimeId ? `?showtimeId=${showtimeId}` : ""}`;
}

function checkoutSignInHref(showId: string, showtimeId: string) {
  return `/signin?next=${encodeURIComponent(checkoutReturnPath(showId, showtimeId))}`;
}

export function CheckoutForm({ show, showtimeId: preferredShowtime }: CheckoutFormProps) {
  const router = useRouter();
  const slots = show.showtimes ?? [];
  const [selectedShowtime, setSelectedShowtime] = useState(
    preferredShowtime ?? slots[0]?.id ?? "",
  );
  const selectedSlot = slots.find((slot) => slot.id === selectedShowtime) ?? slots[0];
  const tickets = (selectedSlot?.ticketTypes ?? []).filter((item) => item.active !== false);
  const [ticketId, setTicketId] = useState(tickets[0]?.id ?? "");
  const ticket = tickets.find((item) => item.id === ticketId) ?? tickets[0];
  const [quantity, setQuantity] = useState(1);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [bookedAmounts, setBookedAmounts] = useState<Record<string, number> | null>(null);
  const [heldBooking, setHeldBooking] = useState<HeldBooking | null>(null);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [attendeeMobile, setAttendeeMobile] = useState("");
  const [mobileError, setMobileError] = useState("");

  useEffect(() => {
    setSession(readSession());
  }, []);

  const pricePaise = ticket?.pricePaise ?? ticket?.priceInPaise;
  const price = pricePaise !== undefined
    ? Number(pricePaise) / 100
    : ticket?.price;
  const availableTickets = ticket?.remaining ?? ticket?.inventory;
  const maxQuantity = Math.min(10, availableTickets ?? 10);
  const unitPaise = pricePaise !== undefined
    ? Number(pricePaise)
    : price !== undefined
      ? Math.round(price * 100)
      : undefined;
  const previewPaise = unitPaise !== undefined && Number.isFinite(unitPaise) ? unitPaise * quantity : undefined;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const formData = new FormData(event.currentTarget);
    const mobileValue = heldBooking?.attendeeMobile ?? String(formData.get("attendeeMobile") ?? attendeeMobile);
    const nextMobileError = bookingMobileError(mobileValue);
    if (nextMobileError) {
      setMobileError(nextMobileError);
      return;
    }
    setMobileError("");
    setPending(true);
    const session = readSession();
    if (!session) {
      router.push(checkoutSignInHref(show.id, selectedShowtime));
      setPending(false);
      return;
    }
    const values: HeldBooking = heldBooking ?? {
      id: "",
      attendeeName: String(formData.get("attendeeName") ?? ""),
      attendeeMobile: mobileValue.trim(),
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
    <form
      className="grid grid-cols-1 items-start gap-7 lg:grid-cols-[minmax(0,1.2fr)_380px]"
      noValidate={!session}
      onSubmit={submit}
    >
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
                inputMode="numeric"
                placeholder="9000000000"
                value={attendeeMobile}
                aria-invalid={Boolean(mobileError)}
                aria-describedby={mobileError ? "attendee-mobile-error" : undefined}
                onChange={(event) => {
                  const next = event.target.value;
                  setAttendeeMobile(next);
                  setMobileError(next.trim() ? (bookingMobileError(next) ?? "") : "");
                }}
                required
              />
              {mobileError ? (
                <p className="form-error" id="attendee-mobile-error" role="alert">{mobileError}</p>
              ) : null}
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
            <label className={labelClass}>
              Select Type of Ticket
              <select
                className={fieldClass}
                value={ticket?.id ?? ""}
                disabled={tickets.length === 0}
                required={tickets.length > 0}
                onChange={(event) => setTicketId(event.target.value)}
              >
                {tickets.length === 0 ? (
                  <option value="">No ticket types for this showtime</option>
                ) : (
                  tickets.map((item) => {
                    const itemPrice = item.pricePaise !== undefined || item.priceInPaise !== undefined
                      ? formatPaise(item.pricePaise ?? item.priceInPaise)
                      : formatPrice(item.price);
                    const soldOut = item.remaining === 0 || item.inventory === 0;
                    return (
                      <option key={item.id} value={item.id} disabled={soldOut}>
                        {item.name} — {itemPrice}{soldOut ? " (sold out)" : ""}
                      </option>
                    );
                  })
                )}
              </select>
            </label>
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
                    const nextTickets = (nextSlot?.ticketTypes ?? []).filter((item) => item.active !== false);
                    setTicketId(nextTickets[0]?.id ?? "");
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
          src={mediaSrc(show.imageUrl ?? show.coverImageUrl ?? show.mediaUrl, "/figma/upcoming-main.png")}
          alt=""
        />
        <h2 className="m-0 mb-1 font-poppins text-lg font-bold text-bobal-teal">{showLabel}</h2>
        <p className="m-0 text-sm text-bobal-ink">⌖ {venueName}</p>
        <p className="mt-2 flex flex-wrap items-center gap-2 text-sm">
          {when ? formatShowDateLong(when) : "Sunday, 20th December"}
          <span className="inline-flex min-h-8 items-center rounded-bobal border border-bobal-teal/20 bg-bobal-teal/5 px-3 text-[13px] font-bold text-bobal-teal">
            {when ? formatShowTimeRange(when, selectedSlot?.endsAt) : "6:30 – 8:30"}
          </span>
        </p>
        <div className="mt-4 flex justify-between gap-3 border-b border-[#e9e3d8] py-3 text-sm">
          <span>Tickets</span>
          <strong className="text-right text-bobal-teal">
            {bookedAmounts
              ? formatPaise(bookedAmounts.ticketTotalPaise)
              : previewPaise !== undefined
                ? formatPaise(previewPaise)
                : "—"}
          </strong>
        </div>
        <div className="mt-2 flex justify-between gap-3 py-3 text-[15px] font-bold text-bobal-teal">
          <span>To Pay</span>
          <strong className="font-poppins text-xl font-extrabold">
            {bookedAmounts
              ? formatPaise(bookedAmounts.totalPaise)
              : previewPaise !== undefined
                ? formatPaise(previewPaise)
                : "—"}
          </strong>
        </div>
        {error && <p className="form-error" role="alert">{error}</p>}
        {/*{!session && (
          <p className="inline-notice">
            Sign in is required to complete secure payment.{" "}
            <Link
              className="font-bold text-bobal-orange"
              href={checkoutSignInHref(show.id, selectedShowtime)}
            >
              Sign in
            </Link>
          </p>
        )}*/}
        <button
          className={ctaClass}
          type="submit"
          disabled={pending || !ticket || availableTickets === 0 || Boolean(bookingMobileError(heldBooking?.attendeeMobile ?? attendeeMobile))}
        >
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
