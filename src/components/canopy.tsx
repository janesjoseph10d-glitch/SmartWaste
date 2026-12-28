import { CanopyMotion } from "@/components/canopy-motion";

/**
 * Fixed page background: a dark leaf canopy for the public, citizen and worker screens, soft mint for
 * the admin workspace. The front leaves are separate pictures so that they can move in the breeze.
 * With `opening`, they part as the screen appears (start page and sign-in).
 */
export function Canvas({ dark = false, opening = false }: { dark?: boolean; opening?: boolean }) {
  return (
    <div aria-hidden className={`canvas ${dark ? "canvas-dark" : ""} ${opening ? "canvas-opening" : ""}`}>
      {dark && (
        <>
          <div className="canopy" />
          <div className="canopy-light" />
          {["a", "b", "c"].map((l) => (
            <div key={l} className={`front-leaf front-leaf-${l}`}>
              <div />
            </div>
          ))}
          <div className="pollen">
            {Array.from({ length: 9 }, (_, i) => <span key={i} />)}
          </div>
          <CanopyMotion />
        </>
      )}
    </div>
  );
}
