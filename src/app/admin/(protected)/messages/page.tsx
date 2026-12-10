import { DeleteButton } from "@/components/admin/ui";
import { PageHeader, Table } from "@/components/admin/table";
import {
  deleteMessage,
  markMessageRead,
  markMessageUnread,
} from "@/lib/actions/contact";
import { db } from "@/lib/db";
import { getAdminScope } from "@/lib/adminScope";
import { redirect } from "next/navigation";

export const metadata = { title: "Contact Inbox" };
export const instant = false;

export default async function AdminMessagesPage() {
  const scope = await getAdminScope();
  if (!scope) return null;
  if (scope.type !== "SUPER") redirect("/admin");
  const messages = await db.contactMessage.findMany({
    orderBy: [{ isRead: "asc" }, { createdAt: "desc" }],
  });
  const unread = messages.filter((m) => !m.isRead).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Contact Inbox"
        subtitle={`Messages from the public contact form — ${unread} unread.`}
      />

      <Table head={["From", "Subject", "Message", "Received", "Actions"]}>
        {messages.map((message) => (
          <tr
            key={message.id}
            className={message.isRead ? "text-navy" : "bg-aqua/50 font-medium"}
          >
            <td className="px-4 py-3">
              <p className={message.isRead ? "" : "font-semibold text-navy"}>
                {message.name}
              </p>
              <p className="text-xs text-navy/35">{message.email}</p>
              {message.phone && (
                <p className="text-xs text-navy/35">📞 {message.phone}</p>
              )}
            </td>
            <td className="px-4 py-3">
              {!message.isRead && <span className="me-1 text-teal">●</span>}
              {message.subject}
            </td>
            <td className="max-w-sm px-4 py-3 text-sm">
              <span className="line-clamp-2 text-navy/75">{message.message}</span>
            </td>
            <td className="px-4 py-3 text-xs text-navy/55">
              {new Date(message.createdAt).toLocaleString("en-US", {
                month: "short",
                day: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </td>
            <td className="px-4 py-3">
              <div className="flex flex-wrap gap-2 text-xs">
                {message.isRead ? (
                  <form action={markMessageUnread}>
                    <input type="hidden" name="id" value={message.id} />
                    <button
                      type="submit"
                      className="rounded-lg px-2.5 py-1 font-medium text-navy ring-1 ring-teal/50 transition hover:bg-aqua"
                    >
                      Mark unread
                    </button>
                  </form>
                ) : (
                  <form action={markMessageRead}>
                    <input type="hidden" name="id" value={message.id} />
                    <button
                      type="submit"
                      className="rounded-lg px-2.5 py-1 font-medium text-teal-dark ring-1 ring-teal/50 transition hover:bg-aqua"
                    >
                      Mark read
                    </button>
                  </form>
                )}
                <a
                  href={`mailto:${message.email}?subject=Re: ${encodeURIComponent(message.subject)}`}
                  className="rounded-lg px-2.5 py-1 font-medium text-teal ring-1 ring-teal/50 transition hover:bg-aqua"
                >
                  Reply ↗
                </a>
                <DeleteButton
                  action={deleteMessage}
                  id={message.id}
                  confirmMessage="Delete this message?"
                />
              </div>
            </td>
          </tr>
        ))}
        {messages.length === 0 && (
          <tr>
            <td colSpan={5} className="px-4 py-10 text-center text-navy/35">
              No contact messages yet — they will appear here when someone fills the
              form on /contact.
            </td>
          </tr>
        )}
      </Table>
    </div>
  );
}

