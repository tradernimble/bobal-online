import Link from "next/link";
import { notFound } from "next/navigation";
import {
  catalogLoadErrorMessage,
  formatPaise,
  formatPrice,
  getCatalogCities,
  getCatalogShow,
  getCatalogShows,
  showTitle,
  type CatalogShow,
} from "@/lib/api";
import { IconBox, SiteFooter, SiteHeader } from "@/components/site-chrome";

interface ShowPageProps {
  params: Promise<{ showId: string }>;
}

const ctaClass =
  "inline-flex min-h-[61px] w-full items-center justify-center rounded-bobal border-0 bg-bobal-orange px-7 font-poppins text-xl font-bold text-white hover:bg-[#e4570c]";

/** Figma `296:814` Elsewhere grid — used when catalog has fewer than four related shows. */
const elsewhereFallback = [
  {
    id: "elsewhere-bakshi",
    href: "/category/theatres",
    title: "Bakshi Jagabandhu",
    tag: "Theater",
    blurb: "Folk cycle from Ganjam, staged in Cuttack",
    image: "/figma/elsewhere-1.png",
  },
  {
    id: "elsewhere-lagoon",
    href: "/category/resorts",
    title: "Lagoon rooms, Jaydev Vihar",
    tag: "Stay",
    blurb: "City resort after the show",
    image: "/figma/elsewhere-2.png",
  },
  {
    id: "elsewhere-konark",
    href: "/category/eco-retreats",
    title: "Konark Eco Retreat",
    tag: "Eco-retreat",
    blurb: "Ramchandi tents · 2 nights typical",
    image: "/figma/elsewhere-3.png",
  },
  {
    id: "elsewhere-theatres",
    href: "/category/theatres",
    title: "Theatres",
    tag: "Activity",
    blurb: "Odissi, jatra, and the night’s play",
    image: "/figma/elsewhere-4.png",
  },
] as const;

function formatClock(value: string) {
  return new Date(value).toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
  });
}

