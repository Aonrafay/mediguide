"use client";

import { useActionState } from "react";

import { createHistoryTransfer, type TransferState } from "@/lib/actions/transfer";

const inputClass =
  "mt-1 w-full rounded-lg border border-gray-bg px-3 py-2 text-sm outline-none focus:border-teal focus:ring-2 ring-teal/50";

export default function TransferForm({
  labels,
  sources,
  targets,
  records,
}: {
  labels: Record<string, string>;
  sources: { id: string; name: string }[];
  targets: { id: string; name: string; city: string; type: string }[];
  records: {
    id: string;
    doctorName: string;
    specialtyIcon: string;
    specialtyName: string;
    facilityName: string;
    dateLabel: string;
    timeSlot: string;
    statusLabel: string;
    preselected: boolean;
  }[];
}) {
  const [state, formAction, isPending] = useActionState<TransferState, FormData>(
    createHistoryTransfer,
    {}
  );

  if (state.success) {
    return (
      <div className="rounded-2xl border border-aqua bg-aqua p-8 text-center">
        <p className="text-4xl">📂</p>
        <p className="mt-3 font-semibold text-teal-dark">{state.success}</p>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-5">
      {/* Step 1 — source */}
      <div>
        <label className="block text-sm font-semibold text-navy">
          {labels.source}
        </label>
        <select name="sourceFacilityId" className={inputClass} defaultValue="">
          <option value="">{labels.sourceAll}</option>
          {sources.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </div>

      {/* Step 2 — destination */}
      <div>
        <label className="block text-sm font-semibold text-navy">
          {labels.target}
        </label>
        <select name="targetFacilityId" required className={inputClass} defaultValue="">
          <option value="">{labels.targetPlaceholder}</option>
          {targets.map((f) => (
            <option key={f.id} value={f.id}>
              {f.city} — {f.name} ({f.type})
            </option>
          ))}
        </select>
      </div>

      {/* Step 3 — records */}
      <div>
        <p className="text-sm font-semibold text-navy">{labels.records}</p>
        <p className="mt-1 text-xs text-navy/55">{labels.recordsHint}</p>
        <div className="mt-3 max-h-80 space-y-2 overflow-y-auto pe-1">
          {records.map((r) => (
            <label
              key={r.id}
              className="flex cursor-pointer items-start gap-3 rounded-xl border border-gray-bg bg-white p-3 transition hover:border-teal"
            >
              <input
                type="checkbox"
                name="appointmentIds"
                value={r.id}
                defaultChecked={r.preselected}
                className="mt-1 h-4 w-4 rounded border-gray-bg accent-teal"
              />
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-navy">{r.doctorName}</span>
                  <span className="rounded-full bg-gray-bg px-2 py-0.5 text-[11px] font-medium text-navy/75">
                    {r.statusLabel}
                  </span>
                </span>
                <span className="mt-0.5 block text-xs text-navy/55">
                  {r.specialtyIcon} {r.specialtyName} · {r.facilityName}
                </span>
                <span className="block text-xs font-medium text-navy">
                  📅 {r.dateLabel} · 🕐 {r.timeSlot}
                </span>
              </span>
            </label>
          ))}
        </div>
      </div>

      {/* Note */}
      <div>
        <label className="block text-sm font-semibold text-navy">
          {labels.note}
        </label>
        <textarea name="note" rows={3} className={inputClass} />
      </div>

      {state.error && (
        <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-600">
          {state.error}
        </p>
      )}

      <button
        type="submit"
        disabled={isPending}
        className="rounded-lg bg-teal px-5 py-2.5 font-semibold text-white transition hover:bg-teal-dark disabled:opacity-60"
      >
        {isPending ? labels.sending : labels.submit}
      </button>
    </form>
  );
}
