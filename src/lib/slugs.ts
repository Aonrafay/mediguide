/** URL-friendly slug: "Medical Complex" -> "medical-complex" */
export function slugify(text: string) {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** ISO-2 country code -> flag emoji ("PK" -> 🇵🇰). Falls back to 🌐. */
export function flagEmoji(code: string) {
  if (!/^[A-Za-z]{2}$/.test(code)) return "🌐";
  return String.fromCodePoint(
    ...[...code.toUpperCase()].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65)
  );
}

/** "Dr. Ahmed Hassan" -> "AH" (ignores titles) for avatar initials. */
export function initials(name: string) {
  return name
    .replace(/^Dr\.?\s+/i, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]!.toUpperCase())
    .join("");
}

/** Deterministic pastel avatar color from a name. */
export function avatarColor(name: string) {
  const palette = [
    "bg-aqua text-teal",
    "bg-aqua text-teal",
    "bg-aqua text-teal-dark",
    "bg-rose-100 text-rose-700",
    "bg-aqua text-navy",
    "bg-aqua text-teal-dark",
  ];
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) % 997;
  return palette[hash % palette.length];
}

/** Parse the JSON string columns (images / languages) safely. */
export function parseJsonArray(value: string): string[] {
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}
