// Nature illustrations: flat two-tone leaves drawn from one shape. Always decorative.

function Leaf({ x, y, r, s = 1, fill, shade }: { x: number; y: number; r: number; s?: number; fill: string; shade: string }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}>
      <path d="M0 0C14-20 46-28 80-8 52 16 20 18 0 0Z" fill={fill} />
      <path d="M0 0C26-6 54-9 80-8 52 16 20 18 0 0Z" fill={shade} />
    </g>
  );
}

/** A stem with paired leaves. */
export function Sprig({ className, light = "var(--eco)", dark = "var(--emerald)" }: { className?: string; light?: string; dark?: string }) {
  return (
    <svg viewBox="0 0 200 240" className={className} aria-hidden>
      <path d="M96 238C104 170 92 110 112 34" fill="none" stroke={dark} strokeWidth="3" strokeLinecap="round" />
      <Leaf x={99} y={200} r={-152} s={0.95} fill={light} shade={dark} />
      <Leaf x={101} y={176} r={-28} s={1.05} fill={light} shade={dark} />
      <Leaf x={99} y={142} r={-146} s={0.95} fill={light} shade={dark} />
      <Leaf x={99} y={116} r={-36} s={0.95} fill={light} shade={dark} />
      <Leaf x={102} y={86} r={-136} s={0.75} fill={light} shade={dark} />
      <Leaf x={106} y={62} r={-44} s={0.7} fill={light} shade={dark} />
      <Leaf x={112} y={36} r={-84} s={0.5} fill={light} shade={dark} />
    </svg>
  );
}

/** Fixed page background: deep emerald for citizens and workers, soft mint for the admin workspace. */
export function Canvas({ dark = false }: { dark?: boolean }) {
  return (
    <div aria-hidden className={`canvas ${dark ? "canvas-dark" : ""}`}>
      {dark && (
        <>
          <Sprig className="leaf-blur -right-24 -top-10 w-80 rotate-[200deg] opacity-30 sm:w-[440px]" />
          <Sprig className="leaf-blur -bottom-16 -left-24 w-80 rotate-[32deg] opacity-25 sm:w-[460px]" />
        </>
      )}
    </div>
  );
}

/** Low hills with plants, for the foot of the success, sign-in and splash screens. */
export function Meadow({ className = "", tone = "light" }: { className?: string; tone?: "light" | "dark" }) {
  const c =
    tone === "light"
      ? { back: "#d1fae5", mid: "#a7e8c8", front: "#5fcf9f", leaf: "#10b981", shade: "#087a50" }
      : { back: "#065f46", mid: "#075238", front: "#04402f", leaf: "#0c9468", shade: "#066a49" };
  const plants = [
    { x: 34, y: 112, s: 0.42, r: -8 },
    { x: 78, y: 122, s: 0.28, r: 6 },
    { x: 318, y: 116, s: 0.34, r: -6 },
    { x: 362, y: 104, s: 0.5, r: 8 },
  ];
  return (
    <svg viewBox="0 0 400 130" preserveAspectRatio="xMidYMax slice" className={`meadow block w-full overflow-visible ${className}`} aria-hidden>
      <path d="M0 84C70 48 140 62 208 78S340 88 400 56V130H0Z" fill={c.back} />
      <path d="M0 104C60 78 130 90 196 100S330 88 400 92V130H0Z" fill={c.mid} />
      {plants.map((p, i) => (
        <g key={p.x} transform={`translate(${p.x} ${p.y}) rotate(${p.r}) scale(${p.s})`}>
          <g className="meadow-plant" style={{ animationDelay: `${i * -1.7}s` }}>
          <path d="M0 0C6-60-4-110 8-170" fill="none" stroke={c.shade} strokeWidth="5" strokeLinecap="round" />
          <Leaf x={2} y={-40} r={-150} fill={c.leaf} shade={c.shade} />
          <Leaf x={2} y={-58} r={-30} fill={c.leaf} shade={c.shade} />
          <Leaf x={2} y={-100} r={-142} s={0.85} fill={c.leaf} shade={c.shade} />
          <Leaf x={3} y={-118} r={-38} s={0.85} fill={c.leaf} shade={c.shade} />
          <Leaf x={8} y={-168} r={-82} s={0.65} fill={c.leaf} shade={c.shade} />
         </g>
        </g>
      ))}
      <path d="M0 122C90 104 170 112 240 118S350 116 400 110V130H0Z" fill={c.front} />
    </svg>
  );
}
