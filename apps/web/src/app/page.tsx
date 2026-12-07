import Link from "next/link";
import { catalogCategories } from "@bobal/shared";
import {
  catalogLoadErrorMessage,
  formatPaise,
  getCatalogCities,
  getCatalogShows,
  showTitle,
  type CatalogShow,
} from "@/lib/api";
import { SiteFooter, SiteHeader, figmaContainer } from "@/components/site-chrome";

interface HomePageProps {
  searchParams: Promise<{ city?: string; q?: string }>;
}

type Category = (typeof catalogCategories)[number];

const categoryCards: Record<Category, { title: string; blurb: string; image: string; shade: string; twoLine?: boolean }> = {
  theatres: { title: "Theatres", blurb: "Odissi, jatra, and the night’s play", image: "/figma/cat-theatres.png", shade: "" },
  movies: { title: "Movies", blurb: "Odia and pan-India screens across malls in the state.", image: "/figma/cat-movies.png", shade: "bg-black/60" },
  "eco-retreats": { title: "Eco-retreats", blurb: "Tents under casuarina, mangrove dawns, gorge nights.", image: "/figma/cat-eco.png", shade: "bg-black/20" },
  resorts: { title: "Resorts", blurb: "Beach, lagoon and temple-town stays with a date picker.", image: "/figma/cat-resorts.png", shade: "bg-black/20" },
  water: { title: "Water Activities", blurb: "Chilika dolphins, Puri sports, Gopalpur mornings.", image: "/figma/cat-water.png", shade: "bg-black/30", twoLine: true },
};

const sideFallbacks = [
  { title: "Annapunna", image: "/figma/upcoming-annapunna.png" },
  { title: "Ramleela", image: "/figma/upcoming-ramleela.png" },
] as const;

const elsewhereImageFallback = [
  "/figma/elsewhere-1.png",
  "/figma/elsewhere-2.png",
  "/figma/elsewhere-3.png",
  "/figma/elsewhere-4.png",
] as const;

function formatShowDate(show?: CatalogShow) {
  const startsAt = show?.showtimes?.[0]?.startsAt;
  if (!startsAt) return null;
  const date = new Date(startsAt);
  if (Number.isNaN(date.getTime())) return null;
  const day = date.getDate();
  const suffix =
    day % 10 === 1 && day !== 11 ? "st" :
    day % 10 === 2 && day !== 12 ? "nd" :
    day % 10 === 3 && day !== 13 ? "rd" : "th";
  return `${day}${suffix} ${date.toLocaleDateString("en-IN", { month: "long" })}`;
}

