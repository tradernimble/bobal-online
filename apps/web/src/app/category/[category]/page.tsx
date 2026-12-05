import Link from "next/link";
import { catalogCategories } from "@bobal/shared";
import { getCatalogShows, showTitle, formatPrice } from "@/lib/api";
import { AccountControl } from "@/components/account-control";

const names: Record<string, string> = {
  theatres: "Theatres",
  movies: "Movies",
  "eco-retreats": "Eco-retreats",
  resorts: "Resorts",
  water: "Water",
};

interface CategoryPageProps {
  params: Promise<{ category: string }>;
  searchParams: Promise<{ city?: string }>;
}

export default async function CategoryPage({ params, searchParams }: CategoryPageProps) {
  const [{ category }, { city = "Bhubaneswar" }] = await Promise.all([params, searchParams]);
  if (!catalogCategories.includes(category as (typeof catalogCategories)[number])) {
    return <main className="content-page"><h1>Category not found</h1><Link href="/">Back home</Link></main>;
  }
  const shows = await getCatalogShows(
    new URLSearchParams({ city, category }).toString(),
  );
  return (
    <main id="main-content" className="content-page">
      <header className="simple-header">
        <Link className="wordmark" href="/">bobal<span>.</span></Link>
        <span>⌖ {city}</span>
        <AccountControl />
      </header>
      <section className="listing-page">
        <p className="eyebrow dark-eyebrow">{city}</p>
        <h1>{names[category]}</h1>
        <p className="listing-intro">Published experiences in {city}</p>
        {shows.length ? (
          <div className="experience-grid">
            {shows.map((show) => (
              <article className="experience-card" key={show.id}>
                <Link className="experience-media" href={`/shows/${encodeURIComponent(show.id)}`}>
                  <span>{show.imageUrl ?? show.coverImageUrl ?? show.mediaUrl ? "Experience image" : "Image unavailable"}</span>
                </Link>
                <div className="experience-copy">
                  <p className="card-kicker">{show.venue?.name ?? show.venueName ?? city}</p>
                  <h2><Link href={`/shows/${encodeURIComponent(show.id)}`}>{showTitle(show)}</Link></h2>
                  <p>{show.description ?? "See details and availability."}</p>
                  <div className="experience-foot">
                    <span>{show.startingPrice !== undefined ? `From ${formatPrice(show.startingPrice)}` : "View experience"}</span>
                    <Link href={`/shows/${encodeURIComponent(show.id)}`}>View details ↗</Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="empty-catalog">
            <h2>No {names[category]} listed in {city} yet</h2>
            <p>Newly published experiences will appear here.</p>
            <Link href="/">Explore other categories</Link>
          </div>
        )}
      </section>
      <footer><Link className="wordmark" href="/">bobal<span>.</span></Link><span>Click . Book . Done!</span></footer>
    </main>
  );
}
