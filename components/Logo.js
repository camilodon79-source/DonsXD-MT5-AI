/**
 * DONSXD MT5 AI logo mark. The image itself (public/logo-dx.png) is
 * always static — per spec, only the ring around it animates, plus an
 * occasional quick light sweep across the glyph. Both are pure CSS
 * (no animation library), and both respect prefers-reduced-motion.
 */
export default function Logo({ size = 40, ring = true, sheen = true, className = "" }) {
  return (
    <div className={"dx-logo " + className} style={{ width: size, height: size }}>
      {ring && (
        <>
          <span className="dx-logo-ring dx-logo-ring-a" />
          <span className="dx-logo-ring dx-logo-ring-b" />
        </>
      )}
      <span className="dx-logo-img-wrap">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo-dx.png" alt="DONSXD MT5 AI" className="dx-logo-img" />
        {sheen && <span className="dx-logo-sheen" />}
      </span>
    </div>
  );
}
