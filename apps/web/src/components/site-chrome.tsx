import Link from "next/link";
import { catalogCategories } from "@bobal/shared";
import { AccountControl } from "@/components/account-control";

const categoryLabels: Record<(typeof catalogCategories)[number], string> = {
  theatres: "Theatres",
  movies: "Movies",
  "eco-retreats": "Eco-retreats",
  resorts: "Resorts",
  water: "Water",
};

const topCities = [
  "Bhubaneswar",
  "Cuttack",
  "Puri",
  "Konark",
  "Berhampur",
  "Rourkela",
  "Sambalpur",
];

interface SiteHeaderProps {
  city: string;
  cities: Array<{ name: string; slug: string }>;
  q?: string;
  activeNav?: "home" | (typeof catalogCategories)[number];
}

export function SiteHeader({ city, cities, q = "", activeNav = "home" }: SiteHeaderProps) {
  return (
    <header className="figma-header">
      <div className="figma-header-row">
        <Link className="figma-logo" href="/" aria-label="Bobal home">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="figma-logo-mark" src="/figma/hero-feature.png" alt="" />
          <span>Bobal</span>
        </Link>
        <form action="/" className="figma-search" role="search">
          <input
            name="q"
            type="search"
            defaultValue={q}
            placeholder="Search for events, theaters, Movie...."
            aria-label="Search for events, theaters, Movie"
          />
          <input type="hidden" name="city" value={city} />
          <button type="submit" aria-label="Search">⌕</button>
        </form>
        <form action="/" className="figma-city">
          <span aria-hidden="true">⌖</span>
          <select name="city" defaultValue={city} aria-label="Choose city">
            {cities.map((item) => (
              <option value={item.name} key={item.slug}>{item.name}</option>
            ))}
          </select>
          {q ? <input type="hidden" name="q" value={q} /> : null}
        </form>
        <AccountControl />
      </div>
      <nav className="figma-nav" aria-label="Main">
        <Link className={activeNav === "home" ? "is-active" : undefined} href={`/?city=${encodeURIComponent(city)}`}>
          Home
        </Link>
        {catalogCategories.map((category) => (
          <Link
            key={category}
            className={activeNav === category ? "is-active" : undefined}
            href={`/category/${category}?city=${encodeURIComponent(city)}`}
          >
            {categoryLabels[category]}
          </Link>
        ))}
      </nav>
    </header>
  );
}

export function SiteFooter({ city }: { city: string }) {
  return (
    <footer className="figma-footer">
      <div className="figma-footer-grid">
        <div className="figma-footer-brand">
          <Link className="figma-logo" href="/">
            <span>Bobal</span>
          </Link>
          <p>
            Odisha&apos;s booking desk — theatres first, then movies, eco-retreats, resorts and water.
            Jaideb Mandap is live. The rest of the state is on the same ticket.
          </p>
        </div>
        <div>
          <h3>Explore</h3>
          <Link href={`/?city=${encodeURIComponent(city)}`}>Home</Link>
          {catalogCategories.map((category) => (
            <Link key={category} href={`/category/${category}?city=${encodeURIComponent(city)}`}>
              {categoryLabels[category]}
            </Link>
          ))}
        </div>
        <div>
          <h3>Theater in Top Cities</h3>
          {topCities.map((name) => (
            <Link key={name} href={`/?city=${encodeURIComponent(name)}`}>{name}</Link>
          ))}
        </div>
        <div>
          <h3>Book Events</h3>
          {catalogCategories.map((category) => (
            <Link key={category} href={`/category/${category}?city=${encodeURIComponent(city)}`}>
              {categoryLabels[category]}
            </Link>
          ))}
        </div>
      </div>
      <p className="figma-footer-legal">
        Privacy policy | Terms and condition | Copyright 2026 Bobal Online
      </p>
    </footer>
  );
}

export { categoryLabels };
