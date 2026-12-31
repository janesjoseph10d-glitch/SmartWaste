// Draws the page background: Kochi's waterfront at night, and the ribbon of green light that lies over it.
//   node scripts/draw-city.mjs
import sharp from "sharp";

let seed = 11;
const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const between = (a, b) => a + rand() * (b - a);
const pick = (list) => list[Math.floor(rand() * list.length)];
const n = (x) => x.toFixed(1);

/** One row of buildings standing on y = 0, with some of their windows lit. */
function row({ width, low, high, wide, fill, lit, gap = 0, pane = 1 }) {
  let shapes = "";
  let lights = "";
  for (let x = -20; x < width + 20; ) {
    const w = between(wide * 0.6, wide * 1.5);
    // Taller towards both sides: the middle is where cards and text are.
    const side = Math.abs((x + w / 2) / width - 0.5) * 2;
    const h = between(low, high) * (0.5 + 0.62 * side ** 1.3) * (rand() < 0.14 ? 1.35 : 1);
    shapes += `<rect x="${n(x)}" y="${n(-h)}" width="${n(w)}" height="${n(h + 2)}"/>`;
    const top = rand();
    if (top < 0.3) shapes += `<rect x="${n(x + w * 0.2)}" y="${n(-h - w * 0.32)}" width="${n(w * 0.6)}" height="${n(w * 0.34)}"/>`;
    else if (top < 0.42) shapes += `<path d="M${n(x)} ${n(-h)}L${n(x + w)} ${n(-h - w * 0.5)}V${n(-h + 2)}H${n(x)}Z"/>`;
    if (rand() < 0.2) shapes += `<rect x="${n(x + w * 0.48)}" y="${n(-h - w * 0.95)}" width="${n(1.6 * pane)}" height="${n(w)}"/>`;
    if (lit) {
      const [cx, cy] = [7.5 * pane, 11 * pane];
      for (let r = 0; r * cy < h - 16 * pane; r++) {
        const floor = rand() < 0.12 ? 0.75 : lit;
        for (let c = 0; (c + 1) * cx < w - 5 * pane; c++)
          if (rand() < floor)
            lights += `<rect x="${n(x + 5 * pane + c * cx)}" y="${n(-h + 9 * pane + r * cy)}" width="${n(4 * pane)}" height="${n(5 * pane)}" fill="${pick(["#ffe2a6", "#ffd28a", "#d9fbe6", "#a7f3d0", "#8fe3ee"])}" opacity="${between(0.12, 0.5).toFixed(2)}"/>`;
      }
    }
    x += w + between(0, gap);
  }
  return `<g fill="${fill}">${shapes}</g>${lights}`;
}

function palm(x, y, size, lean) {
  const [tx, ty] = [x + lean * size, y - size];
  let fronds = "";
  for (let i = 0; i < 11; i++) {
    const a = Math.PI * (-1.12 + (i / 10) * 1.24);
    const r = size * between(0.42, 0.56);
    const [ex, ey] = [tx + Math.cos(a) * r, ty + Math.sin(a) * r * 0.62 + size * 0.2];
    const [mx, my] = [tx + Math.cos(a) * r * 0.55, ty + Math.sin(a) * r * 0.85 - size * 0.05];
    fronds += `<path d="M${n(tx)} ${n(ty)}Q${n(mx)} ${n(my - size * 0.05)} ${n(ex)} ${n(ey)}Q${n(mx)} ${n(my + size * 0.07)} ${n(tx)} ${n(ty)}Z"/>`;
  }
  return `<path d="M${n(x)} ${n(y)}Q${n(x + lean * size * 0.2)} ${n(y - size * 0.6)} ${n(tx)} ${n(ty)}" fill="none" stroke="#010807" stroke-width="${n(size * 0.045)}"/><g fill="#010807">${fronds}</g>`;
}

