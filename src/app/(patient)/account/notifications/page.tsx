import Link from "next/link";
import { redirect } from "next/navigation";

import { markAllNotificationsRead } from "@/lib/actions/engagement";
import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { getI18n } from "@/lib/i18n/server";

export const metadata = { title: "Notifications" };
export const instant = false;

export default async function NotificationsPage() {
  const session = await getSession();
  if (!session) redirect("/login?next=/account/notifications");

  const { t } = await getI18n();

  const notifications = await db.notification.findMany({
    where: { userId: session.userId },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  const unread = notifications.filter((n) => !n.isRead).length;

  return (
    <main className="mx-auto max-w-2xl px-4 py-10">
      <nav className="text-sm text-navy/55">
        <Link href="/account" className="hover:text-teal">
          {t("notif.back")}
        </Link>
      </nav>

      <header className="mt-4 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-navy">{t("notif.title")}</h1>
          <p className="mt-1 text-navy/55">
            {unread > 0 ? t("notif.unread", { n: unread }) : t("notif.allCaughtUp")}
          </p>
        </div>
        {unread > 0 && (
          <form action={markAllNotificationsRead}>
            <button
              type="submit"
              className="rounded-lg border border-gray-bg px-4 py-2 text-sm font-medium text-navy/75 transition hover:bg-gray-bg"
            >
              {t("notif.markAll")}
            </button>
          </form>
        )}
      </header>

      <div className="mt-6 space-y-3">
        {notifications.map((n) => (
          <div
            key={n.id}
            className={`rounded-2xl border p-4 ${
              n.isRead
                ? "border-gray-bg bg-white"
                : "border-aqua bg-aqua/60"
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <p className="font-semibold text-navy">{n.title}</p>
              {!n.isRead && (
                <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-aqua0" />
              )}
            </div>
            <p className="mt-1 text-sm text-navy/75">{n.message}</p>
            <p className="mt-2 text-xs text-navy/35">
              {new Date(n.createdAt).toLocaleString("en-US", {
                month: "short",
                day: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </p>
          </div>
        ))}
        {notifications.length === 0 && (
          <p className="rounded-2xl border border-dashed border-gray-bg p-10 text-center text-navy/35">
            {t("notif.none")}
          </p>
        )}
      </div>
    </main>
  );
}

