import Link from "next/link";
import { notFound } from "next/navigation";

import { ErrorBanner, PageHeader, Table } from "@/components/admin/table";
import { updateAppointmentStatus } from "@/lib/actions/booking";
import { appointmentWhere, type AdminScope } from "@/lib/adminScope";
import { requireCountryView } from "@/lib/adminContext";
import { db } from "@/lib/db";
import {
  APPOINTMENT_MODE_LABELS,
  APPOINTMENT_STATUSES,
  APPOINTMENT_STATUS_LABELS,
  type AppointmentMode,
  type AppointmentStatus,
} from "@/lib/constants";
import { formatDateUTC, statusColors } from "@/lib/utils";

export const metadata = { title: "Facility Bookings" };
export const instant = false;

const FILTERS = ["ALL", ...APPOINTMENT_STATUSES] as const;

export default async function FacilityBookingsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  // Drill-down: requires an open country panel
  const ctx = await requireCountryView();
  const scope: AdminScope = {
    type: "COUNTRY",
    countryId: ctx.countryId,
    countryName: ctx.countryName,
    countryCode: ctx.countryCode,
  };

  const { id } = await params;
  const sp = await searchParams;
  const { error, status } = sp;
  const statusFilter =
    typeof status === "string" &&
    FILTERS.includes(status as (typeof FILTERS)[number])
      ? status
      : "ALL";

  // Verify facility is in scope
  const facility = await db.facility.findUnique({
    where: { id },
    include: {
      city: { include: { country: true } },
      type: true,
      doctors: {
        where: { isActive: true },
        orderBy: [{ name: "asc" }],
        include: { specialty: true },
      },
    },
  });
  if (!facility) {
    notFound();
  }
  if (scope.type === "COUNTRY" && facility.city.countryId !== scope.countryId) {
    notFound();
  }

  const appointments = await db.appointment.findMany({
    where: {
      facilityId: id,
      ...(statusFilter === "ALL" ? {} : { status: statusFilter }),
      ...appointmentWhere(scope),
    },
    orderBy: [{ date: "desc" }, { timeSlot: "asc" }],
    include: {
      patient: { select: { name: true, email: true } },
      doctor: { include: { specialty: true } },
    },
  });

  // Group by doctor for display
  const byDoctor = new Map<string, { doctor: { name: string; specialty: { name: string; icon: string | null }; id: string }; appts: typeof appointments }>();
  for (const appt of appointments) {
    const entry = byDoctor.get(appt.doctorId);
    if (entry) {
      entry.appts.push(appt);
    } else {
      byDoctor.set(appt.doctorId, {
        doctor: {
          id: appt.doctor.id,
          name: appt.doctor.name,
          specialty: appt.doctor.specialty,
        },
        appts: [appt],
      });
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Bookings — ${facility.name}`}
        subtitle={`All appointments at ${facility.city.name}, ${facility.city.country.name}. Approve → facility confirms → completed.`}
      >
        <Link
          href={`/admin/facilities/${id}`}
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
        >
          ← Back to facility
        </Link>
      </PageHeader>

      <ErrorBanner message={error} />

      {/* Facility info */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="font-medium text-slate-900">{facility.name}</p>
            <p className="text-xs text-slate-500">
              {facility.type.icon} {facility.type.name} · 📍 {facility.address}
            </p>
            <p className="text-xs text-slate-500">
              🏙️ {facility.city.name}, {facility.city.country.name}
            </p>
          </div>
          <div className="text-right">
            <p className="text-2xl font-bold text-slate-900">
              {appointments.length}
            </p>
            <p className="text-xs text-slate-500">total bookings</p>
          </div>
        </div>
      </div>

      {/* Status filter */}
      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Link
            key={f}
            href={
              f === "ALL"
                ? `/admin/facilities/${id}/bookings`
                : `/admin/facilities/${id}/bookings?status=${f}`
            }
            className={`rounded-full px-3 py-1.5 text-sm font-medium ${
              statusFilter === f
                ? "bg-teal-600 text-white"
                : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
            }`}
          >
            {f === "ALL" ? "All" : APPOINTMENT_STATUS_LABELS[f]}
          </Link>
        ))}
      </div>

      {/* Doctors with their appointments */}
      {byDoctor.size === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 p-12 text-center">
          <p className="text-4xl">📅</p>
          <p className="mt-3 font-medium text-slate-600">
            No appointments{statusFilter === "ALL" ? " yet" : ` with status ${statusFilter}`}.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {Array.from(byDoctor.entries()).map(([doctorId, { doctor, appts }]) => (
            <section key={doctorId} className="rounded-xl border border-slate-200 bg-white overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
                <div>
                  <p className="font-semibold text-slate-900">{doctor.name}</p>
                  <p className="text-xs text-slate-500">
                    {doctor.specialty.icon} {doctor.specialty.name} · {appts.length} booking{appts.length === 1 ? "" : "s"}
                  </p>
                </div>
                <Link
                  href={`/admin/doctors/${doctorId}/availability`}
                  className="text-xs text-teal-700 hover:underline"
                >
                  Manage availability
                </Link>
              </div>
              <Table
                head={["Patient", "When", "Mode", "Status", "Video", "Actions"]}
              >
                {appts.map((appt) => (
                  <tr key={appt.id} className="text-slate-700">
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{appt.patient.name}</p>
                      <p className="text-xs text-slate-400">{appt.patient.email}</p>
                    </td>
                    <td className="px-4 py-3">
                      {formatDateUTC(appt.date)}
                      <span className="text-xs text-slate-400"> · {appt.timeSlot}</span>
                    </td>
                    <td className="px-4 py-3">
                      {appt.mode === "VIDEO" ? "🎥" : "🏥"} {" "}
                      {APPOINTMENT_MODE_LABELS[appt.mode as AppointmentMode]}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          statusColors[appt.status] ?? "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {APPOINTMENT_STATUS_LABELS[appt.status as AppointmentStatus]}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {appt.meetingLink ? (
                        <a
                          href={appt.meetingLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs font-medium text-sky-700 hover:underline"
                        >
                          Join link ↗
                        </a>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-2 text-xs">
                        {appt.status === "PENDING" && (
                          <StatusButton
                            id={appt.id}
                            action="approve"
                            label="✔ Approve & Send"
                            green
                          />
                        )}
                        {appt.status === "APPROVED" && (
                          <span className="rounded-lg bg-violet-50 px-2.5 py-1 font-medium text-violet-700 ring-1 ring-violet-200">
                            ⏳ Awaiting facility
                          </span>
                        )}
                        {appt.status === "CONFIRMED" && (
                          <StatusButton id={appt.id} action="complete" label="Complete" blue />
                        )}
                        {appt.status === "RETURNED" && (
                          <>
                            <span className="w-full rounded-lg bg-rose-50 px-2.5 py-1 font-medium text-rose-700">
                              ↩️ {appt.departmentNote ?? "Returned by facility"}
                            </span>
                            <StatusButton
                              id={appt.id}
                              action="approve"
                              label="Re-approve & Resend"
                              green
                            />
                          </>
                        )}
                        {(appt.status === "PENDING" ||
                          appt.status === "APPROVED" ||
                          appt.status === "RETURNED" ||
                          appt.status === "CONFIRMED") && (
                          <StatusButton id={appt.id} action="cancel" label="Cancel" red />
                        )}
                        {(appt.status === "COMPLETED" || appt.status === "CANCELLED") && (
                          <span className="text-slate-400">No actions</span>
                                                    )}
                      </div>
                    </td>
                  </tr>
                ))}
                {appts.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                      No appointments for this doctor.
                    </td>
                  </tr>
                )}
              </Table>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

function StatusButton({
  id,
  action,
  label,
  green = false,
  red = false,
  blue = false,
}: {
  id: string;
  action: string;
  label: string;
  green?: boolean;
  red?: boolean;
  blue?: boolean;
}) {
  const color = green
    ? "text-emerald-700 ring-emerald-200 hover:bg-emerald-50"
    : red
      ? "text-rose-700 ring-rose-200 hover:bg-rose-50"
      : blue
        ? "text-sky-700 ring-sky-200 hover:bg-sky-50"
        : "text-slate-700 ring-slate-200 hover:bg-slate-50";
  return (
    <form action={updateAppointmentStatus}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="action" value={action} />
      <button
        type="submit"
        className={`rounded-lg px-2.5 py-1 font-medium ring-1 transition ${color}`}
      >
        {label}
      </button>
    </form>
  );
}
