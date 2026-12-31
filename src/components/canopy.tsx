import { CanopyMotion } from "@/components/canopy-motion";

/**
 * Fixed page background: Kochi's waterfront at night. The leaves in front are separate pictures so that they can move in the breeze.
 * With `opening`, they part as the screen appears (start page and log-in, when reached from another page).
 */
export function Canvas({ opening = false }: { opening?: boolean }) {
  return (
    <div aria-hidden className={`canvas ${opening ? "canvas-opening" : ""}`}>
      {/* Named only in the style sheet, it would be found late. Only this one: more of them get in each other's way. */}
      <link rel="preload" as="image" href="/art/leaf-near.webp" />
      <div className="canopy" />
      <div className="canopy-light" />
      {["a", "b"].map((l) => (
        <div key={l} className={`front-leaf front-leaf-${l}`}>
          <div />
        </div>
      ))}
      <div className="pollen">
        {Array.from({ length: 9 }, (_, i) => <span key={i} />)}
      </div>
      <CanopyMotion />
    </div>
  );
}
