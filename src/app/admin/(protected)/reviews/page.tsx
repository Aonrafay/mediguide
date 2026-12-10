import Link from "next/link";

import { ErrorBanner, PageHeader, Table } from "@/components/admin/table";
import { deleteReview, setReviewApproval } from "@/lib/actions/engagement";
import { reviewWhere, type AdminScope } from "@/lib/adminScope";
import { requireCountryView } from "@/lib/adminContext";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/utils";

export const metadata = { title: "Reviews" };
export const instant = false;

const FILTERS = ["PENDING", "APPROVED", "REJECTED"] as const;

export default async function AdminReviewsPage({
  searchParams,
}: PageProps<"/admin/reviews">) {
  // Drill-down: requires an open country panel
  const ctx = await requireCountryView();
  const scope: AdminScope = {
    type: "COUNTRY",
    countryId: ctx.countryId,
    countryName: ctx.countryName,
    countryCode: ctx.countryCode,
  };

  const { error, filter } = await searchParams;
  const filterValue =
    typeof filter === "string" && FILTERS.includes(filter as "PENDING")
      ? filter
      : "PENDING";

  const reviews = await db.review.findMany({
    where: {
      ...reviewWhere(scope),
      ...(filterValue === "PENDING"
        ? { isApproved: false }
        : { isApproved: true }),
    },
    orderBy: { createdAt: "desc" },
    include: {
      patient: { select: { name: true, email: true } },
      doctor: { select: { name: true, specialty: { select: { name: true } } } },
    },
  });

  void filterValue;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reviews"
        subtitle={`Moderate reviews written for ${scope.countryName}'s doctors. Approved reviews count toward ratings.`}
      />

      <ErrorBanner message={error} />

      {/* Filter */}
      <div className="flex flex-wrap gap-2">
        {FILTERS.filter((f) => f !== "REJECTED").map((f) => (
          <Link
            key={f}
            href={`/admin/reviews?filter=${f}`}
            className={`rounded-full px-3 py-1.5 text-sm font-medium ${
              filterValue === f
                ? "bg-teal text-white"
                : "bg-white text-navy/75 ring-1 ring-gray-bg hover:bg-gray-bg"
            }`}
          >
            {f === "PENDING" ? "Pending approval" : "Approved"}
          </Link>
        ))}
      </div>

      <Table head={["Patient", "Doctor", "Rating", "Comment", "Date", "Actions"]}>
        {reviews.map((review) => (
          <tr key={review.id} className="text-navy">
            <td className="px-4 py-3">
              <p className="font-medium text-navy">{review.patient.name}</p>
              <p className="text-xs text-navy/35">{review.patient.email}</p>
            </td>
            <td className="px-4 py-3">
              <p className="font-medium text-navy">{review.doctor.name}</p>
              <p className="text-xs text-navy/35">{review.doctor.specialty.name}</p>
            </td>
            <td className="px-4 py-3">
              <span className="text-navy/35">{"★".repeat(review.rating)}</span>
              <span className="text-navy/35">{"★".repeat(5 - review.rating)}</span>
            </td>
            <td className="max-w-xs px-4 py-3">
              {review.comment ?? <span className="text-navy/35">—</span>}
            </td>
            <td className="px-4 py-3 text-xs">{formatDate(review.createdAt)}</td>
            <td className="px-4 py-3">
              <div className="flex flex-wrap gap-2 text-xs">
                {!review.isApproved && (
                  <form action={setReviewApproval}>
                    <input type="hidden" name="id" value={review.id} />
                    <input type="hidden" name="approve" value="1" />
                    <button
                      type="submit"
                      className="rounded-lg px-2.5 py-1 font-medium text-teal-dark ring-1 ring-teal/50 transition hover:bg-aqua"
                    >
                      Approve
                    </button>
                  </form>
                )}
                {review.isApproved && (
                  <form action={setReviewApproval}>
                    <input type="hidden" name="id" value={review.id} />
                    <input type="hidden" name="approve" value="0" />
                    <button
                      type="submit"
                      className="rounded-lg px-2.5 py-1 font-medium text-navy ring-1 ring-teal/50 transition hover:bg-aqua"
                    >
                      Unpublish
                    </button>
                  </form>
                )}
                <form action={deleteReview}>
                  <input type="hidden" name="id" value={review.id} />
                  <button
                    type="submit"
                    className="rounded-lg px-2.5 py-1 font-medium text-rose-700 ring-1 ring-rose-200 transition hover:bg-rose-50"
                  >
                    Delete
                  </button>
                </form>
              </div>
            </td>
          </tr>
        ))}
        {reviews.length === 0 && (
          <tr>
            <td colSpan={6} className="px-4 py-10 text-center text-navy/35">
              No reviews here right now.
            </td>
          </tr>
        )}
      </Table>
    </div>
  );
}

