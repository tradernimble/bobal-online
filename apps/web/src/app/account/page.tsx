import { AccountProfile } from "@/components/account-profile";
import { AccountTickets } from "@/components/account-tickets";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { getCatalogCities } from "@/lib/api";

interface AccountPageProps {
  searchParams: Promise<{ city?: string }>;
}

export default async function AccountPage({ searchParams }: AccountPageProps) {
  const { city = "Bhubaneswar" } = await searchParams;
  let cities: Array<{ id?: string; name: string; slug: string }> = [];
  try {
    cities = await getCatalogCities();
  } catch {
    cities = [{ name: city, slug: city.toLowerCase() }];
  }

  return (
    <main id="main-content" className="min-h-screen bg-white font-poppins text-[#111]">
      <SiteHeader
        city={city}
        cities={cities.length ? cities : [{ name: city, slug: city.toLowerCase() }]}
        activeNav="home"
      />
      <section className="mx-auto max-w-content px-[7%] py-10 pb-16">
        <AccountProfile />
        <AccountTickets city={city} />
      </section>
      <SiteFooter city={city} />
    </main>
  );
}