function categoryTag(category?: string) {
  if (!category || category === "theatres") return "Theater";
  return category.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function showMedia(show: CatalogShow, fallback: string) {
  return show.imageUrl ?? show.coverImageUrl ?? show.mediaUrl ?? fallback;
}

function startingPriceCopy(show?: CatalogShow) {
  if (show?.startingPricePaise != null && Number.isFinite(Number(show.startingPricePaise))) {
    return { kind: "priced" as const, label: formatPaise(show.startingPricePaise) };
  }
  if (show) return { kind: "unknown" as const, label: "Price on request" };
  return null;
}

const orangeButton =
  "inline-flex h-[61px] items-center justify-center rounded-bobal bg-bobal-orange font-poppins text-[24px] font-bold text-white transition-colors hover:bg-[#e4570c] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";

export default async function HomePage({ searchParams }: HomePageProps) {
  const { city = "Bhubaneswar", q = "" } = await searchParams;
  let shows: CatalogShow[] = [];
  let cities: Array<{ id?: string; name: string; slug: string }> = [];
  let catalogError: string | null = null;

  try {
    [shows, cities] = await Promise.all([
      getCatalogShows(new URLSearchParams({ city, ...(q ? { search: q } : {}) }).toString()),
      getCatalogCities(),
    ]);
  } catch (error) {
    catalogError = catalogLoadErrorMessage(error);
  }

  const cityValue = cities.find((item) => item.name === city || item.slug === city)?.name ?? city;
  const featured = shows[0];
  const sideShows = shows.slice(1, 3);
  const elsewhereShows = shows.slice(featured ? 3 : 0, featured ? 7 : 4);
  const featuredHref = featured
    ? `/shows/${encodeURIComponent(featured.id)}`
    : `/category/theatres?city=${encodeURIComponent(city)}`;
  const featuredPrice = startingPriceCopy(featured);
  const featuredDate = formatShowDate(featured) ?? (featured ? "Date soon" : null);

  return (
    <main id="main-content" className="min-h-screen bg-white font-poppins text-[#111]" data-node-id="296:444">
      <div className="relative overflow-hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          className="pointer-events-none absolute inset-x-0 top-0 h-[1108px] w-full object-cover"
          src="/figma/hero-curtains.png"
          alt=""
        />

        <SiteHeader
          city={city}
          cities={cities.length ? cities : [{ name: cityValue, slug: city.toLowerCase() }]}
          q={q}
          activeNav="home"
          overlay
        />

        <section
          className="relative mx-auto mt-[52px] h-[418px] w-[min(1521px,calc(100%-48px))] rounded-bobal-card bg-black/50 max-lg:h-auto max-lg:p-8"
          aria-labelledby="hero-title"
        >
          <div className="absolute top-[63px] left-[60px] z-[1] max-lg:static">
            <h1 id="hero-title" className="m-0 font-poppins text-[48px] font-bold leading-[65px] tracking-normal text-white max-md:text-[34px] max-md:leading-[46px]">
              Book tickets for Your
              <br />
              Favourite Mandap
            </h1>
            <p className="mt-[30px] font-poppins text-[22px] leading-[1.5] text-white max-md:text-lg">You pick the seat, pay, and walk in.</p>
            <Link className={`${orangeButton} mt-[37px] w-[307px] max-md:w-full`} href="#upcoming">
              Book your Fav event
            </Link>
          </div>
          <div className="absolute inset-y-0 right-0 w-[56.94%] overflow-hidden rounded-bobal-card max-lg:relative max-lg:mt-8 max-lg:h-[56vw] max-lg:w-full">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              className="absolute top-[-65px] left-[-0.69%] h-[585px] w-[101.27%] max-w-none object-cover max-lg:inset-0 max-lg:size-full"
              src={featured ? showMedia(featured, "/figma/hero-feature.png") : "/figma/hero-feature.png"}
              alt=""
            />
          </div>
        </section>

        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="relative mx-auto mt-[52px] block h-[12.87px] w-[55px]" src="/figma/hero-dots.svg" alt="" width={55} height={13} />

        <section className={`relative ${figmaContainer}`} id="upcoming" aria-labelledby="upcoming-title">
          <h2 id="upcoming-title" className="m-0 mt-[60px] text-center font-poppins text-[30px] font-bold leading-[1.5] tracking-normal text-white">
            Upcoming Events
          </h2>
          {q ? (
            <p className="mt-1 text-center font-poppins text-[18px] font-medium text-white/80">
              Search results for “{q}” in {cityValue}
            </p>
          ) : null}

          {catalogError ? (
            <div
              className="mt-[62px] rounded-bobal-card bg-white/95 px-8 py-10 text-center shadow-[0_0_6px_rgba(0,0,0,0.5)]"
              role="alert"
            >
              <h3 className="m-0 font-poppins text-[28px] font-bold text-bobal-teal">Couldn’t load upcoming events</h3>
              <p className="mt-3 font-poppins text-[16px] text-[#67756d]">{catalogError}</p>
            </div>
          ) : !featured ? (
            <div className="mt-[62px] rounded-bobal-card bg-white/95 px-8 py-10 text-center shadow-[0_0_6px_rgba(0,0,0,0.5)]">
              <h3 className="m-0 font-poppins text-[28px] font-bold text-bobal-teal">
                {q ? `No matches in ${cityValue}` : `No published shows in ${cityValue} yet`}
              </h3>
              <p className="mt-3 font-poppins text-[16px] text-[#67756d]">
                {q ? "Try another search, or browse categories below." : "Newly published experiences will appear here."}
              </p>
            </div>
          ) : (
            <div className="mt-[62px] grid grid-cols-[437fr_653fr_437fr] items-center gap-[36.5px] max-lg:grid-cols-1 max-lg:gap-6">
              <UpcomingSide
                title={sideShows[0] ? showTitle(sideShows[0]) : sideFallbacks[0].title}
                image={sideShows[0] ? showMedia(sideShows[0], sideFallbacks[0].image) : sideFallbacks[0].image}
                href={sideShows[0] ? `/shows/${encodeURIComponent(sideShows[0].id)}` : undefined}
                subtitle={sideShows[0] ? formatShowDate(sideShows[0]) ?? "Book now" : "Coming Soon"}
              />

              <article className="relative h-[462px] rounded-bobal-card bg-bobal-teal text-white shadow-[0_0_6px_rgba(0,0,0,0.5)] max-lg:order-first max-md:h-auto max-md:pb-8">
                <div className="absolute inset-y-0 left-0 w-[47.63%] overflow-hidden rounded-bobal-card max-md:relative max-md:h-[280px] max-md:w-full">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    className="absolute inset-y-0 left-[-62.38%] h-full w-[222.5%] max-w-none object-cover"
                    src={showMedia(featured, "/figma/hero-feature.png")}
                    alt=""
                  />
                </div>
                <div className="absolute top-[53px] right-5 left-[52.91%] max-md:static max-md:px-6 max-md:pt-6">
                  <h3 className="m-0 line-clamp-2 font-poppins text-[32px] font-bold leading-[40px] tracking-normal text-white">
                    {showTitle(featured)}
                  </h3>
                  <p className="mt-[5px] truncate font-poppins text-[16px] font-medium leading-[40px]">
                    {featured.description ?? featured.category ?? "Live experience"}
                  </p>
                  <p className="mt-[17px] flex h-[45px] items-center gap-2 font-poppins text-[18px] font-medium leading-[45px] whitespace-nowrap">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img className="size-[30px] shrink-0" src="/figma/icon-map-pin.svg" alt="" width={30} height={30} />
                    <span className="truncate">{featured.venue?.name ?? featured.venueName ?? cityValue}</span>
                  </p>
                  <p className="mt-[5px] flex h-[45px] items-center gap-2 font-poppins text-[18px] font-medium leading-[45px] whitespace-nowrap">
                    <span className="relative size-[30px] shrink-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img className="absolute top-px left-px h-[27px] w-[27.64px]" src="/figma/icon-calendar.svg" alt="" width={28} height={27} />
                    </span>
                    <span>{featuredDate}</span>
                  </p>
                  <p className="mt-[10px] font-poppins text-[30px] font-medium leading-[45px]">
                    {featuredPrice?.kind === "priced" ? (
                      <>
                        <strong className="font-bold">{featuredPrice.label}</strong>
                        <span className="text-[20px]"> onwards</span>
                      </>
                    ) : (
                      <span className="text-[22px]">{featuredPrice?.label ?? "Price on request"}</span>
                    )}
                  </p>
                </div>
                <Link
                  className={`${orangeButton} absolute top-[361px] left-[52.91%] w-[266px] max-md:static max-md:mx-6 max-md:mt-4 max-md:w-[calc(100%-48px)]`}
                  href={featuredHref}
                >
                  Book Now!
                </Link>
              </article>

              <UpcomingSide
                title={sideShows[1] ? showTitle(sideShows[1]) : sideFallbacks[1].title}
                image={sideShows[1] ? showMedia(sideShows[1], sideFallbacks[1].image) : sideFallbacks[1].image}
                href={sideShows[1] ? `/shows/${encodeURIComponent(sideShows[1].id)}` : undefined}
                subtitle={sideShows[1] ? formatShowDate(sideShows[1]) ?? "Book now" : "Coming Soon"}
              />
            </div>
          )}
        </section>
      </div>

      <section className={`${figmaContainer} pt-[60px] pb-[78px] text-center`} id="categories" aria-labelledby="categories-title">
        <p className="font-poppins text-[30px] font-medium leading-[1.5] text-bobal-teal max-md:text-2xl">What Bobal books</p>
        <h2 id="categories-title" className="m-0 font-poppins text-[45px] font-bold leading-[1.5] tracking-normal text-black max-md:text-[30px]">
          Theatres first. The rest of Odisha next.
        </h2>
        <div className="mt-[51.5px] grid grid-cols-5 gap-[25px] max-lg:grid-cols-3 max-md:grid-cols-2 max-sm:grid-cols-1">
          {catalogCategories.map((category) => {
            const card = categoryCards[category];
            return (
              <Link
                key={category}
                className="relative block h-[342px] overflow-hidden rounded-bobal-card text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bobal-teal"
                href={`/category/${category}?city=${encodeURIComponent(city)}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img className="absolute inset-0 size-full object-cover" src={card.image} alt="" />
                {card.shade ? <span className={`absolute inset-0 ${card.shade}`} aria-hidden="true" /> : null}
                <span className={`absolute inset-x-[25px] flex flex-col items-center ${card.twoLine ? "top-[92px]" : "top-[118px]"}`}>
                  <span className={`font-poppins text-[32px] font-bold ${card.twoLine ? "leading-[40px]" : "leading-[1.5]"}`}>
                    {card.title}
                  </span>
                  <span className={`font-poppins text-[16px] font-medium leading-[1.5] tracking-[0.8px] ${card.twoLine ? "mt-[18px]" : "mt-[11px]"}`}>
                    {card.blurb}
                  </span>
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="bg-bobal-teal/10 pt-[62px] pb-[92px] text-center" aria-labelledby="elsewhere-title">
        <h2 id="elsewhere-title" className="m-0 font-poppins text-[45px] font-bold leading-[1.5] tracking-normal text-black max-md:text-[30px]">
          Elsewhere in the state
        </h2>
        <p className="mt-[10.5px] font-poppins text-[24px] font-medium leading-[1.5] text-[#707070]">Popular activities</p>
        {catalogError ? (
          <p className="mt-[45px] font-poppins text-[18px] text-[#a63d2b]" role="alert">
            Catalog unavailable — {catalogError}
          </p>
        ) : elsewhereShows.length ? (
          <div className={`${figmaContainer} mt-[45px] grid grid-cols-4 gap-[31.37px] max-lg:grid-cols-2 max-sm:grid-cols-1`}>
            {elsewhereShows.map((show, index) => (
              <Link
                className="relative block h-[485px] overflow-hidden rounded-bobal-card text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bobal-teal"
                href={`/shows/${encodeURIComponent(show.id)}`}
                key={show.id}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  className="absolute inset-0 size-full object-cover"
                  src={showMedia(show, elsewhereImageFallback[index % elsewhereImageFallback.length])}
                  alt=""
                />
                <span className="absolute top-6 left-[22px] inline-flex h-9 items-center rounded-[50px] bg-bobal-orange/30 px-[18px] font-poppins text-[16px] font-medium tracking-[0.8px]">
                  {categoryTag(show.category)}
                </span>
                <span className="absolute inset-x-[11px] bottom-[179px] font-poppins text-[32px] font-semibold leading-[40px] text-balance">
                  {showTitle(show)}
                </span>
                <span className="absolute inset-x-[31px] top-[321px] font-poppins text-[16px] font-medium leading-[1.5] tracking-[0.8px]">
                  {show.description ?? show.venue?.name ?? show.venueName ?? formatShowDate(show) ?? cityValue}
                </span>
              </Link>
            ))}
          </div>
        ) : (
          <p className="mt-[45px] font-poppins text-[18px] text-[#707070]">
            {featured
              ? "More experiences will show up here as the catalog grows."
              : "Browse categories above once shows are published."}
          </p>
        )}
      </section>

      <SiteFooter city={city} />
    </main>
  );
}

function UpcomingSide({
  title,
  image,
  href,
  subtitle,
}: {
  title: string;
  image: string;
  href?: string;
  subtitle: string;
}) {
  const body = (
    <article className="relative h-[402px] overflow-hidden rounded-bobal-card text-center text-white">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="absolute inset-0 size-full object-cover" src={image} alt="" />
      <span className="absolute inset-0 bg-black/60" aria-hidden="true" />
      <h3 className="absolute inset-x-0 top-[293px] m-0 font-poppins text-[36px] font-bold leading-[40px] tracking-normal text-white">{title}</h3>
      <p className="absolute inset-x-0 top-[338px] m-0 font-poppins text-[20px] font-medium leading-[40px]">{subtitle}</p>
    </article>
  );

  if (!href) return body;
  return (
    <Link
      href={href}
      className="block rounded-bobal-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
    >
      {body}
    </Link>
  );
}
