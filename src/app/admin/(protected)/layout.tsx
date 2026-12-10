import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { logout } from "@/lib/actions/auth";
import { clearAdminCountry } from "@/lib/actions/adminContext";
import { getSession } from "@/lib/auth";
import { getAdminContext } from "@/lib/adminContext";
import { normalizeTheme, THEME_COOKIE, type Theme } from "@/lib/theme";

import AdminNav, { type AdminNavItem } from "./AdminNav";
import ThemeToggle from "@/components/patient/ThemeToggle";

// Admin area reads the session + context cookie on every request.
export const instant = false;

/** Super admin, Global Home — platform tools only (countries live on the home page). */
const GLOBAL_ITEMS: AdminNavItem[] = [
  { href: "/admin", label: "Admin Home", icon: "🏠" },
  { href: "/admin/requests", label: "Service Requests", icon: "💼" },
  { href: "/admin/clients", label: "Partner Clients", icon: "🤝" },
  { href: "/admin/facility-types", label: "Facility Types", icon: "🏥" },
  { href: "/admin/specialties", label: "Specialties", icon: "🩺" },
  { href: "/admin/users", label: "Users", icon: "👥" },
  { href: "/admin/messages", label: "Contact Inbox", icon: "📨" },
  { href: "/admin/blog", label: "Blog", icon: "📰" },
  { href: "/admin/languages", label: "Languages", icon: "🌐" },
  { href: "/admin/settings", label: "Settings", icon: "⚙️" },
];

/** Inside a country panel — sections scoped to that country. */
const COUNTRY_ITEMS: AdminNavItem[] = [
  { href: "/admin", label: "Dashboard", icon: "📊" },
  { href: "/admin/cities", label: "Cities", icon: "🏙️" },
  { href: "/admin/facilities", label: "Facilities", icon: "🏢" },
  { href: "/admin/doctors", label: "Doctors", icon: "👨‍⚕️" },
  { href: "/admin/appointments", label: "Appointments", icon: "📅" },
  { href: "/admin/reviews", label: "Reviews", icon: "⭐" },
  { href: "/admin/settings", label: "Settings", icon: "⚙️" },
];

export default async function AdminLayout({
  children,
}: LayoutProps<"/admin">) {
  const session = await getSession();
  if (!session) redirect("/admin/login?next=/admin");
  if (session.role !== "ADMIN") redirect("/");

  const ctx = await getAdminContext();
  if (!ctx) redirect("/");

  const inCountry = ctx.mode === "COUNTRY";
  const isOwnPanel = inCountry && ctx.isOwnPanel;

  const cookieStore = await cookies();
  const theme: Theme = normalizeTheme(cookieStore.get(THEME_COOKIE)?.value);

  const items = inCountry ? COUNTRY_ITEMS : GLOBAL_ITEMS;

  return (
    <div className="flex min-h-screen">
      {/* Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-gray-bg bg-white md:flex">
        <div className="flex items-center gap-2 border-b border-gray-bg px-4 py-4">
          <span className="text-2xl">🏥</span>
          <div>
            <p className="font-bold leading-tight">MediGuide</p>
            <p className="text-xs text-navy/55">
              {inCountry ? "Country Panel" : "Super Admin"}
            </p>
          </div>
        </div>

        {/* Country context badge + back button */}
        {inCountry ? (
          <div className="mx-3 mt-3 rounded-xl bg-aqua px-3 py-2.5 text-center">
            <p className="text-xs font-medium text-teal">
              {isOwnPanel ? "Your country" : "Managing"}
            </p>
            <p className="font-bold text-teal-dark">{ctx.countryName}</p>
            {!isOwnPanel && (
              <form action={clearAdminCountry} className="mt-2">
                <button
                  type="submit"
                  className="w-full rounded-lg border border-aqua bg-white px-2 py-1.5 text-xs font-semibold text-teal transition hover:bg-aqua"
                >
                  ← All Countries
                </button>
              </form>
            )}
          </div>
        ) : (
          <p className="mx-3 mt-3 rounded-xl bg-gray-bg px-3 py-2.5 text-center text-xs text-navy/55">
            Click a country on the Home page to open its panel
          </p>
        )}

        <AdminNav items={items} />
      </aside>

      {/* Main area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-bg bg-white px-6 py-3">
          <p className="text-sm text-navy/55">
            Signed in as{" "}
            <span className="font-semibold text-navy">{session.name}</span>
            {inCountry && (
              <span className="ms-2 rounded-full bg-teal px-2.5 py-0.5 text-xs font-bold text-white">
                {ctx.countryName} panel
              </span>
            )}
          </p>
          <div className="flex items-center gap-3">
            <ThemeToggle initial={theme} />
            <form action={logout}>
              <button
                type="submit"
                className="rounded-lg border border-gray-bg px-3 py-1.5 text-sm font-medium text-navy/75 transition hover:bg-gray-bg"
              >
                Sign out
              </button>
            </form>
          </div>
        </header>
        <main className="flex-1 overflow-y-auto bg-gray-bg p-6">{children}</main>
      </div>
    </div>
  );
}

