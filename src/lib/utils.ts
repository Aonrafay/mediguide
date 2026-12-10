import { clsx, type ClassValue } from "clsx";

/** Merge conditional class names. */
export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}

/** Format a fee like 1500 -> "Rs 1,500" (placeholder currency for now). */
export function formatFee(amount: number | null | undefined) {
  if (amount == null) return "—";
  return `Rs ${amount.toLocaleString("en-US")}`;
}

/** Human friendly date: Oct 28, 2026 */
export function formatDate(date: Date | string) {
  return new Date(date).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

/** UTC-safe date formatting for stored appointment dates. */
export function formatDateUTC(date: Date | string) {
  return new Date(date).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

/** Appointment/booking status badge color classes. */
export const statusColors: Record<string, string> = {
  PENDING: "bg-aqua text-navy",
  APPROVED: "bg-aqua text-teal-dark",
  CONFIRMED: "bg-aqua text-teal-dark",
  COMPLETED: "bg-aqua text-teal",
  RETURNED: "bg-rose-100 text-rose-700",
  CANCELLED: "bg-gray-bg text-navy/75",
};