export default async function ShowPage({ params }: ShowPageProps) {
  const { showId } = await params;
  let show: CatalogShow | null = null;
  let showLoadError: string | null = null;
  try {
    show = await getCatalogShow(showId);
  } catch (error) {
    showLoadError = catalogLoadErrorMessage(error, "Unable to load this show.");
  }
  if (showLoadError) {
    return (
      <main id="main-content" className="min-h-screen bg-white px-[7%] py-16 font-poppins text-[#111]">
        <div className="mx-auto max-w-content rounded-bobal-card border border-[#dde3e4] px-8 py-10" role="alert">
          <h1 className="m-0 font-poppins text-[32px] font-bold text-bobal-teal">Couldn’t load show</h1>
          <p className="mt-3 text-[#67756d]">{showLoadError}</p>
          <Link className="mt-6 inline-flex font-semibold text-bobal-orange" href="/">Back home</Link>
        </div>
      </main>
    );
  }
  if (!show) notFound();

  const venueCity = typeof show.venue?.city === "string"
    ? show.venue.city
    : show.venue?.city?.name;
  const city = show.city ?? venueCity ?? "Bhubaneswar";

  let cities: Array<{ id?: string; name: string; slug: string }> = [];
  let related: CatalogShow[] = [];
  let relatedError: string | null = null;
  const [citiesResult, relatedResult] = await Promise.allSettled([
    getCatalogCities(),
    getCatalogShows(new URLSearchParams({ city }).toString()),
  ]);
  if (citiesResult.status === "fulfilled") {
    cities = citiesResult.value;
  }
  if (relatedResult.status === "fulfilled") {
    related = relatedResult.value;
  } else {
    relatedError = catalogLoadErrorMessage(relatedResult.reason);
  }

  const firstSlot = show.showtimes?.[0];
  const firstTicket = firstSlot?.ticketTypes?.[0];
  const ticketPricePaise = firstTicket?.pricePaise ?? firstTicket?.priceInPaise ?? show.pricePaise;
  const price =
    show.startingPricePaise != null && Number.isFinite(Number(show.startingPricePaise))
      ? formatPaise(show.startingPricePaise)
      : ticketPricePaise !== undefined
        ? formatPaise(ticketPricePaise)
        : formatPrice(firstTicket?.price ?? show.startingPrice);
  const showDate = firstSlot?.startsAt ?? firstSlot?.dateTime;
  const media = show.imageUrl ?? show.coverImageUrl ?? show.mediaUrl ?? "/figma/upcoming-main.png";
  const relatedCards = related
    .filter((item) => item.id !== show.id)
    .slice(0, 4)
    .map((item) => ({
      id: item.id,
      href: `/shows/${encodeURIComponent(item.id)}`,
      title: showTitle(item),
      tag: item.category === "theatres" || !item.category
        ? "Theater"
        : item.category.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
      blurb: item.description ?? item.venue?.name ?? "Odisha",
      image: item.imageUrl ?? item.coverImageUrl ?? item.mediaUrl ?? "/figma/cat-theatres.png",
    }));
  const elsewhereCards = relatedCards.length
    ? relatedCards
    : relatedError
      ? []
      : [...elsewhereFallback];
  const dateLabel = showDate
    ? new Date(showDate).toLocaleDateString("en-IN", {
        weekday: "long",
        day: "numeric",
        month: "long",
      })
    : "Date to be announced";
  const endsAt = firstSlot?.endsAt;
  const timeLabel = showDate
    ? endsAt
      ? `${formatClock(showDate)} – ${formatClock(endsAt)}`
      : formatClock(showDate)
    : "Showtimes on checkout";
  const tagline = "Odissi, jatra, and the night’s play";
  const bodyCopy = show.description
    && show.description !== tagline
    ? show.description
    : "Odissi, jatra, and the night’s play — book your seat and walk into Ravindra Mandap without the queue scramble.";

  return (
    <main id="main-content" className="min-h-screen bg-white font-poppins text-[#111]" data-node-id="296:814">
      <SiteHeader
        city={city}
        cities={cities.length ? cities : [{ name: city, slug: city.toLowerCase() }]}
        activeNav="theatres"
      />

      <section className="mx-auto grid max-w-content grid-cols-1 items-start gap-10 px-[7%] py-10 md:grid-cols-[0.95fr_1.05fr]">
        <div className="min-h-[480px] overflow-hidden rounded-[18px] bg-[#0a2c2c]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="block min-h-[480px] w-full object-cover" src={media} alt="" />
        </div>
        <div>
          <h1 className="m-0 mb-[18px] font-poppins text-[clamp(36px,4vw,56px)] font-bold leading-[1.05] tracking-tight text-bobal-teal">
            {showTitle(show)}
          </h1>
          <p className="m-0 mb-1 font-poppins text-xl font-medium leading-[1.4] text-bobal-teal">
            {tagline}
          </p>

          <div className="mt-6 grid gap-4">
            <div className="flex items-start gap-3">
              <IconBox src="/figma/icon-map-pin-ink.svg" size={22} className="mt-0.5" />
              <div>
                <p className="m-0 font-poppins text-base font-bold text-bobal-ink">
                  {show.venue?.name ?? show.venueName ?? "Ravindra Mandap"}
                </p>
                <p className="m-0 text-sm text-[#67756d]">
                  {show.venue?.address ?? show.location ?? `${venueCity ?? city}`}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <IconBox src="/figma/icon-calendar-ink.svg" size={22} />
              <p className="m-0 font-poppins text-base font-semibold text-bobal-ink">{dateLabel}</p>
            </div>
            <div className="flex items-center gap-3">
              <IconBox src="/figma/icon-clock-ink.svg" size={22} />
              <span className="inline-flex min-h-[40px] items-center rounded-bobal border-2 border-[#dde3e4] bg-white px-3.5 font-poppins text-sm font-semibold text-bobal-ink">
                {timeLabel}
              </span>
            </div>
          </div>

          <p className="mt-6 max-w-[520px] font-poppins text-sm leading-[1.7] text-[#67756d]">
            {bodyCopy}
          </p>

          <p className="my-[18px] font-poppins text-[28px] font-bold leading-[1.2] text-bobal-ink">
            {price !== "Price on request" ? `${price} onwards` : "Price on request"}
          </p>
          <Link
            className={ctaClass}
            href={`/checkout/${encodeURIComponent(show.id)}${firstSlot?.id ? `?showtimeId=${encodeURIComponent(firstSlot.id)}` : ""}`}
          >
            Book Your Ticket!
          </Link>
        </div>
      </section>

      <section className="bg-bobal-teal/8 px-[7%] py-12 pb-20">
        <h2 className="mx-auto max-w-content text-center font-poppins text-[clamp(28px,3vw,36px)] font-bold leading-[1.2] text-black">
          Elsewhere in the state
        </h2>
        <p className="mx-auto mb-7 max-w-content text-center font-poppins text-[22px] font-medium leading-[1.3] text-[#707070]">
          Popular activities
        </p>
        {relatedError ? (
          <p className="mx-auto max-w-content text-center font-poppins text-base text-[#a63d2b]" role="alert">
            Related shows unavailable — {relatedError}
          </p>
        ) : elsewhereCards.length ? (
          <div className="mx-auto grid max-w-content grid-cols-1 gap-[22px] sm:grid-cols-2 xl:grid-cols-4">
            {elsewhereCards.map((item) => (
              <Link
                className="relative block min-h-[485px] overflow-hidden rounded-bobal-card text-white shadow-[0_10px_28px_rgba(0,0,0,0.14)]"
                href={item.href}
                key={item.id}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  className="absolute inset-0 size-full object-cover"
                  src={item.image}
                  alt=""
                />
                <div className="absolute inset-0 bg-gradient-to-b from-black/5 from-35% to-black/72" />
                <span className="absolute top-6 left-[22px] z-[2] inline-flex min-h-9 min-w-[77px] items-center justify-center rounded-[50px] bg-bobal-orange/30 px-3.5 py-2 font-poppins text-sm font-medium tracking-wide text-white">
                  {item.tag}
                </span>
                <div className="absolute right-[18px] bottom-7 left-[18px] z-[1] text-center">
                  <h3 className="mb-2 font-poppins text-[28px] font-semibold leading-[1.2] text-white">
                    {item.title}
                  </h3>
                  <p className="m-0 font-poppins text-sm font-medium leading-[1.35] tracking-wide text-white">
                    {item.blurb}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <p className="mx-auto max-w-content text-center font-poppins text-base text-[#707070]">
            More experiences will appear here as the catalog grows.
          </p>
        )}
      </section>

      <SiteFooter city={city} />
    </main>
  );
}
