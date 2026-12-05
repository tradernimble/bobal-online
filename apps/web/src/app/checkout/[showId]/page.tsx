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
    <main id="main-content" className="figma-page">
      <SiteHeader
        city={city}
        cities={cities.length ? cities : [{ name: city, slug: city.toLowerCase() }]}
        activeNav="theatres"
      />
      <section className="figma-checkout">
        <h1>Checkout</h1>
        <p className="figma-checkout-note">UPI and cards succeed without charging anyone.</p>
        <CheckoutForm show={show} showtimeId={showtimeId} />
      </section>
      <SiteFooter city={city} />
    </main>
  );
}
