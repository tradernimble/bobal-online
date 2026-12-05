"use client";

interface CitySelectProps {
  city: string;
  cities: Array<{ name: string; slug: string }>;
  className?: string;
}

export function CitySelect({ city, cities, className }: CitySelectProps) {
  const options = cities.some((item) => item.name === city)
    ? cities
    : [{ name: city, slug: city.toLowerCase() }, ...cities];

  return (
    <select
      name="city"
      defaultValue={city}
      aria-label="Choose city"
      className={className}
      onChange={(event) => event.currentTarget.form?.requestSubmit()}
    >
      {options.map((item) => (
        <option value={item.name} key={item.slug} className="text-bobal-ink">
          {item.name}
        </option>
      ))}
    </select>
  );
}
