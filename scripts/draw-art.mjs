// Draws two pictures that the pages used to draw themselves, which held up the first view on phones by about
// 0.2 s each: the sunlight between the leaves, and the street map on the start page's example card.
//   node scripts/draw-art.mjs
import sharp from "sharp";

/** Rays fanning out from the top right, fading with distance. Angles in degrees, clockwise from 196° (0° is up). */
const RAYS = [[0, 0], [7, 0.13], [13, 0], [21, 0.09], [27, 0], [36, 0.12], [47, 0]];
async function light(name, boxW, boxH, w, h) {
  const px = Buffer.alloc(w * h * 4);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const x = ((i + 0.5) / w) * boxW;
      const y = ((j + 0.5) / h) * boxH;
      const turn = (Math.atan2(x - 0.94 * boxW, -(y + 0.04 * boxH)) * 180) / Math.PI;
      const at = (((turn - 196) % 360) + 360) % 360;
      const k = RAYS.findIndex(([a], n) => n > 0 && at <= a);
      const ray = k < 0 ? 0 : RAYS[k - 1][1] + ((at - RAYS[k - 1][0]) / (RAYS[k][0] - RAYS[k - 1][0])) * (RAYS[k][1] - RAYS[k - 1][1]);
      const far = Math.hypot((x - 0.94 * boxW) / (0.675 * boxW), y / boxH) / 0.78;
      px.set([226, 250, 170, Math.round(255 * ray * Math.max(0, 1 - far))], (j * w + i) * 4);
    }
  const out = await sharp(px, { raw: { width: w, height: h, channels: 4 } }).webp({ quality: 80, alphaQuality: 100 }).toFile(`public/art/${name}.webp`);
  console.log(name, out.size);
}
// The box is 120% of the screen each way (.canopy-light in glass.css). It has to cover the screen, empty left side and
// all: a picture that does not is taken for the page's main content when loading speed is measured.
await light("light-tall", 468, 1013, 312, 676);
await light("light-wide", 1728, 1080, 864, 540);

const MAP = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 520 240" width="780" height="360">
  <path d="M0 196 C 90 170, 150 214, 240 190 S 400 150, 520 178 L520 240 L0 240Z" fill="#4fbfc9" fill-opacity="0.55"/>
  <path d="M120 22 L 430 14 L 470 150 L 250 176 L 96 150 Z" fill="#fff" fill-opacity="0.3"/>
  <g stroke="#5fb596" stroke-opacity="0.6" fill="#86d3b4" fill-opacity="0.5">
    <rect x="170" y="140" width="46" height="30" rx="4"/><rect x="330" y="20" width="50" height="40" rx="4"/>
    <rect x="16" y="62" width="40" height="34" rx="4"/><rect x="340" y="128" width="36" height="28" rx="4"/>
  </g>
  <g stroke="#f4fbfa" stroke-opacity="0.85" stroke-linecap="round" fill="none">
    <path d="M-10 120 C 120 110, 260 132, 530 96" stroke-width="11"/><path d="M300 -10 C 290 70, 318 140, 296 250" stroke-width="9"/>
    <path d="M60 -10 L 150 250" stroke-width="6"/><path d="M400 -10 C 420 60, 380 120, 470 190" stroke-width="6"/>
    <path d="M-10 40 C 100 56, 200 30, 300 48" stroke-width="5"/>
  </g>
  <path d="M120 22 L 430 14 L 470 150 L 250 176 L 96 150 Z" fill="none" stroke="#3d8f80" stroke-opacity="0.75" stroke-width="1.5" stroke-dasharray="6 4"/>
  <radialGradient id="h"><stop offset="0" stop-color="#f0453f" stop-opacity="0.75"/><stop offset="0.55" stop-color="#f0453f" stop-opacity="0.2"/><stop offset="1" stop-color="#f0453f" stop-opacity="0.06"/></radialGradient>
  <circle cx="302" cy="106" r="35" fill="url(#h)" stroke="#d8655c" stroke-opacity="0.45" stroke-width="1.25"/>
</svg>`;
const map = await sharp(Buffer.from(MAP)).webp({ quality: 66, alphaQuality: 60, effort: 6 }).toFile("public/art/ward-map.webp");
console.log("ward-map", map.size);
