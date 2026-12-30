/**
 * The optics of a glass slab with a rounded rim, seen from straight above. In the flat middle light passes
 * through unbent. Over the rim the surface curves down to the edge, so what is behind it is seen from
 * further in, more so the closer to the edge: that squeezed band is what makes glass look thick.
 */
/** `full`: the contents reach the edge, as in a table. The rim is slim there, so that its light stays off the text. */
export type Slab = { width: number; height: number; radius: number; full?: boolean };

const INDEX = 1.5; // of refraction: window glass
const STEPS = 128;
/** Towards the light: up and to the left, where the sun comes through on a pane's brighter corner. */
const LIGHT = { x: -0.6, y: -0.8 };

/** Height of the rim, 0 at the edge and 1 where it meets the flat: a little fuller than a quarter circle. */
const profile = (t: number) => (1 - (1 - t) ** 2.4) ** (1 / 2.4);

/** How far a ray is bent at each step from the edge (0) to the flat (last), as a share of the strongest bend. */
export const BEND: readonly number[] = (() => {
  const raw = Array.from({ length: STEPS + 1 }, (_, i) => {
    const t = Math.max(i / STEPS, 0.004);
    const slope = (profile(Math.min(1, t + 0.002)) - profile(t - 0.002)) / 0.004;
    const into = Math.atan(slope);
    return profile(t) * Math.tan(into - Math.asin(Math.sin(into) / INDEX));
  });
  const most = Math.max(...raw);
  return raw.map((x) => x / most);
})();

/** Width of the curved rim: thinner on small panes, or they would be all rim. */
export const rimWidth = ({ width, height, full }: Slab) => Math.round(Math.min(full ? 9 : 26, Math.min(width, height) * 0.2));

/** Distance from the edge at a point (negative outside), and the direction from there straight into the slab. */
export function edgeAt({ width, height, radius }: Slab, x: number, y: number) {
  const px = x - width / 2;
  const py = y - height / 2;
  const qx = Math.abs(px) - width / 2 + radius;
  const qy = Math.abs(py) - height / 2 + radius;
  const sx = px < 0 ? 1 : -1;
  const sy = py < 0 ? 1 : -1;
  if (qx > 0 && qy > 0) {
    const far = Math.hypot(qx, qy);
    return { depth: radius - far, nx: (sx * qx) / far, ny: (sy * qy) / far };
  }
  return qx > qy ? { depth: radius - qx, nx: sx, ny: 0 } : { depth: radius - qy, nx: 0, ny: sy };
}

/** Calls `paint` for each pixel of the rim, and only those: the middle of a large card is most of it. */
function overRim(slab: Slab, scale: number, reach: number, paint: (index: number, depth: number, nx: number, ny: number, across: number, down: number) => void) {
  const w = Math.round(slab.width * scale);
  const h = Math.round(slab.height * scale);
  const band = Math.ceil(Math.max(reach, slab.radius) * scale);
  for (let y = 0; y < h; y++) {
    const whole = y < band || y >= h - band;
    for (let x = 0; x < w; x++) {
      if (!whole && x === band) x = Math.max(band, w - band);
      const { depth, nx, ny } = edgeAt(slab, (x + 0.5) / scale, (y + 0.5) / scale);
      if (depth > -1 && depth < reach) paint((y * w + x) * 4, depth, nx, ny, x / w, y / h);
    }
  }
}

function sheet(slab: Slab, scale: number) {
  const canvas = new OffscreenCanvas(Math.round(slab.width * scale), Math.round(slab.height * scale));
  const pen = canvas.getContext("2d")!;
  return { canvas, pen };
}

/** Half size looks the same, because the bend changes smoothly, and scrolls at 60 frames a second instead of 30. */
const BEND_SCALE = 0.5;

/** For feDisplacementMap: red is the shift across, green the shift down, mid-grey none. */
export function drawBend(slab: Slab) {
  const { canvas, pen } = sheet(slab, BEND_SCALE);
  pen.fillStyle = "rgb(128 128 128)";
  pen.fillRect(0, 0, canvas.width, canvas.height);
  const image = pen.getImageData(0, 0, canvas.width, canvas.height);
  const rim = rimWidth(slab);
  overRim(slab, BEND_SCALE, rim, (i, depth, nx, ny) => {
    const bend = BEND[Math.round((Math.max(0, depth) / rim) * STEPS)] * 127;
    image.data[i] = 128 + nx * bend;
    image.data[i + 1] = 128 + ny * bend;
  });
  pen.putImageData(image, 0, 0);
  return canvas;
}

/**
 * The light the rim catches: a line along the edge, a soft glow over the curve and a faint line where it turns
 * flat. Brightest at the corner that faces the light and at the opposite one, where light leaves the glass, and
 * running out along the sides from there.
 */
export function drawRim(slab: Slab, scale: number) {
  const { canvas, pen } = sheet(slab, scale);
  const image = pen.createImageData(canvas.width, canvas.height);
  const rim = rimWidth(slab);
  overRim(slab, scale, rim + 2, (i, depth, nx, ny, across, down) => {
    const facing = nx * LIGHT.x + ny * LIGHT.y;
    const run = Math.abs(across + down - 1); // 1 at the two bright corners, 0 at the others
    const lit = facing ** 2 * (0.12 + 0.88 * run ** 1.5) * (facing > 0 ? 0.75 : 1);
    const line = Math.exp(-(((depth - 0.9) / 0.75) ** 2)) * (0.26 + 0.74 * lit);
    const glow = Math.max(0, 1 - depth / rim) ** 2 * (0.06 + 0.34 * lit);
    const turn = Math.exp(-(((depth - rim * 0.45) / 1.8) ** 2)) * (0.015 + 0.24 * lit);
    const inside = Math.min(1, Math.max(0, depth * scale + 0.5));
    image.data[i] = 250;
    image.data[i + 1] = 255;
    image.data[i + 2] = 244;
    image.data[i + 3] = Math.min(1, line + glow + turn) * inside * 255;
  });
  pen.putImageData(image, 0, 0);
  return canvas;
}
