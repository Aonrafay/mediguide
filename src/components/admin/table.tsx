import type { ReactNode } from "react";

/** Shared Tailwind class for admin form inputs. */
export const inputClass =
  "mt-1 w-full rounded-lg border border-gray-bg px-3 py-2 text-sm text-navy outline-none focus:border-teal focus:ring-2 ring-teal/50";

/** Label + control wrapper used inside admin forms. */
export function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
}) {
  return (
    <div>
      <label className="block text-sm font-medium text-navy">{label}</label>
      {children}
      {hint && <p className="mt-1 text-xs text-navy/35">{hint}</p>}
    </div>
  );
}

/** Two-column row of fields inside admin forms. */
export function FieldRow({ children }: { children: ReactNode }) {
  return <div className="grid gap-4 sm:grid-cols-2">{children}</div>;
}

/** Toggle-style checkbox row. */
export function CheckField({
  name,
  label,
  defaultChecked = true,
}: {
  name: string;
  label: string;
  defaultChecked?: boolean;
}) {
  return (
    <label className="flex items-center gap-2 text-sm font-medium text-navy">
      <input
        type="checkbox"
        name={name}
        defaultChecked={defaultChecked}
        className="h-4 w-4 rounded border-gray-bg accent-teal"
      />
      {label}
    </label>
  );
}

/** Red banner shown when a server action redirects back with ?error=… */
export function ErrorBanner({ message }: { message?: string | string[] }) {
  if (!message) return null;
  return (
    <p className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
      {message}
    </p>
  );
}

/** Standard admin page header with an optional action slot. */
export function PageHeader({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold text-navy">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-navy/55">{subtitle}</p>}
      </div>
      {children}
    </div>
  );
}

/** Simple white data table shell. */
export function Table({ head, children }: { head: string[]; children: ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-gray-bg bg-white">
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b border-gray-bg text-xs uppercase tracking-wide text-navy/75">
            {head.map((h) => (
              <th key={h} className="px-4 py-3 font-semibold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-bg">{children}</tbody>
      </table>
    </div>
  );
}
