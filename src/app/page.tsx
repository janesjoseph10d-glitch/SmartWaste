import Link from "next/link";
import { Camera, ClipboardCheck, Landmark, MapPin, Smartphone, Truck } from "lucide-react";
import { Logo } from "@/components/app-shell";
import { getCurrentUser, homeFor } from "@/lib/auth/current-user";
import { Sprig } from "@/components/leaf-art";
import { LinkSpinner } from "@/components/button";

export default async function LandingPage() {
  const user = await getCurrentUser();
  const steps = [
    { t: "Photograph it", d: "Take or upload a clear photo of waste on a road or public space.", icon: Camera },
    { t: "Pin the location", d: "Share your GPS location, or drop a pin on the map if GPS is unavailable.", icon: MapPin },
    { t: "Track the cleanup", d: "Staff review and assign your report. You are notified as it moves to completion.", icon: ClipboardCheck },
  ];
  const roles = [
    { t: "Citizens", d: "Submit evidence-backed reports and follow each step until cleanup is complete.", icon: Smartphone },
    { t: "Sanitation workers", d: "A phone-friendly task list with location, priority, due date and a one-step completion upload.", icon: Truck },
    { t: "The corporation", d: "Review queue, assignment, ward-wise analytics and a map of report concentrations.", icon: Landmark },
  ];
  return (
    <div className="flex min-h-screen flex-col">
      <header className="brand-band sticky top-0 z-30">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <Logo onBrand tight />
          <nav aria-label="Account" className="flex items-center gap-1 sm:gap-2">
            {user ? (
              <Link href={homeFor(user.role)} className="btn-white"><LinkSpinner />Open dashboard</Link>
            ) : (
              <>
                <Link href="/login" className="btn px-3 text-white hover:bg-white/15 sm:px-5"><LinkSpinner />Sign in</Link>
                <Link href="/register" className="btn px-3.5 bg-white text-forest hover:bg-white/90 sm:px-5"><LinkSpinner />Register</Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main id="main" className="flex-1">
        <section className="on-dark backdrop-brand relative overflow-hidden">
          <Sprig className="leaf-blur -left-28 -bottom-20 w-[420px] rotate-[35deg] opacity-25" />
          <Sprig className="leaf-blur -right-20 -top-16 w-[380px] rotate-[205deg] opacity-30" />
          <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 py-14 sm:px-6 md:py-20 lg:min-h-[min(calc(100svh-4rem),760px)] lg:grid-cols-[1.05fr_1fr] lg:gap-16 lg:py-16">
            <div className="stagger">
              <h1 className="text-[34px] font-bold leading-[1.12] text-foreground sm:text-5xl lg:text-[56px]">
                Report waste on Kochi’s streets with a photo and a pin
              </h1>
              <p className="mt-5 max-w-xl text-lg leading-8 text-secondary">
                Each report is reviewed by corporation staff, assigned to a sanitation worker and closed only with an after-cleanup photo.
                You can follow every step.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href={user ? homeFor(user.role) : "/register"} className="btn-primary min-h-12 px-6 text-[15px]"><LinkSpinner />
                  {user ? "Open dashboard" : "Report waste"}
                </Link>
                <a href="#how" className="btn-secondary min-h-12 px-6 text-[15px]">How it works</a>
              </div>
            </div>
            <ReportTicket />
          </div>
        </section>

        <section id="how" className="mx-auto max-w-6xl scroll-mt-4 px-4 py-16 sm:px-6 md:py-24">
          <h2 className="reveal text-2xl font-semibold tracking-[-0.01em] sm:text-[28px]">How it works</h2>
          <ol className="mt-10 grid gap-10 md:grid-cols-3 md:gap-8">
            {steps.map((s, i) => {
              const Icon = s.icon;
              return (
                <li key={s.t} className="reveal relative">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-soft text-brand">
                      <Icon aria-hidden size={18} strokeWidth={1.75} />
                    </span>
                    {i < steps.length - 1 && <span aria-hidden className="line-draw hidden h-px flex-1 bg-border-strong md:block" />}
                  </div>
                  <h3 className="mt-4 font-semibold">
                    <span className="sr-only">Step {i + 1}: </span>
                    {s.t}
                  </h3>
                  <p className="mt-1.5 max-w-xs text-[15px] leading-6 text-secondary">{s.d}</p>
                </li>
              );
            })}
          </ol>
        </section>

        <section className="border-y border-border bg-surface">
          <div className="mx-auto grid max-w-6xl gap-x-8 gap-y-10 px-4 py-16 sm:px-6 md:grid-cols-3">
            {roles.map((r) => {
              const Icon = r.icon;
              return (
                <div key={r.t} className="reveal">
                  <Icon aria-hidden size={18} strokeWidth={1.75} className="text-brand" />
                  <h3 className="mt-3 font-semibold">For {r.t.charAt(0).toLowerCase() + r.t.slice(1)}</h3>
                  <p className="mt-1.5 text-[15px] leading-6 text-secondary">{r.d}</p>
                </div>
              );
            })}
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
          <p className="max-w-3xl text-sm leading-6 text-secondary">
            <span className="font-medium text-foreground">About AI suggestions.</span> Photos may be analysed to suggest a waste category.
            Suggestions are advisory, show a confidence level and are always reviewed by staff. Size is a visual estimate, not a measurement.
          </p>
        </section>
      </main>

      <footer className="border-t border-border bg-surface">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-6 text-sm text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>Smart Waste Watch · B.Voc Software Development project, St. Albert’s College (Autonomous), Ernakulam</p>
          <nav aria-label="Footer" className="flex gap-5">
            <Link href="/privacy" className="hover:text-foreground">Privacy notice</Link>
            <a href="mailto:support@smartwastewatch.example" className="hover:text-foreground">Support contact</a>
          </nav>
        </div>
      </footer>
    </div>
  );
}

/** Hero moment: what a report looks like once it is filed. Illustrative, not live data. */
function ReportTicket() {
  const timeline = [
    { s: "Submitted", t: "9:12 am", done: true },
    { s: "Approved", t: "9:40 am", done: true },
    { s: "Assigned to sanitation team", t: "10:05 am", done: true },
    { s: "Completed with after photo", t: "pending", done: false },
  ];
  return (
    <figure className="relative mx-auto w-full max-w-[520px]" aria-label="Example of a filed report">
      <div aria-hidden className="ticket-glow" />
      <div className="ticket on-light enter [animation-delay:80ms]">
        <div className="ticket-map h-52 sm:h-60">
          <WardMap />
          <span className="ticket-chip absolute left-3 top-3 px-2 py-1 text-xs">Example report · Vyttila</span>
        </div>
        <div className="ticket-body pad">
          <p className="flex items-center gap-1 font-mono text-xs font-medium">
            <MapPin aria-hidden size={13} strokeWidth={1.75} className="text-brand" />
            SWW-261216-K4P2QX
          </p>
          <p className="mt-4 text-[15px] font-medium">Plastic · Medium (a handcart load)</p>
          <p className="text-sm text-muted">Near Vyttila bus stop, opposite the pharmacy</p>
          <ol className="mt-5 space-y-3 border-t border-border-strong pt-5">
            {timeline.map((x, i) => (
              <li key={x.s} className="relative flex items-center gap-3 text-sm">
                {i < timeline.length - 1 && <span aria-hidden className={`ticket-line ${timeline[i + 1].done ? "ticket-line-done" : ""}`} />}
                <span aria-hidden style={{ "--delay": `${900 + i * 220}ms` } as React.CSSProperties} className={`step-dot ticket-dot ${x.done ? "ticket-dot-done" : ""}`} />
                <span className={x.done ? "text-foreground" : "text-muted"}>{x.s}</span>
                <span className="ml-auto font-mono text-xs text-muted tabular-nums">{x.t}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </figure>
  );
}

/**
 * A quiet street-map fragment: backwater, roads, a ward boundary and the reported pin. It has no
 * ground of its own, so the glass shows through. The drawing is taller than its box: below y=240 the
 * two main roads carry on, fading, under the frosted text panel. YMax keeps that seam on the box's edge.
 */
function WardMap() {
  return (
    <svg viewBox="0 0 520 240" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden>
      <defs>
        <clipPath id="ticket-map-clip"><rect x="-200" y="-100" width="920" height="340" /></clipPath>
        <linearGradient id="ticket-road-fade" gradientUnits="userSpaceOnUse" x1="0" y1="240" x2="0" y2="410">
          <stop offset="0" stopColor="#fff" stopOpacity="0.6" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="ticket-pin" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ff6a33" />
          <stop offset="1" stopColor="#e8430f" />
        </linearGradient>
      </defs>
      <g clipPath="url(#ticket-map-clip)">
        <path d="M190 -10 L 330 -10 L 150 250 L 60 250Z" fill="#fff" fillOpacity="0.07" />
        <path d="M120 22 L 430 14 L 470 150 L 250 176 L 96 150 Z" fill="#fff" fillOpacity="0.36" />
        <path d="M-60 206 L 0 196 C 90 170, 150 214, 240 190 S 400 150, 520 178 L 580 192 L 580 250 L -60 250Z" fill="#92dcd0" fillOpacity="0.94" />
        <g stroke="#6fbfa0" strokeOpacity="0.7" fill="#7fcfae" fillOpacity="0.5">
          <rect x="170" y="140" width="46" height="30" rx="4" />
          <rect x="330" y="20" width="50" height="40" rx="4" />
          <rect x="16" y="62" width="40" height="34" rx="4" />
          <rect x="340" y="128" width="36" height="28" rx="4" />
        </g>
        <g stroke="#eef7f5" strokeOpacity="0.82" strokeLinecap="round" fill="none">
          <path d="M-60 121 L -10 120 C 120 110, 260 132, 530 96 L 580 88" strokeWidth="11" />
          <path d="M300 -10 C 290 70, 318 140, 296 250" strokeWidth="9" />
          <path d="M60 -10 L 150 250" strokeWidth="6" />
          <path d="M400 -10 C 420 60, 380 120, 470 190" strokeWidth="6" />
          <path d="M-60 34 L -10 40 C 100 56, 200 30, 300 48" strokeWidth="5" />
        </g>
        <path d="M120 22 L 430 14 L 470 150 L 250 176 L 96 150 Z" fill="none" stroke="#1f7a68" strokeOpacity="0.75" strokeWidth="1.5" strokeDasharray="6 4" />
        <circle cx="302" cy="104" r="34" fill="#fff" fillOpacity="0.4" stroke="#fff" strokeOpacity="0.85" strokeWidth="1.25" />
        <circle className="pin-ripple" cx="302" cy="104" r="34" fill="none" stroke="#fff" strokeWidth="2" opacity="0" />
        <g transform="translate(302 104)">
          <g className="pin-fall ticket-pin">
            <path d="M0 0 C -10 -12, -12 -18, -12 -24 A 12 12 0 1 1 12 -24 C 12 -18, 10 -12, 0 0Z" fill="url(#ticket-pin)" stroke="#ffe9df" strokeWidth="2.25" />
            <circle cx="0" cy="-24" r="4" fill="#ffe9df" />
          </g>
        </g>
      </g>
      <g stroke="url(#ticket-road-fade)" fill="none">
        <path d="M146.5 240 C 165 300, 190 345, 236 378" strokeWidth="6" />
        <path d="M298 240 C 288 310, 262 360, 200 410" strokeWidth="9" />
      </g>
    </svg>
  );
}
