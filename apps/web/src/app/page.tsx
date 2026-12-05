import { brand, catalogCategories } from "@bobal/shared";

const categoryLabels: Record<(typeof catalogCategories)[number], string> = {
  theatres: "Theatres",
  movies: "Movies",
  "eco-retreats": "Eco-retreats",
  resorts: "Resorts",
  water: "Water",
};

export default function HomePage() {
  return (
    <main id="main-content">
      <header className="topbar">
        <a className="wordmark" href="/" aria-label="Bobal home">
          bobal<span>.</span>
        </a>
        <nav className="main-nav" aria-label="Main navigation">
          {catalogCategories.map((category) => (
            <a href={`/#${category}`} key={category}>
              {categoryLabels[category]}
            </a>
          ))}
        </nav>
        <div className="header-actions">
          <button className="city-picker" type="button" aria-label="Choose city">
            <span aria-hidden="true">⌖</span> Bhubaneswar
          </button>
          <button className="signin" type="button">Sign in</button>
        </div>
      </header>

      <section
        className="hero"
        style={{ backgroundColor: brand.colors.teal }}
        aria-labelledby="hero-title"
      >
        <div className="hero-copy">
          <p className="eyebrow">YOUR NEXT GOOD TIME STARTS HERE</p>
          <h1 id="hero-title">Make room for<br />a little <span>sunshine.</span></h1>
          <p className="hero-description">
            Find the shows, escapes and experiences you&apos;ll be talking about.
          </p>
          <a className="primary-button" href="#discover">Explore experiences <span aria-hidden="true">→</span></a>
        </div>
        <div className="sun-art" aria-hidden="true">
          <div className="sun-face">
            <span className="sun-eyes">••</span>
            <span className="sun-smile">⌣</span>
          </div>
        </div>
        <div className="hero-caption">CLICK . BOOK . DONE!</div>
      </section>

      <section className="discover" id="discover">
        <div className="discover-heading">
          <div>
            <p className="eyebrow dark-eyebrow">A GOOD DAY, YOUR WAY</p>
            <h2>What are you in the mood for?</h2>
          </div>
          <p className="city-label">Exploring in <strong>Bhubaneswar</strong></p>
        </div>
        <div className="category-grid">
          {catalogCategories.map((category, index) => (
            <a className={`category-card category-${index + 1}`} href={`/#${category}`} id={category} key={category}>
              <span className="category-index">0{index + 1}</span>
              <span className="category-name">{categoryLabels[category]}</span>
              <span className="category-arrow" aria-hidden="true">↗</span>
            </a>
          ))}
        </div>
      </section>

      <footer>
        <a className="wordmark" href="/">bobal<span>.</span></a>
        <span>Good times, made easy.</span>
      </footer>
    </main>
  );
}
