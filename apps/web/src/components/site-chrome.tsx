import Link from "next/link";
import { catalogCategories } from "@bobal/shared";
import { AccountControl } from "@/components/account-control";
import { CitySelect } from "@/components/city-select";

const categoryLabels: Record<(typeof catalogCategories)[number], string> = {
  theatres: "Theatres",
  movies: "Movies",
  "eco-retreats": "Eco-retreats",
  resorts: "Resorts",
  water: "Water",
};

const topCitiesLeft = ["Bhubaneswar", "Cuttack", "Puri", "Konark"];
const topCitiesRight = ["Berhampur", "Rourkela", "Sambalpur"];
const bookEventCategories = ["theatres", "movies", "eco-retreats", "water", "resorts"] as const;

export const figmaContainer = "mx-auto w-[min(1600px,calc(100%-48px))]";

interface SiteHeaderProps {
  city: string;
  cities: Array<{ name: string; slug: string }>;
  q?: string;
  activeNav?: "home" | (typeof catalogCategories)[number];
  /** Let the page backdrop show through the nav band (Home curtain). */
  overlay?: boolean;
}

export function IconBox({
  src,
  size = 22,
  className = "",
  alt = "",
}: {
  src: string;
  size?: number;
  className?: string;
  alt?: string;
}) {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden ${className}`}
      style={{ width: size, height: size }}
      aria-hidden={alt ? undefined : true}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={alt}
        width={size}
        height={size}
        className="block size-full max-h-full max-w-full object-contain"
      />
    </span>
  );
}

const navLinkClass =
  "inline-flex h-[53px] shrink-0 items-center rounded-bobal pr-[25.7px] pl-[31.7px] font-poppins text-[18px] font-medium tracking-[0.9px] text-white transition-colors hover:bg-[rgba(3,168,171,0.3)] max-md:px-4";

export function SiteHeader({ city, cities, q = "", activeNav = "home", overlay = false }: SiteHeaderProps) {
  return (
    <header className={`relative z-10 font-poppins text-white ${overlay ? "" : "bg-bobal-teal"}`}>
      <div className="bg-bobal-teal">
        <div className={`${figmaContainer} flex h-[100px] items-center justify-between gap-[18px] max-xl:h-auto max-xl:flex-wrap max-xl:py-3`}>
          <Link className="block h-[76px] w-[161px] shrink-0" href="/" aria-label="Bobal home">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="block size-full" src="/figma/logo-lockup.svg" alt="" width={161} height={76} />
          </Link>

          <div className="flex min-w-0 items-center gap-[18px] max-xl:w-full max-xl:flex-wrap">
            <form
              action="/"
              role="search"
              className="relative h-14 w-[539px] min-w-0 shrink rounded-bobal border border-[#e0e0e0]/10 bg-white/10 max-xl:flex-1 max-md:basis-full"
            >
              <input
                name="q"
                type="search"
                defaultValue={q}
                placeholder="Search for events, theaters, Movie...."
                aria-label="Search for events, theaters, Movie"
                className="absolute inset-0 size-full rounded-bobal border-0 bg-transparent pr-[60px] pl-[19px] font-poppins text-[18px] text-white outline-none placeholder:text-white/60 focus-visible:ring-2 focus-visible:ring-white/50"
              />
              <input type="hidden" name="city" value={city} />
              <button
                type="submit"
                aria-label="Search"
                className="absolute top-3 right-3.5 size-[29px] cursor-pointer border-0 bg-transparent p-0"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img className="block size-full" src="/figma/icon-search.svg" alt="" width={29} height={29} />
              </button>
            </form>

            <form
              action="/"
              className="relative h-14 w-[276px] shrink-0 bg-[url(/figma/city-field.svg)] bg-size-[100%_100%] bg-no-repeat"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                className="pointer-events-none absolute top-[13px] left-[10.5px] z-[1] size-[30px]"
                src="/figma/icon-map-pin.svg"
                alt=""
                width={30}
                height={30}
              />
              <CitySelect
                city={city}
                cities={cities}
                className="absolute inset-0 size-full cursor-pointer appearance-none rounded-bobal border-0 bg-transparent pr-[50px] pl-[46px] font-poppins text-[18px] font-medium text-white outline-none focus-visible:ring-2 focus-visible:ring-white/50"
              />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                className="pointer-events-none absolute top-[19px] left-[236px] z-[1] h-[19px] w-[11px] -rotate-90"
                src="/figma/icon-chevron.svg"
                alt=""
                width={11}
                height={19}
              />
              {q ? <input type="hidden" name="q" value={q} /> : null}
            </form>

            <AccountControl />
          </div>
        </div>
      </div>

      <nav
        className="flex h-[85px] items-center justify-center gap-[3.6px] bg-black/30 pl-6 max-md:h-auto max-md:justify-start max-md:overflow-x-auto max-md:px-3 max-md:py-4"
        aria-label="Main"
      >
        <Link
          className={`${navLinkClass} ${activeNav === "home" ? "bg-bobal-nav-active hover:bg-bobal-nav-active" : ""}`}
          href={`/?city=${encodeURIComponent(city)}`}
        >
          Home
        </Link>
        {catalogCategories.map((category) => (
          <Link
            key={category}
            className={`${navLinkClass} ${activeNav === category ? "bg-bobal-nav-active hover:bg-bobal-nav-active" : ""}`}
            href={`/category/${category}?city=${encodeURIComponent(city)}`}
          >
            {categoryLabels[category]}
          </Link>
        ))}
      </nav>
    </header>
  );
}

function FooterRule() {
  return (
    <span className="relative h-[294px] w-px max-lg:hidden" aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        className="absolute top-0 left-px h-px w-[294px] max-w-none origin-top-left rotate-90"
        src="/figma/footer-line-v.svg"
        alt=""
        width={294}
        height={1}
      />
    </span>
  );
}

const footerLinkBase = "block text-[20px] font-medium leading-[50px] tracking-[0.6px] hover:text-[#ffc000]";
const footerLinkClass = `${footerLinkBase} text-white`;
const footerHeadingClass = "m-0 text-[20px] font-bold leading-[50px] tracking-[0.6px] text-white";

export function SiteFooter({ city }: { city: string }) {
  return (
    <footer className="block border-0 bg-bobal-teal p-0 font-poppins text-white">
      <div
        className={`${figmaContainer} grid grid-cols-[375fr_1px_333fr_1px_572fr_1px_317fr] items-start pt-[60px] pb-[61px] max-lg:grid-cols-2 max-lg:gap-10 max-sm:grid-cols-1`}
      >
        <div>
          <Link className="block h-[68px] w-[144px]" href="/" aria-label="Bobal home">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="block size-full" src="/figma/logo-lockup-footer.svg" alt="" width={144} height={68} />
          </Link>
          <p className="mt-[39px] max-w-[312px] text-[18px] leading-[30px] tracking-[0.9px] text-white">
            Odisha’s booking desk — theatres first, then movies, eco-retreats, resorts and water. Jaideb Mandap
            is live. The rest of the state is on the same ticket.
          </p>
        </div>

        <FooterRule />

        <div className="pl-[53px] max-lg:pl-0">
          <Link className={`${footerLinkBase} text-[#ffc000]`} href={`/?city=${encodeURIComponent(city)}`}>
            Home
          </Link>
          {catalogCategories.map((category) => (
            <Link key={category} className={footerLinkClass} href={`/category/${category}?city=${encodeURIComponent(city)}`}>
              {categoryLabels[category]}
            </Link>
          ))}
        </div>

        <FooterRule />

        <div className="pl-[51px] max-lg:pl-0">
          <h3 className={footerHeadingClass}>Theater in Top Cities</h3>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="mt-[18px] block h-px w-[463px] max-w-full" src="/figma/footer-line-h.svg" alt="" width={463} height={1} />
          <div className="mt-[25px] grid grid-cols-[286fr_235fr]">
            <div>
              {topCitiesLeft.map((name) => (
                <Link key={name} className={footerLinkClass} href={`/?city=${encodeURIComponent(name)}`}>
                  {name}
                </Link>
              ))}
            </div>
            <div>
              {topCitiesRight.map((name) => (
                <Link key={name} className={footerLinkClass} href={`/?city=${encodeURIComponent(name)}`}>
                  {name}
                </Link>
              ))}
            </div>
          </div>
        </div>

        <FooterRule />

        <div className="pl-[47px] max-lg:pl-0">
          <h3 className={footerHeadingClass}>Book Events</h3>
          {bookEventCategories.map((category) => (
            <Link key={category} className={footerLinkClass} href={`/category/${category}?city=${encodeURIComponent(city)}`}>
              {categoryLabels[category]}
            </Link>
          ))}
          <a className={footerLinkClass} href="/downloads/bobal.apk" download>
            ↓ Download Android App
          </a>
        </div>
      </div>

      <div className="flex h-[82px] items-center justify-center gap-[35px] bg-[#e6ecec] font-poppins text-[20px] font-medium leading-[50px] tracking-[0.6px] text-black/50 max-md:h-auto max-md:flex-wrap max-md:gap-x-4 max-md:gap-y-0 max-md:py-3 max-md:text-base">
        <span>Privacy policy</span>
        <span aria-hidden="true">|</span>
        <span>Terms and condition</span>
        <span aria-hidden="true">|</span>
        <span className="whitespace-pre">Copyright 2026  Bobal Online</span>
      </div>
    </footer>
  );
}

export { categoryLabels };
