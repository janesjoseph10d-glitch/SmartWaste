import { CanopyMotion } from "@/components/canopy-motion";

function Leaves({ opening }: { opening: boolean }) {
  return (
    <div className={`canvas ${opening ? "canvas-opening" : ""}`}>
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
    </div>
  );
}

/**
 * Fixed page background: a dark leaf canopy, and from tablet size up one large pane of frosted glass that
 * holds the whole page (put `framed` on the page wrapper). The leaves are drawn a second time on top, cut
 * to the strip outside the pane, so that a page scrolls inside the frame and never over its edge.
 * With `opening`, the front leaves part as the screen appears (start page and sign-in).
 */
export function Canvas({ opening = false }: { opening?: boolean }) {
  return (
    <div aria-hidden className="scene">
      <Leaves opening={opening} />
      <div className="pane" />
      <div className="pane-outside">
        <Leaves opening={opening} />
      </div>
      <div className="pane-edge" />
      <CanopyMotion />
    </div>
  );
}