/** A Chinese fishing net, the landmark of Fort Kochi, raised over the water. */
function net(x, y, s) {
  const p = (a, b) => `${n(x + a * s)} ${n(y + b * s)}`;
  const mesh = [0.2, 0.4, 0.6, 0.8].map((t) => `M${p(40 + 90 * t, -78 + 6 * t)}Q${p(80 + 10 * t, -30)} ${p(52 + 72 * t, -84 + 10 * t)}`).join("");
  return `<g fill="none" stroke="#3b7c76" stroke-linecap="round">
    <path stroke-width="${n(3.4 * s)}" d="M${p(-34, 6)}L${p(6, -62)}M${p(10, 6)}L${p(6, -62)}M${p(-60, -18)}L${p(86, -118)}M${p(-44, 6)}V${n(y - 4 * s)}"/>
    <path stroke-width="${n(2 * s)}" d="M${p(86, -118)}Q${p(52, -112)} ${p(34, -76)}M${p(86, -118)}Q${p(122, -112)} ${p(138, -74)}M${p(86, -118)}Q${p(70, -104)} ${p(62, -88)}M${p(86, -118)}Q${p(104, -104)} ${p(112, -88)}"/>
    <path stroke-width="${n(1.1 * s)}" opacity="0.85" d="M${p(34, -76)}Q${p(86, -14)} ${p(138, -74)}M${p(62, -88)}Q${p(86, -40)} ${p(112, -88)}M${p(34, -76)}L${p(62, -88)}H${n(x + 112 * s)}L${p(138, -74)}${mesh}"/>
    <path stroke-width="${n(0.9 * s)}" d="M${p(6, -62)}L${p(-60, -18)}M${p(-60, -18)}v${n(14 * s)}"/></g>`;
}

