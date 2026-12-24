import Link from "next/link";
import { catalogCategories } from "@bobal/shared";
import {
  catalogLoadErrorMessage,
  formatPaise,
  formatPrice,
  getCatalogShows,
  mediaSrc,
  showTitle,
  type CatalogShow,
} from "@/lib/api";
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

function priceLabel(show: CatalogShow) {
  if (show.startingPricePaise != null && Number.isFinite(Number(show.startingPricePaise))) {
    return `From ${formatPaise(show.startingPricePaise)}`;
  }
  if (show.startingPrice !== undefined) return `From ${formatPrice(show.startingPrice)}`;
  return "View experience";
}

/** First catalog gallery photo, then the single cover fields. Empty means no image. */
function listingPhotoSrc(show: CatalogShow) {
  const gallery = (show.mediaUrls ?? [])
    .map((url) => mediaSrc(url))
    .filter((url) => url.length > 0);
  if (gallery.length > 0) return gallery[0];
  const single = show.imageUrl ?? show.coverImageUrl ?? show.mediaUrl;
  return single ? mediaSrc(single) : "";
}

export default async function CategoryPage({ params, searchParams }: CategoryPageProps) {
  const [{ category }, { city = "Bhubaneswar" }] = await Promise.all([params, searchParams]);
  if (!catalogCategories.includes(category as (typeof catalogCategories)[number])) {
    return <main className="content-page"><h1>Category not found</h1><Link href="/">Back home</Link></main>;
  }

  let shows: CatalogShow[] = [];
  let catalogError: string | null = null;
  try {
    shows = await getCatalogShows(new URLSearchParams({ city, category }).toString());
  } catch (error) {
    catalogError = catalogLoadErrorMessage(error);
  }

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
        {catalogError ? (
          <div className="empty-catalog" role="alert">
            <h2>Couldn’t load {names[category]}</h2>
            <p>{catalogError}</p>
            <Link href="/">Back home</Link>
          </div>
        ) : shows.length ? (
          <div className="experience-grid">
            {shows.map((show) => {
              const photo = listingPhotoSrc(show);
              return (
              <article className="experience-card" key={show.id}>
                <Link className="experience-media" href={`/shows/${encodeURIComponent(show.id)}`}>
                  {photo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={photo} alt={showTitle(show)} />
                  ) : (
                    <span>Image unavailable</span>
                  )}
                </Link>
                <div className="experience-copy">
                  <p className="card-kicker">{show.venue?.name ?? show.venueName ?? city}</p>
                  <h2><Link href={`/shows/${encodeURIComponent(show.id)}`}>{showTitle(show)}</Link></h2>
                  <p>{show.description ?? "See details and availability."}</p>
                  <div className="experience-foot">
                    <span>{priceLabel(show)}</span>
                    <Link href={`/shows/${encodeURIComponent(show.id)}`}>View details ↗</Link>
                  </div>
                </div>
              </article>
              );
            })}
          </div>
        ) : (
          <div className="empty-catalog">
            <h2>No {names[category]} listed in {city} yet</h2>
            <p>Newly published experiences will appear here.</p>
            <Link href="/">Explore other categories</Link>
          </div>
        )}
      </section>
      <footer><Link className="wordmark" href="/">bobal<span>.</span></Link><span>Click . Book . Done!</span><a href="/downloads/bobal.apk" download style={{ fontSize: 12, marginLeft: 16 }}>Download Android App</a></footer>
    </main>
  );
}
