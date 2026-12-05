import Link from "next/link";
import { notFound } from "next/navigation";
import { getCatalogCities, getCatalogShow, getCatalogShows, showTitle, formatPaise, formatPrice } from "@/lib/api";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";

interface ShowPageProps {
  params: Promise<{ showId: string }>;
}

export default async function ShowPage({ params }: ShowPageProps) {
  const { showId } = await params;
  const show = await getCatalogShow(showId);
  if (!show) notFound();

  const venueCity = typeof show.venue?.city === "string"
    ? show.venue.city
    : show.venue?.city?.name;
  const city = show.city ?? venueCity ?? "Bhubaneswar";
  const [cities, related] = await Promise.all([
    getCatalogCities(),
    getCatalogShows(new URLSearchParams({ city }).toString()),
  ]);

  const firstSlot = show.showtimes?.[0];
  const firstTicket = firstSlot?.ticketTypes?.[0];
  const ticketPricePaise = firstTicket?.pricePaise ?? firstTicket?.priceInPaise ?? show.pricePaise;
  const price = ticketPricePaise !== undefined
    ? formatPaise(ticketPricePaise)
    : formatPrice(firstTicket?.price ?? show.startingPrice);
  const showDate = firstSlot?.startsAt ?? firstSlot?.dateTime;
  const media = show.imageUrl ?? show.coverImageUrl ?? show.mediaUrl ?? "/figma/upcoming-main.png";
  const elsewhere = related.filter((item) => item.id !== show.id).slice(0, 4);

  return (
    <main id="main-content" className="figma-page">
      <SiteHeader
        city={city}
        cities={cities.length ? cities : [{ name: city, slug: city.toLowerCase() }]}
        activeNav="theatres"
      />

      <section className="figma-detail">
        <div className="figma-detail-media">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={media} alt="" />
        </div>
        <div className="figma-detail-copy">
          <p className="figma-kicker">{show.category ?? "Theater"}</p>
          <h1>{showTitle(show)}</h1>
          <p className="figma-detail-line">⌖ {show.venue?.name ?? show.venueName ?? "Ravindra Mandap"}</p>
          <p className="figma-muted">
            {show.venue?.address ?? show.location ?? `${venueCity ?? city}`}
          </p>
          <p className="figma-detail-blurb">
            {show.description ?? "Odissi, jatra, and the night's play"}
          </p>
          <div className="figma-detail-meta">
            <p>
              {showDate
                ? new Date(showDate).toLocaleDateString("en-IN", {
                    weekday: "long",
                    day: "numeric",
                    month: "long",
                  })
                : "Sunday, 20th December"}
            </p>
            <span className="figma-time-pill">
              {showDate
                ? new Date(showDate).toLocaleTimeString("en-IN", {
                    hour: "numeric",
                    minute: "2-digit",
                  })
                : "6:30 - 8:30"}
            </span>
          </div>
          <p className="figma-price large">
            {price !== "Price on request" ? `${price} onwards` : "₹100 onwards"}
          </p>
          <Link
            className="figma-cta figma-cta-wide"
            href={`/checkout/${encodeURIComponent(show.id)}${firstSlot?.id ? `?showtimeId=${encodeURIComponent(firstSlot.id)}` : ""}`}
          >
            Book Your Ticket!
          </Link>
        </div>
      </section>

      <section className="figma-section">
        <h2 className="figma-section-title">Elsewhere in the state</h2>
        <p className="figma-section-sub">Popular activities</p>
        <div className="figma-elsewhere">
          {(elsewhere.length ? elsewhere : related.slice(0, 4)).map((item) => (
            <Link className="figma-elsewhere-card" href={`/shows/${encodeURIComponent(item.id)}`} key={item.id}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={item.imageUrl ?? item.coverImageUrl ?? item.mediaUrl ?? "/figma/cat-theatres.png"}
                alt=""
              />
              <span className="figma-tag">{item.category ?? "Theater"}</span>
              <h3>{showTitle(item)}</h3>
              <p>{item.description ?? item.venue?.name ?? "Odisha"}</p>
            </Link>
          ))}
        </div>
      </section>

      <SiteFooter city={city} />
    </main>
  );
}