async function city(name, W, H, scale, quality) {
  seed = 11;
  const y = H * 0.66; // the waterline
  const far = row({ width: W, low: 90 * scale, high: 250 * scale, wide: 46 * scale, fill: "#12363a" });
  const mid = row({ width: W, low: 100 * scale, high: 320 * scale, wide: 62 * scale, fill: "#0a2529", lit: 0.1, gap: 26 * scale, pane: scale * 0.85 });
  const near = row({ width: W, low: 70 * scale, high: 400 * scale, wide: 84 * scale, fill: "#051619", lit: 0.17, gap: 90 * scale, pane: scale });
  const skyline = `<g filter="url(#soft)">${far}</g><rect x="0" y="${-260 * scale}" width="${W}" height="${262 * scale}" fill="url(#haze)"/>${mid}${near}`;
  const ripples = Array.from({ length: 150 }, () => {
    const t = rand() ** 1.6;
    return `<rect x="${n(between(-40, W))}" y="${n(y + 6 + t * (H - y))}" width="${n(between(30, 190) * (0.6 + t))}" height="${n(0.8 + t * 2.2)}" rx="1" fill="${pick(["#5fb8b0", "#7ee0b8", "#02090a", "#02090a"])}" opacity="${between(0.05, 0.2).toFixed(2)}"/>`;
  }).join("");
  const trees = Array.from({ length: Math.ceil(W / 26) }, (_, i) => {
    const side = Math.abs((i * 26) / W - 0.5) * 2;
    const r = between(8, 20) * scale * (0.35 + side);
    return `<ellipse cx="${i * 26}" cy="${n(y)}" rx="${n(r * 1.7)}" ry="${n(r)}"/>`;
  }).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#020909"/><stop offset="0.45" stop-color="#071c21"/><stop offset="1" stop-color="#1b4a50"/></linearGradient>
    <radialGradient id="moon" cx="0.8" cy="0.16" r="0.6"><stop offset="0" stop-color="#2d5b74" stop-opacity="0.62"/><stop offset="1" stop-color="#2d5b74" stop-opacity="0"/></radialGradient>
    <linearGradient id="haze" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b6f70" stop-opacity="0"/><stop offset="1" stop-color="#2f7d76" stop-opacity="0.42"/></linearGradient>
    <linearGradient id="water" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#113439"/><stop offset="0.35" stop-color="#071b1e"/><stop offset="1" stop-color="#010707"/></linearGradient>
    <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#010707" stop-opacity="0"/><stop offset="1" stop-color="#010707" stop-opacity="0.92"/></linearGradient>
    <radialGradient id="edge" cx="0.5" cy="0.5" r="0.75"><stop offset="0.5" stop-color="#010707" stop-opacity="0"/><stop offset="1" stop-color="#010707" stop-opacity="0.6"/></radialGradient>
    <filter id="soft"><feGaussianBlur stdDeviation="${2.4 * scale}"/></filter>
    <filter id="mirror" x="0" y="-5%" width="100%" height="110%"><feGaussianBlur stdDeviation="${2.2 * scale} ${9 * scale}"/></filter>
    <filter id="cloud" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="${0.0022 / scale} ${0.0062 / scale}" numOctaves="4" seed="4"/><feColorMatrix values="0 0 0 0 0.3  0 0 0 0 0.52  0 0 0 0 0.56  1.5 0 0 0 -0.66"/></filter>
    <clipPath id="below"><rect x="0" y="${y}" width="${W}" height="${H - y}"/></clipPath>
  </defs>
  <rect width="${W}" height="${y + 2}" fill="url(#sky)"/>
  <rect width="${W}" height="${y}" filter="url(#cloud)" opacity="0.3"/>
  <rect width="${W}" height="${y}" fill="url(#moon)"/>
  <g transform="translate(0 ${y})">${skyline}</g>
  <rect y="${y}" width="${W}" height="${H - y}" fill="url(#water)"/>
  <g clip-path="url(#below)"><g transform="translate(0 ${y}) scale(1 -0.8)" filter="url(#mirror)" opacity="0.62">${skyline}</g></g>
  ${ripples}
  <rect y="${y}" width="${W}" height="${H - y}" fill="url(#fade)"/>
  <g fill="#020c0b">${trees}<rect y="${y}" width="${W}" height="${4 * scale}"/></g>
  ${palm(W * 0.045, y + 6, 190 * scale, 0.1)}${palm(W * 0.1, y + 6, 140 * scale, -0.12)}${palm(W * 0.955, y + 6, 170 * scale, -0.1)}
  ${W > H ? net(W * 0.066, y + 128, 0.8) + net(W * 0.485, y + 40, 0.5) : net(W * 0.22, y + 150, 1.5)}
  <rect width="${W}" height="${H}" fill="url(#edge)"/></svg>`;
  const out = await sharp(Buffer.from(svg), { unlimited: true }).webp({ quality, effort: 6 }).toFile(`public/art/${name}.webp`);
  console.log(name, `${out.width}x${out.height}`, out.size);
}

/** Folds of green light sweeping up to the right, on a clear ground. */
async function ribbon(name, W, H, quality) {
  const p = (x, y) => `${n(x * W)} ${n(y * H)}`;
  const fold = (lift, id) => `<path fill="url(#${id})" d="M${p(0.1, 1.02)}C${p(0.42, 1.0 - lift * 0.2)} ${p(0.72, 0.94 - lift * 0.55)} ${p(1.02, 0.56 - lift)}L${p(1.02, 1.02)}Z"/>`;
  const edge = (lift, width, opacity, blur) => `<path fill="none" stroke="url(#line)" stroke-width="${width}" opacity="${opacity}" ${blur ? `filter="url(#${blur})"` : ""} d="M${p(0.1, 1.02)}C${p(0.42, 1.0 - lift * 0.2)} ${p(0.72, 0.94 - lift * 0.55)} ${p(1.02, 0.56 - lift)}"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <defs>
    <linearGradient id="one" x1="0.35" y1="0.25" x2="0.75" y2="1"><stop offset="0" stop-color="#2fbf4a" stop-opacity="0.5"/><stop offset="0.4" stop-color="#0d6b3a" stop-opacity="0.34"/><stop offset="1" stop-color="#03241a" stop-opacity="0.12"/></linearGradient>
    <linearGradient id="two" x1="0.35" y1="0.25" x2="0.8" y2="1"><stop offset="0" stop-color="#7bea4b" stop-opacity="0.6"/><stop offset="0.35" stop-color="#1c9a45" stop-opacity="0.42"/><stop offset="1" stop-color="#043021" stop-opacity="0.3"/></linearGradient>
    <linearGradient id="line" x1="0" y1="1" x2="1" y2="0"><stop offset="0.1" stop-color="#5fe04a" stop-opacity="0"/><stop offset="0.6" stop-color="#8cf25a"/><stop offset="1" stop-color="#d8ffab"/></linearGradient>
    <filter id="wide" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="${W * 0.016}"/></filter>
    <filter id="slim" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="${W * 0.003}"/></filter>
  </defs>
  ${fold(0.06, "one")}${edge(0.06, W * 0.02, 0.4, "wide")}${edge(0.06, W * 0.0022, 0.6)}
  ${fold(-0.13, "two")}${edge(-0.13, W * 0.026, 0.65, "wide")}${edge(-0.13, W * 0.006, 0.8, "slim")}${edge(-0.13, W * 0.002, 0.95)}
  ${fold(-0.27, "one")}${edge(-0.27, W * 0.0016, 0.45)}</svg>`;
  const out = await sharp(Buffer.from(svg)).webp({ quality, alphaQuality: 80, effort: 6 }).toFile(`public/art/${name}.webp`);
  console.log(name, `${out.width}x${out.height}`, out.size);
}

await city("city-wide", 1920, 1200, 1, 80);
await city("city-tall", 900, 1700, 0.95, 78);
await ribbon("ribbon-wide", 1440, 900, 60);
await ribbon("ribbon-tall", 700, 1320, 60);
