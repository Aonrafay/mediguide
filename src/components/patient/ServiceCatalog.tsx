"use client";

import { useState } from "react";

const PLATFORM_ICONS: Record<string, string> = {
  instagram: "📸 Instagram",
  linkedin: "💼 LinkedIn",
  x: "🐦 X",
  facebook: "📘 Facebook",
  website: "🌐 Website",
};

const TIER_BADGES: Record<string, { label: string; className: string }> = {
  BASIC: { label: "BASIC", className: "bg-gray-bg text-navy" },
  PRO: { label: "PRO", className: "bg-aqua text-teal-dark" },
  PREMIUM: { label: "PREMIUM", className: "bg-gray-bg text-navy" },
  CUSTOM: { label: "CUSTOM", className: "bg-aqua text-teal-dark" },
};

export type CatalogPackage = {
  id: string;
  name: string;
  tier: string;
  description: string;
  features: string[];
  platforms: string[];
  priceLabel: string;
  /** HOSPITAL | CLINIC | LAB | PHARMACY — empty array means "for everyone" */
  audiences: string[];
};

export type CatalogTab = { id: string; icon: string; label: string };

export default function ServiceCatalog({
  packages,
  tabs,
  requestLabel,
}: {
  packages: CatalogPackage[];
  tabs: CatalogTab[];
  requestLabel: string;
}) {
  const [active, setActive] = useState(tabs[0]?.id ?? "ALL");

  const filtered = packages.filter(
    (pkg) =>
      active === "ALL" ||
      pkg.audiences.length === 0 ||
      pkg.audiences.includes(active)
  );

  return (
    <section className="bg-gray-bg py-14">
      <div className="mx-auto max-w-6xl px-4">
        {/* Audience tabs */}
        <div
          className="mx-auto flex w-fit max-w-full flex-wrap justify-center gap-2 overflow-x-auto rounded-2xl bg-gray-bg p-1.5"
          role="tablist"
        >
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active === tab.id}
              onClick={() => setActive(tab.id)}
              className={`flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                active === tab.id
                  ? "bg-teal text-white shadow"
                  : "text-navy/75 hover:text-teal"
              }`}
            >
              <span className="text-base">{tab.icon}</span>
              {tab.label}
            </button>
          ))}
        </div>

        {/* Filtered packages */}
        <div className="mt-10 grid gap-6 lg:grid-cols-3">
          {filtered.map((pkg) => {
            const badge = TIER_BADGES[pkg.tier] ?? TIER_BADGES.CUSTOM!;
            return (
              <div
                key={pkg.id}
                className={`flex flex-col rounded-3xl border p-6 ${
                  pkg.tier === "PREMIUM"
                    ? "border-teal shadow-md"
                    : "border-gray-bg"
                }`}
              >
                <span
                  className={`w-fit rounded-full px-3 py-1 text-xs font-bold ${badge.className}`}
                >
                  {badge.label}
                </span>
                <h3 className="mt-3 text-xl font-bold text-navy">
                  {pkg.name}
                </h3>
                <p className="mt-2 text-2xl font-bold text-teal">
                  {pkg.priceLabel}
                </p>
                <p className="mt-2 text-sm text-navy/55">{pkg.description}</p>
                <ul className="mt-4 flex-1 space-y-2 text-sm text-navy/75">
                  {pkg.features.map((feature) => (
                    <li key={feature} className="flex gap-2">
                      <span className="text-teal">✔</span> {feature}
                    </li>
                  ))}
                </ul>
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {pkg.platforms.map((p) => (
                    <span
                      key={p}
                      className="rounded-full bg-gray-bg px-2.5 py-1 text-xs font-medium text-navy/75"
                    >
                      {PLATFORM_ICONS[p] ?? p}
                    </span>
                  ))}
                </div>
                <a
                  href="#request"
                  className={`mt-6 block rounded-xl px-4 py-2.5 text-center font-semibold transition ${
                    pkg.tier === "PREMIUM"
                      ? "bg-teal-dark text-white hover:bg-teal"
                      : "bg-teal text-white hover:bg-teal-dark"
                  }`}
                >
                  {requestLabel}
                </a>
              </div>
            );
          })}
          {filtered.length === 0 && (
            <p className="col-span-full rounded-2xl border border-dashed border-gray-bg p-12 text-center text-navy/35">
              No packages in this category yet — check the other tabs.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
