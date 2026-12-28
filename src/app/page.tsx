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
      <Aurora />
      <div className="ticket enter p-3 [animation-delay:80ms] sm:p-4">
        <div className="ticket-map aspect-[2/1]">
          <WardMap />
          <span className="ticket-chip absolute left-2.5 top-2.5 px-2 py-1 text-xs">Example report · Vyttila</span>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 pt-4">
          <p className="flex items-center gap-1.5 font-mono text-xs font-medium">
            <MapPin aria-hidden size={14} strokeWidth={1.75} />
            SWW-261216-K4P2QX
          </p>
          <p className="ticket-badge flex h-6 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium">
            <span aria-hidden className="h-2 w-2 rounded-full bg-amber" />
            In Progress
          </p>
        </div>
        <p className="mt-3 text-[15px] font-semibold">Plastic · Medium (a handcart load)</p>
        <p className="text-sm text-muted">Near Vyttila bus stop, opposite the pharmacy</p>
        <ol className="mt-5 space-y-3 border-t border-border pb-1 pt-5">
          {timeline.map((x, i) => (
            <li key={x.s} className="flex items-center gap-3 text-sm">
              <span aria-hidden style={{ "--delay": `${900 + i * 220}ms` } as React.CSSProperties} className={`step-dot ticket-dot ${x.done ? "ticket-dot-done" : ""}`} />
              <span>{x.s}</span>
              <span className="ml-auto font-mono text-xs text-muted tabular-nums">{x.t}</span>
            </li>
          ))}
        </ol>
      </div>
    </figure>
  );
}

/** Ribbons of teal, blue and gold light behind the ticket, for its glass to pick up. */
function Aurora() {
  return (
    <div aria-hidden className="ticket-aurora">
      <svg viewBox="0 0 1000 1000" preserveAspectRatio="none" className="h-full w-full">
        <rect width="1000" height="1000" fill="#0d3f47" />
        <ellipse cx="60" cy="800" rx="330" ry="260" fill="#0a3558" />
        <ellipse cx="330" cy="690" rx="250" ry="130" fill="#1583a0" />
        <path d="M560 0 C 640 160, 420 300, 60 420 L 0 480 L 0 330 C 220 260, 470 180, 480 0Z" fill="#0f7d6c" />
        <path d="M600 0 L 1000 0 L 1000 240 C 860 330, 700 300, 600 0Z" fill="#17a385" />
        <path d="M1000 190 C 880 280, 780 400, 560 475 C 660 535, 820 525, 1000 490Z" fill="#d99a55" />
        <path d="M930 350 C 830 410, 760 450, 640 480 C 730 505, 830 490, 930 440Z" fill="#f3cf8d" />
        <ellipse cx="470" cy="385" rx="120" ry="45" fill="#3cc7b4" />
        <path d="M250 440 C 420 480, 400 860, 610 860 C 770 860, 760 660, 900 600" fill="none" stroke="#2fc0a8" strokeWidth="70" strokeOpacity="0.8" />
        <ellipse cx="610" cy="720" rx="110" ry="80" fill="#0e4340" />
        <path d="M1000 640 C 880 660, 820 780, 780 1000 L 1000 1000Z" fill="#0c4a40" />
      </svg>
    </div>
  );
}

/** A quiet street-map fragment on clear glass: backwater, roads, a ward boundary and the reported pin. */
function WardMap() {
  return (
    <svg viewBox="0 0 520 240" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" aria-hidden>
      <defs>
        <linearGradient id="ticket-pin" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ff8674" />
          <stop offset="0.45" stopColor="#ee4a41" />
          <stop offset="1" stopColor="#c22a2c" />
        </linearGradient>
        <radialGradient id="ticket-heat">
          <stop offset="0" stopColor="#f0453f" stopOpacity="0.75" />
          <stop offset="0.55" stopColor="#f0453f" stopOpacity="0.2" />
          <stop offset="1" stopColor="#f0453f" stopOpacity="0.06" />
        </radialGradient>
      </defs>
      <path d="M0 196 C 90 170, 150 214, 240 190 S 400 150, 520 178 L520 240 L0 240Z" fill="#4fbfc9" fillOpacity="0.55" />
      <path d="M120 22 L 430 14 L 470 150 L 250 176 L 96 150 Z" fill="#fff" fillOpacity="0.3" />
      <g stroke="#5fb596" strokeOpacity="0.6" fill="#86d3b4" fillOpacity="0.5">
        <rect x="170" y="140" width="46" height="30" rx="4" />
        <rect x="330" y="20" width="50" height="40" rx="4" />
        <rect x="16" y="62" width="40" height="34" rx="4" />
        <rect x="340" y="128" width="36" height="28" rx="4" />
      </g>
      <g stroke="#f4fbfa" strokeOpacity="0.85" strokeLinecap="round" fill="none">
        <path d="M-10 120 C 120 110, 260 132, 530 96" strokeWidth="11" />
        <path d="M300 -10 C 290 70, 318 140, 296 250" strokeWidth="9" />
        <path d="M60 -10 L 150 250" strokeWidth="6" />
        <path d="M400 -10 C 420 60, 380 120, 470 190" strokeWidth="6" />
        <path d="M-10 40 C 100 56, 200 30, 300 48" strokeWidth="5" />
      </g>
      <path d="M120 22 L 430 14 L 470 150 L 250 176 L 96 150 Z" fill="none" stroke="#3d8f80" strokeOpacity="0.75" strokeWidth="1.5" strokeDasharray="6 4" />
      <circle cx="302" cy="106" r="35" fill="url(#ticket-heat)" stroke="#d8655c" strokeOpacity="0.45" strokeWidth="1.25" />
      <circle className="pin-ripple" cx="302" cy="106" r="35" fill="none" stroke="#e8564d" strokeWidth="2" opacity="0" />
      <g transform="translate(302 106) scale(1.15)">
        <g className="pin-fall ticket-pin">
          <path d="M0 0 C -10 -12, -13 -18, -13 -24 A 13 13 0 1 1 13 -24 C 13 -18, 10 -12, 0 0Z" fill="url(#ticket-pin)" />
          <path d="M-10.5 -25 A 10.5 10.5 0 0 1 0 -34.8" fill="none" stroke="#fff" strokeOpacity="0.55" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="0" cy="-24" r="5.2" fill="#f6f4f2" />
        </g>
      </g>
    </svg>
  );
}
