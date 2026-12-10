import { NextResponse, type NextRequest } from "next/server";

import { db } from "@/lib/db";
import { slugify } from "@/lib/slugs";

/**
 * Existence checks for public detail routes.
 *
 * With Cache Components / PPR, the static shell is sent with `200` before the
 * page's `notFound()` runs inside the streamed hole, so missing pages used to
 * answer HTTP 200 (a "soft 404", only softened by an injected noindex tag).
 * Next.js documents Proxy as the place to run these checks so the real `404`
 * status is preserved (see `loading.md` → Status codes).
 *
 * Every check fails OPEN: on any error we let the request through and the page
 * itself still renders its own not-found UI.
 */

/** Prisma `cuid()` ids start with `c` and contain no spaces/hyphens. */
const CUID = /^c[^\s-]{8,}$/;

async function exists(pathname: string): Promise<boolean> {
  const segs = pathname.split("/").filter(Boolean);
  const [head, a, b, c] = segs;

  /* /c/[countryCode](/[citySlug](/[typeSlug])) — mirrors the page queries */
  if (head === "c") {
    if (segs.length > 4) return true; // no such route — let Next 404 it
    if (!a) return true; // /c alone has no route either
    if (!/^[A-Za-z]{2}$/.test(a)) return false;

    const country = await db.country.findFirst({
      where: { code: a.toUpperCase(), isActive: true },
      select: { id: true },
    });
    if (!country) return false;
    if (!b) return true;

    const cities = await db.city.findMany({
      where: { countryId: country.id, isActive: true },
      select: { name: true },
    });
    if (!cities.some((city) => slugify(city.name) === b)) return false;
    if (!c) return true;

    // The type page lists ALL facility types (no isActive filter) — match that.
    const types = await db.facilityType.findMany({ select: { name: true } });
    return types.some((type) => slugify(type.name) === c);
  }

  /* /facility/[id] and /portfolio/[id] both look up an active facility */
  if (head === "facility" || head === "portfolio") {
    if (segs.length !== 2) return true;
    if (!a || !CUID.test(a)) return false;
    const facility = await db.facility.findFirst({
      where: { id: a, isActive: true },
      select: { id: true },
    });
    return !!facility;
  }

  /* /doctor/[id] and /book/[id] both look up an active doctor */
  if (head === "doctor" || head === "book") {
    if (segs.length !== 2) return true;
    if (!a || !CUID.test(a)) return false;
    const doctor = await db.doctor.findFirst({
      where: { id: a, isActive: true },
      select: { id: true },
    });
    return !!doctor;
  }

  /* /blog/[slug] — published posts only (the list page is /blog itself) */
  if (head === "blog") {
    if (segs.length !== 2) return true;
    const post = await db.blogPost.findFirst({
      where: { slug: a, isPublished: true },
      select: { id: true },
    });
    return !!post;
  }

  return true;
}

export default async function proxy(request: NextRequest) {
  let ok = true;
  try {
    ok = await exists(request.nextUrl.pathname);
  } catch {
    ok = true; // fail open — the page's own notFound() still applies
  }

  if (!ok) {
    // Rewrite to the built-in not-found route: it renders the same 404 UI the
    // pages produce, but with a real HTTP 404 status.
    return NextResponse.rewrite(new URL("/_not-found", request.url));
  }
}

export const config = {
  matcher: [
    "/c/:path*",
    "/facility/:path*",
    "/doctor/:path*",
    "/portfolio/:path*",
    "/book/:path*",
    "/blog/:path*",
  ],
};
