import { notFound } from "next/navigation";
import { CheckoutForm } from "@/components/checkout-form";
import { getCatalogCities, getCatalogShow } from "@/lib/api";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";

interface CheckoutPageProps {
  params: Promise<{ showId: string }>;
  searchParams: Promise<{ showtimeId?: string }>;
}

export default async function CheckoutPage({ params, searchParams }: CheckoutPageProps) {
  const [{ showId }, { showtimeId }] = await Promise.all([params, searchParams]);
  const show = await getCatalogShow(showId);
  if (!show) notFound();

  const venueCity = typeof show.venue?.city === "string"
    ? show.venue.city
    : show.venue?.city?.name;
  const city = show.city ?? venueCity ?? "Bhubaneswar";
  const cities = await getCatalogCities();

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
