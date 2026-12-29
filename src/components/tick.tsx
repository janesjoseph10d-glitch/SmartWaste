/** Tick that draws itself. */
export function Tick() {
  return (
    <svg viewBox="0 0 24 24" width="60%" height="60%" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
      <path className="tick-mark" pathLength={1} d="m5.5 12.5 4.2 4.2 8.8-9.2" />
    </svg>
  );
}
