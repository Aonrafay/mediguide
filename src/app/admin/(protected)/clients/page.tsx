import Link from "next/link";

import { PageHeader } from "@/components/admin/table";
import { updateClientService } from "@/lib/actions/partner";
import { db } from "@/lib/db";
import { formatFee } from "@/lib/utils";

export const metadata = { title: "Clients" };
export const instant = false;

const PLATFORMS = ["instagram", "linkedin", "x", "facebook", "website"] as const;

export default async function AdminClientsPage() {
  const clients = await db.clientService.findMany({
    orderBy: { startedAt: "desc" },
    include: {
      facility: {
        include: {
          type: true,
          city: { include: { country: true } },
        },
      },
      _count: { select: { posts: true } },
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Partner Clients"
        subtitle="Facilities with active digital-service engagements — portfolio pages, social media, ads, ordering and more."
      />

      <div className="space-y-4">
        {clients.map((client) => {
          const platforms = JSON.parse(client.platforms) as string[];
          return (
            <div key={client.id} className="rounded-2xl border border-gray-bg bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-bold text-navy">
                      {client.facility.type.icon} {client.facility.name}
                    </p>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                        client.planTier === "PREMIUM"
                          ? "bg-aqua text-navy"
                          : client.planTier === "PRO"
                            ? "bg-aqua text-teal"
                            : "bg-gray-bg text-navy"
                      }`}
                    >
                      {client.planTier}
                    </span>
                    {!client.isActive && (
                      <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
                        Paused
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-navy/55">
                    {client.facility.city.name}, {client.facility.city.country.name} ·{" "}
                    started {new Date(client.startedAt).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </p>
                  <p className="mt-1 text-sm font-semibold text-teal">
                    {formatFee(client.monthlyFee)} / month ·{" "}
                    {client._count.posts} post(s) logged
                  </p>
                </div>

                <div className="flex w-full max-w-xs shrink-0 flex-col gap-3">
                  <a
                    href={`/portfolio/${client.facilityId}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-lg border border-aqua bg-aqua px-4 py-2 text-center text-sm font-semibold text-teal transition hover:bg-aqua"
                  >
                    🎨 View portfolio ↗
                  </a>
                  <a
                    href={`/admin/social/${client.id}`}
                    className="rounded-lg bg-teal px-4 py-2 text-center text-sm font-semibold text-white transition hover:bg-teal-dark"
                  >
                    📱 Social media log
                  </a>
                  <form action={updateClientService} className="space-y-2 rounded-xl bg-gray-bg p-3">
                    <input type="hidden" name="id" value={client.id} />
                    <select
                      name="planTier"
                      defaultValue={client.planTier}
                      className="w-full rounded-lg border border-gray-bg px-3 py-2 text-sm"
                    >
                      <option value="BASIC">Basic</option>
                      <option value="PRO">Pro</option>
                      <option value="PREMIUM">Premium</option>
                    </select>
                    <input
                      name="monthlyFee"
                      type="number"
                      min={0}
                      defaultValue={client.monthlyFee}
                      className="w-full rounded-lg border border-gray-bg px-3 py-2 text-sm"
                    />
                    <div className="flex flex-wrap gap-2 text-xs">
                      {PLATFORMS.map((platform) => (
                        <label key={platform} className="flex items-center gap-1.5">
                          <input
                            type="checkbox"
                            name="platforms"
                            value={platform}
                            defaultChecked={platforms.includes(platform)}
                            className="h-3.5 w-3.5 rounded border-gray-bg accent-teal"
                          />
                          {platform}
                        </label>
                      ))}
                    </div>
                    <label className="flex items-center gap-2 text-xs font-medium text-navy">
                      <input
                        type="checkbox"
                        name="isActive"
                        defaultChecked={client.isActive}
                        className="h-3.5 w-3.5 rounded border-gray-bg accent-teal"
                      />
                      Active engagement
                    </label>
                    <button
                      type="submit"
                      className="w-full rounded-lg bg-teal-dark px-4 py-2 text-xs font-semibold text-white transition hover:bg-teal-dark"
                    >
                      Save engagement
                    </button>
                  </form>
                </div>
              </div>
            </div>
          );
        })}
        {clients.length === 0 && (
          <div className="rounded-2xl border border-dashed border-gray-bg p-12 text-center">
            <p className="text-4xl">🤝</p>
            <p className="mt-3 text-navy/55">
              No active clients yet — activate one from{" "}
              <Link href="/admin/requests" className="text-teal hover:underline">
                Service Requests
              </Link>
              .
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

