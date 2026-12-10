import Link from "next/link";
import { notFound } from "next/navigation";

import { Avatar, Stars } from "@/components/patient/cards";
import FavouriteButton from "@/components/patient/FavouriteButton";
import ReviewForm from "@/components/patient/ReviewForm";
import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  APPOINTMENT_MODE_LABELS,
  WEEKDAYS,
} from "@/lib/constants";
import { formatDate, formatFee } from "@/lib/utils";
import { flagEmoji, parseJsonArray, slugify } from "@/lib/slugs";
import { getI18n, loadContentTranslator } from "@/lib/i18n/server";

export const instant = false;

type Props = PageProps<"/doctor/[id]">;

export async function generateMetadata({ params }: Props) {
  const { id } = await params;
  const doctor = await db.doctor.findUnique({ where: { id }, select: { name: true } });
  return { title: doctor?.name ?? "Doctor" };
}

export default async function DoctorPage({ params, searchParams }: Props) {
  const { id } = await params;
  const { reviewed } = await searchParams;
  const { locale, t } = await getI18n();
  const tr = await loadContentTranslator(locale, [
    "Country",
    "City",
    "Facility",
    "Specialty",
    "Doctor",
  ]);

  const doctor = await db.doctor.findUnique({
    where: { id },
    include: {
      specialty: true,
      facility: { include: { city: { include: { country: true } } } },
      availability: {
        where: { isActive: true },
        orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
      },
      reviews: {
        where: { isApproved: true },
        orderBy: { createdAt: "desc" },
        include: { patient: { select: { name: true } } },
      },
    },
  });
  if (!doctor || !doctor.isActive) notFound();

  const languages = parseJsonArray(doctor.languages);

  // Translated display names
  const specialtyName = tr("Specialty", doctor.specialtyId, "name", doctor.specialty.name);
  const facilityName = tr("Facility", doctor.facilityId, "name", doctor.facility.name);
  const cityName = tr("City", doctor.facility.cityId, "name", doctor.facility.city.name);
  const countryName = tr(
    "Country",
    doctor.facility.city.countryId,
    "name",
    doctor.facility.city.country.name
  );
  const about = tr("Doctor", doctor.id, "about", doctor.about ?? "");

  // Patient-specific state: favourite flag + review eligibility
  const session = await getSession();
  let isFavourite = false;
  let canReview = false;
  let existingReview: { rating: number; comment: string | null } | null = null;
  if (session?.role === "PATIENT") {
    const [favourite, completed, review] = await Promise.all([
      db.favourite.findUnique({
        where: {
          patientId_doctorId: { patientId: session.userId, doctorId: doctor.id },
        },
      }),
      db.appointment.findFirst({
        where: {
          patientId: session.userId,
          doctorId: doctor.id,
          status: "COMPLETED",
        },
        select: { id: true },
      }),
      db.review.findUnique({
        where: {
          patientId_doctorId: { patientId: session.userId, doctorId: doctor.id },
        },
      }),
    ]);
    isFavourite = !!favourite;
    canReview = !!completed;
    existingReview = review;
  }

  // Group availability windows by weekday
  const byDay = new Map<number, typeof doctor.availability>();
  for (const window of doctor.availability) {
    const list = byDay.get(window.dayOfWeek) ?? [];
    list.push(window);
    byDay.set(window.dayOfWeek, list);
  }
  // Order Monday-first for display
  const orderedDays = [1, 2, 3, 4, 5, 6, 0].filter((day) => byDay.has(day));

  return (
    <main className="mx-auto max-w-6xl px-4 py-10">
      {/* Breadcrumb */}
      <nav className="text-sm text-navy/55">
        <Link href="/doctors" className="hover:text-teal">
          {t("nav.findDoctors")}
        </Link>{" "}
        / <span className="text-navy">{doctor.name}</span>
      </nav>

      <div className="mt-4 grid gap-8 lg:grid-cols-[1fr_320px]">
        {/* Main column */}
        <div className="space-y-8">
          {/* Profile header */}
          <section className="rounded-3xl border border-gray-bg bg-white p-6 sm:p-8">
            <div className="flex flex-wrap items-start gap-5">
              <Avatar name={doctor.name} size="h-20 w-20 text-2xl" />
              <div className="min-w-0 flex-1">
                <h1 className="text-2xl font-bold text-navy sm:text-3xl">
                  {doctor.name}
                </h1>
                <p className="mt-1 text-navy/75">
                  {doctor.specialty.icon} {specialtyName} · {doctor.qualification}
                </p>
                <p className="mt-1 text-sm text-navy/55">
                  {t("doctor.exp", { n: doctor.experienceYears })} · {facilityName},{" "}
                  {cityName}, {flagEmoji(doctor.facility.city.country.code)} {countryName}
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
                  {doctor.reviewCount > 0 ? (
                    <span className="flex items-center gap-1.5">
                      <Stars rating={doctor.rating} />
                      <span className="font-semibold text-navy">
                        {doctor.rating.toFixed(1)}
                      </span>
                      <span className="text-navy/35">
                        ({doctor.reviewCount})
                      </span>
                    </span>
                  ) : (
                    <span className="text-navy/35">{t("doctor.noReviewsYet")}</span>
                  )}
                  {doctor.offersVideo && (
                    <span className="rounded-full bg-aqua px-3 py-1 text-xs font-medium text-teal">
                      {t("doctor.videoBadge")}
                    </span>
                  )}
                  {session?.role === "PATIENT" && (
                    <FavouriteButton
                      doctorId={doctor.id}
                      path={`/doctor/${doctor.id}`}
                      filled={isFavourite}
                      labels={{ on: t("fav.remove"), off: t("fav.add") }}
                    />
                  )}
                </div>
              </div>
            </div>

            {/* Fees */}
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl bg-gray-bg p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-navy/35">
                  {t("doctor.feeInPerson")}
                </p>
                <p className="mt-1 text-xl font-bold text-navy">
                  {formatFee(doctor.inPersonFee)}
                </p>
              </div>
              <div
                className={`rounded-xl p-4 ${
                  doctor.videoFee != null ? "bg-aqua" : "bg-gray-bg opacity-60"
                }`}
              >
                <p className="text-xs font-semibold uppercase tracking-wide text-navy/35">
                  {t("doctor.feeVideo")}
                </p>
                <p className="mt-1 text-xl font-bold text-navy">
                  {doctor.videoFee != null
                    ? formatFee(doctor.videoFee)
                    : t("bw.notAvailable")}
                </p>
              </div>
            </div>
          </section>

          {/* About */}
          {about && (
            <section>
              <h2 className="text-xl font-bold text-navy">{t("facility.about")}</h2>
              <p className="mt-2 leading-relaxed text-navy/75">{about}</p>
            </section>
          )}

          {/* Availability */}
          <section>
            <h2 className="text-xl font-bold text-navy">
              {t("doctor.availability")}
            </h2>
            {orderedDays.length > 0 ? (
              <div className="mt-3 overflow-hidden rounded-2xl border border-gray-bg bg-white">
                <table className="w-full text-start text-sm">
                  <tbody className="divide-y divide-gray-bg">
                    {orderedDays.map((day) => (
                      <tr key={day}>
                        <td className="w-32 px-4 py-3 font-semibold text-navy">
                          {WEEKDAYS[day]}
                        </td>
                        <td className="px-4 py-3 text-navy/75">
                          {byDay.get(day)!.map((window) => (
                            <span
                              key={window.id}
                              className="me-2 inline-flex items-center gap-1"
                            >
                              {window.startTime}–{window.endTime}
                              <span className="text-xs text-navy/35">
                                (
                                {window.mode === "BOTH"
                                  ? "In-person & Video"
                                  : APPOINTMENT_MODE_LABELS[window.mode as "VIDEO"]}
                                )
                              </span>
                            </span>
                          ))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="mt-2 text-navy/35">
                No published timings — contact the facility directly.
              </p>
            )}
          </section>

          {/* Reviews */}
          <section>
            <h2 className="text-xl font-bold text-navy">
              {t("doctor.reviewsTitle", { n: doctor.reviews.length })}
            </h2>

            {reviewed === "1" && (
              <p className="mt-3 rounded-lg border border-aqua bg-aqua px-4 py-2.5 text-sm text-teal-dark">
                {t("doctor.thanks")}
              </p>
            )}

            {/* Review form for eligible patients */}
            {session?.role === "PATIENT" && canReview && (
              <div className="mt-4">
                <ReviewForm
                  doctorId={doctor.id}
                  existingRating={existingReview?.rating}
                  existingComment={existingReview?.comment}
                />
              </div>
            )}
            {session?.role === "PATIENT" && !canReview && (
              <p className="mt-3 rounded-lg bg-gray-bg px-4 py-2.5 text-sm text-navy/55">
                {t("doctor.reviewGate")}
              </p>
            )}

            <div className="mt-4 space-y-4">
              {doctor.reviews.map((review) => (
                <div
                  key={review.id}
                  className="rounded-2xl border border-gray-bg bg-white p-5"
                >
                  <div className="flex items-center justify-between">
                    <p className="font-semibold text-navy">
                      {review.patient.name}
                    </p>
                    <Stars rating={review.rating} />
                  </div>
                  {review.comment && (
                    <p className="mt-2 text-sm text-navy/75">{review.comment}</p>
                  )}
                  <p className="mt-2 text-xs text-navy/35">
                    {formatDate(review.createdAt)}
                  </p>
                </div>
              ))}
              {doctor.reviews.length === 0 && (
                <p className="text-navy/35">{t("doctor.noReviewsYet")}</p>
              )}
            </div>
          </section>
        </div>

        {/* Booking sidebar */}
        <aside>
          <div className="sticky top-24 rounded-2xl border border-gray-bg bg-white p-6 shadow-sm">
            <h3 className="font-bold text-navy">{t("doctor.bookTitle")}</h3>
            <ul className="mt-3 space-y-2 text-sm text-navy/75">
              <li className="flex justify-between">
                <span>🏥 {t("doctor.feeInPerson").replace("🏥 ", "")}</span>
                <span className="font-semibold">{formatFee(doctor.inPersonFee)}</span>
              </li>
              <li className="flex justify-between">
                <span>🎥 {t("doctor.feeVideo").replace("🎥 ", "")}</span>
                <span className="font-semibold">
                  {doctor.videoFee != null ? formatFee(doctor.videoFee) : "—"}
                </span>
              </li>
            </ul>
            <Link
              href={`/book/${doctor.id}`}
              className="mt-4 block rounded-lg bg-teal px-4 py-2.5 text-center font-semibold text-white transition hover:bg-teal-dark"
            >
              {t("doctor.bookTitle")}
            </Link>
            <p className="mt-3 text-center text-xs text-navy/35">
              {facilityName}
              <br />
              📍 {cityName}, {countryName}
            </p>
          </div>
        </aside>
      </div>
    </main>
  );
}
