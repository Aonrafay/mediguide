import Link from "next/link";
import { notFound } from "next/navigation";

import { db } from "@/lib/db";
import { flagEmoji, slugify } from "@/lib/slugs";
import { getI18n, loadContentTranslator } from "@/lib/i18n/server";

export const instant = false;

type Props = PageProps<"/c/[countryCode]">;

export async function generateMetadata({ params }: Props) {
  const { countryCode } = await params;
  const country = await db.country.findFirst({
    where: { code: countryCode.toUpperCase(), isActive: true },
  });
  return { title: country ? `Healthcare in ${country.name}` : "Country" };
}

export default async function CountryPage({ params }: Props) {
  const { countryCode } = await params;
  const { locale, t } = await getI18n();
  const tr = await loadContentTranslator(locale, ["Country", "City"]);

  const country = await db.country.findFirst({
    where: { code: countryCode.toUpperCase(), isActive: true },
    include: {
      cities: {
        where: { isActive: true },
        orderBy: { name: "asc" },
        include: { _count: { select: { facilities: { where: { isActive: true } } } } },
      },
    },
  });
  if (!country) notFound();

  const countryName = tr("Country", country.id, "name", country.name);

  return (
    <main className="mx-auto max-w-6xl px-4 py-10">
      {/* Breadcrumb */}
      <nav className="text-sm text-navy/55">
        <Link href="/" className="hover:text-teal">
          {t("common.home")}
        </Link>{" "}
        / <span className="text-navy">{countryName}</span>
      </nav>

      <header className="mt-4 flex items-center gap-4">
        <span className="text-6xl">{flagEmoji(country.code)}</span>
        <div>
          <h1 className="text-3xl font-bold text-navy">
            Healthcare in {countryName}
          </h1>
          <p className="mt-1 text-navy/55">
            {t("cty.citiesIn", { n: country.cities.length })}
          </p>
        </div>
      </header>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {country.cities.map((city) => (
          <Link
            key={city.id}
            href={`/c/${country.code.toLowerCase()}/${slugify(city.name)}`}
            className="rounded-2xl border border-gray-bg bg-white p-5 transition hover:border-teal hover:shadow-md"
          >
            <p className="text-xl font-bold text-navy">
              🏙️ {tr("City", city.id, "name", city.name)}
            </p>
            <p className="mt-1 text-sm text-navy/55">
              {t("cty.facilitiesIn", { n: city._count.facilities })}
            </p>
          </Link>
        ))}
        {country.cities.length === 0 && (
          <p className="text-navy/35">No cities available yet.</p>
        )}
      </div>
    </main>
  );
}
