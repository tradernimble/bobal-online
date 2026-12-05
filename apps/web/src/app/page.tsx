import Link from "next/link";
import { catalogCategories } from "@bobal/shared";
import { formatPrice, getCatalogCities, getCatalogShows, showTitle, type CatalogShow } from "@/lib/api";
import { SiteFooter, SiteHeader, categoryLabels } from "@/components/site-chrome";

interface HomePageProps {
  searchParams: Promise<{ city?: string; q?: string }>;
}

const categoryCopy: Record<(typeof catalogCategories)[number], string> = {
  theatres: "Odissi, jatra, and the night's play.",
  movies: "Odia and pan-India screens across malls in the state.",
  "eco-retreats": "Tents under casuarina, mangrove downs, gorge nights.",
  resorts: "Beach, lagoon and temple-town stays with a date picker.",
  water: "Chilika dolphins, Puri sports, Gopalpur mornings.",
};

const categoryImages: Record<(typeof catalogCategories)[number], string> = {
  theatres: "/figma/cat-theatres.png",
  movies: "/figma/cat-movies.png",
  "eco-retreats": "/figma/cat-eco.png",
  resorts: "/figma/cat-resorts.png",
  water: "/figma/cat-water.png",
};

function mediaFor(show?: CatalogShow, fallback = "/figma/upcoming-main.png") {
  return show?.imageUrl ?? show?.coverImageUrl ?? show?.mediaUrl ?? fallback;
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const { city = "Bhubaneswar", q = "" } = await searchParams;
  const [shows, cities] = await Promise.all([
    getCatalogShows(new URLSearchParams({ city, ...(q ? { search: q } : {}) }).toString()),
    getCatalogCities(),
  ]);
  const cityValue = cities.find((item) => item.name === city || item.slug === city)?.name ?? city;
  const featured = shows[0];
  const sideShows = shows.slice(1, 3);
  const elsewhere = shows.slice(0, 4);

  return (
    <main id="main-content" className="figma-page">
      <SiteHeader city={city} cities={cities} q={q} activeNav="home" />

      <section className="figma-hero" aria-labelledby="hero-title">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="figma-hero-bg" src="/figma/hero-curtains.png" alt="" />
        <div className="figma-hero-inner">
          <div className="figma-hero-copy">
            <h1 id="hero-title">Book tickets for Your Favourite Mandap</h1>
            <p>You pick the seat, pay, and walk in.</p>
            <Link className="figma-cta" href="#upcoming">Book your Fav event</Link>
          </div>
          <div className="figma-hero-card">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={mediaFor(featured, "/figma/hero-feature.png")} alt="" />
          </div>
        </div>
      </section>

      <section className="figma-section" id="upcoming">
        <h2 className="figma-section-title">Upcoming Events</h2>
        {q ? <p className="figma-section-sub">Search results for “{q}” in {cityValue}</p> : null}
        <div className="figma-upcoming">
          <article className="figma-upcoming-side">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={mediaFor(sideShows[0], "/figma/cat-theatres.png")} alt="" />
            <div>
              <h3>{sideShows[0] ? showTitle(sideShows[0]) : "Annapurna"}</h3>
              <p>{sideShows[0] ? "Book now" : "Coming Soon"}</p>
            </div>
          </article>

          <article className="figma-upcoming-feature">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={mediaFor(featured, "/figma/upcoming-main.png")} alt="" />
            <div className="figma-upcoming-feature-body">
              <h3>{featured ? showTitle(featured) : "Theater Name"}</h3>
              <p className="figma-muted">
                {featured?.description ?? "Odia historical play"}
              </p>
              <p>⌖ {featured?.venue?.name ?? featured?.venueName ?? "Ravindra Mandap"}</p>
              <p>
                {featured?.showtimes?.[0]?.startsAt
                  ? new Date(featured.showtimes[0].startsAt).toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "long",
                    })
                  : "20th December"}
              </p>
              <p className="figma-price">
                {featured?.startingPrice !== undefined || featured?.price !== undefined
                  ? `₹${featured.startingPrice ?? featured.price} onwards`
                  : featured?.pricePaise
                    ? formatPrice(Number(featured.pricePaise) / 100)
                    : "₹300 onwards"}
              </p>
              {featured ? (
                <Link className="figma-cta" href={`/shows/${encodeURIComponent(featured.id)}`}>
                  Book Now!
                </Link>
              ) : (
                <span className="figma-cta is-disabled">Book Now!</span>
              )}
            </div>
          </article>

          <article className="figma-upcoming-side">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={mediaFor(sideShows[1], "/figma/cat-movies.png")} alt="" />
            <div>
              <h3>{sideShows[1] ? showTitle(sideShows[1]) : "Ramleela"}</h3>
              <p>{sideShows[1] ? "Book now" : "Coming Soon"}</p>
            </div>
          </article>
        </div>
        {!shows.length ? (
          <div className="empty-catalog figma-empty">
            <h3>No published experiences yet</h3>
            <p>Published shows for {cityValue} will appear here when the catalog is available.</p>
          </div>
        ) : null}
      </section>

      <section className="figma-section figma-section-dark" id="categories">
        <p className="figma-kicker">What Bobal books</p>
        <h2 className="figma-section-title light">Theatres first. The rest of Odisha next.</h2>
        <div className="figma-category-row">
          {catalogCategories.map((category) => (
            <Link
              key={category}
              className="figma-category-card"
              href={`/category/${category}?city=${encodeURIComponent(city)}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={categoryImages[category]} alt="" />
              <div>
                <h3>{categoryLabels[category]}</h3>
                <p>{categoryCopy[category]}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section className="figma-section">
        <h2 className="figma-section-title">Elsewhere in the state</h2>
        <p className="figma-section-sub">Popular activities</p>
        <div className="figma-elsewhere">
          {(elsewhere.length ? elsewhere : [null, null, null, null]).map((show, index) => {
            const fallbacks = [
              { title: "Bakshi Jagabandhu", tag: "Theater", blurb: "Folk cycle from Ganjam, staged in Cuttack" },
              { title: "Lagoon rooms, Jaydev Vihar", tag: "Stay", blurb: "City resort after the show" },
              { title: "Konark Eco Retreat", tag: "Eco-retreat", blurb: "Ramchandi tents · 2 nights typical" },
              { title: "Theatres", tag: "Activity", blurb: "Odissi, jatra, and the night's play" },
            ];
            const fallback = fallbacks[index] ?? fallbacks[0];
            const href = show ? `/shows/${encodeURIComponent(show.id)}` : `/category/theatres?city=${encodeURIComponent(city)}`;
            return (
              <Link className="figma-elsewhere-card" href={href} key={show?.id ?? fallback.title}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={mediaFor(show ?? undefined, categoryImages[catalogCategories[index % 5]])} alt="" />
                <span className="figma-tag">{show?.category ?? fallback.tag}</span>
                <h3>{show ? showTitle(show) : fallback.title}</h3>
                <p>{show?.description ?? fallback.blurb}</p>
              </Link>
            );
          })}
        </div>
      </section>

      <SiteFooter city={city} />
    </main>
  );
}
