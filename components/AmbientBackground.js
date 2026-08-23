/**
 * Site-wide ambient background: a few slowly-drifting soft glow orbs
 * plus a handful of tiny particles that fade in/out and occasionally
 * flicker. Pure CSS (transform/opacity only — cheap for the compositor,
 * no layout/paint cost), fixed behind all page content (see .page's
 * z-index in globals.css), and fully disabled under
 * prefers-reduced-motion. Deliberately subtle — see .ambient-* rules.
 */
export default function AmbientBackground() {
  return (
    <>
      <div className="ambient-bg" aria-hidden="true">
        <span className="ambient-orb ambient-orb-a" />
        <span className="ambient-orb ambient-orb-b" />
        <span className="ambient-orb ambient-orb-c" />
        <span className="ambient-spark" />
        <span className="ambient-spark" />
        <span className="ambient-spark" />
        <span className="ambient-spark" />
        <span className="ambient-spark" />
      </div>
      <div className="ambient-beam-layer" aria-hidden="true">
        <span className="ambient-beam" />
      </div>
    </>
  );
}
