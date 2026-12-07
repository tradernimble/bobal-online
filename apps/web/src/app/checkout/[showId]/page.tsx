import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckoutForm } from "@/components/checkout-form";
import {
  catalogLoadErrorMessage,
  getCatalogCities,
  getCatalogShow,
  type CatalogShow,
} from "@/lib/api";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";

interface CheckoutPageProps {
  params: Promise<{ showId: string }>;
  searchParams: Promise<{ showtimeId?: string }>;
}

export default async function CheckoutPage({ params, searchParams }: CheckoutPageProps) {
  const [{ showId }, { showtimeId }] = await Promise.all([params, searchParams]);

  let show: CatalogShow | null = null;
  let loadError: string | null = null;
  try {
    show = await getCatalogShow(showId);
  } catch (error) {
    loadError = catalogLoadErrorMessage(error, "Unable to load checkout.");
  }

  if (loadError) {
    return (
      <main id="main-content" className="min-h-screen bg-white px-[7%] py-16 font-poppins text-[#111]">
        <div className="mx-auto max-w-content rounded-bobal-card border border-[#dde3e4] px-8 py-10" role="alert">
          <h1 className="m-0 font-poppins text-[32px] font-bold text-bobal-teal">Couldn’t open checkout</h1>
          <p className="mt-3 text-[#67756d]">{loadError}</p>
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
  try {
    cities = await getCatalogCities();
  } catch {
    // Header can still render with the show’s city when cities fail.
    cities = [{ name: city, slug: city.toLowerCase() }];
  }

  return (
    <main id="main-content" className="min-h-screen bg-white font-poppins text-[#111]" data-node-id="296:1198">
      <SiteHeader
        city={city}
        cities={cities.length ? cities : [{ name: city, slug: city.toLowerCase() }]}
        activeNav="theatres"
      />
      <section className="mx-auto max-w-content px-[7%] py-10 pb-16">
        <h1 className="m-0 font-poppins text-[clamp(36px,4vw,42px)] font-bold tracking-tight text-bobal-teal">
          Checkout
        </h1>
        <p className="mb-7 mt-2.5 text-[#707070]">
          UPI and cards succeed without charging anyone.
        </p>
        <CheckoutForm show={show} showtimeId={showtimeId} />
      </section>
      <SiteFooter city={city} />
    </main>
  );
}
