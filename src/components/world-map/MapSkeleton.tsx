/**
 * Loading placeholder for the 3D world map. Rendered while the three.js bundle
 * is being fetched — it is plain markup so it is safe to server-render too.
 */
export default function MapSkeleton() {
  return (
    <div
      className="relative h-[380px] overflow-hidden rounded-3xl border border-gray-bg sm:h-[460px] lg:h-[560px]"
      style={{
        background: "radial-gradient(circle at 50% 38%, #10404f 0%, #071b2b 62%, #030e16 100%)",
      }}
      aria-busy="true"
      aria-label="Loading world map"
    >
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="h-10 w-10 animate-spin rounded-full border-2 border-white/25 border-t-white/80" />
      </div>
      <p className="absolute inset-x-0 bottom-4 text-center text-xs text-white/55">
        Loading world map…
      </p>
    </div>
  );
}
