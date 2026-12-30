import Link from "next/link";
import { Camera, ClipboardCheck, Landmark, MapPin, Smartphone, Truck } from "lucide-react";
import { Logo } from "@/components/app-shell";
import { TopBar } from "@/components/top-bar";
import { getCurrentUser, homeFor } from "@/lib/auth/current-user";
import { Canvas } from "@/components/canopy";
import { LinkSpinner } from "@/components/button";
import { StatusChip } from "@/components/ui";
import { Bebas_Neue } from "next/font/google";

// Only here, so that no other page has to load it.
const bebas = Bebas_Neue({ weight: "400", subsets: ["latin"] });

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
    <div className="on-dark flex min-h-screen flex-col">
      <Canvas opening />
      <TopBar>
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <Logo onBrand />
          <nav aria-label="Account" className="flex items-center gap-1 sm:gap-2">
            {user ? (
              <Link href={homeFor(user.role)} className="btn-secondary"><LinkSpinner />Open dashboard</Link>
            ) : (
              <>
                <Link href="/login" className="btn px-2 text-white hover:bg-white/15 max-sm:text-sm sm:px-5"><LinkSpinner />Log in</Link>
                <Link href="/register" className="btn-secondary px-3 max-sm:text-sm sm:px-5"><LinkSpinner />Sign in</Link>
              </>
            )}
          </nav>
        </div>
      </TopBar>

      <main id="main" className="flex-1">
        <section>
          <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 py-14 sm:px-6 md:py-20 lg:min-h-[min(calc(100svh-4rem),760px)] lg:grid-cols-[1.05fr_1fr] lg:gap-16 lg:py-16">
            <div className="stagger">
              <h1 className={`${bebas.className} text-[clamp(42px,12.3vw,52px)] leading-none text-balance text-foreground sm:text-[60px] lg:text-[76px]`}>
                Report waste on Kochi’s streets with a photo and a pin
              </h1>
              <p className="mt-5 max-w-xl text-base leading-[1.65] text-secondary sm:text-lg">
                Each report is reviewed by corporation staff, assigned to a sanitation worker and closed only with an after-cleanup photo.
                You can follow every step.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href={user ? homeFor(user.role) : "/register"} className="btn-primary min-h-12 px-5 text-base sm:px-6"><LinkSpinner />
                  {user ? "Open dashboard" : "Report waste"}
                </Link>
                <a href="#how" className="btn-secondary min-h-12 px-5 text-base sm:px-6">How it works</a>
              </div>
            </div>
            <ReportTicket />
          </div>
        </section>

        <section id="how" className="mx-auto max-w-6xl scroll-mt-4 px-4 py-16 sm:px-6 md:py-24">
          <h2 className="reveal text-[26px] font-semibold tracking-[-0.01em] sm:text-[28px]">How it works</h2>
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
                  <h3 className="card-title mt-4">
                    <span className="sr-only">Step {i + 1}: </span>
                    {s.t}
                  </h3>
                  <p className="mt-1.5 max-w-xs text-base leading-[1.5] text-secondary">{s.d}</p>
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
                  <h3 className="card-title mt-3">For {r.t.charAt(0).toLowerCase() + r.t.slice(1)}</h3>
                  <p className="mt-1.5 text-base leading-[1.5] text-secondary">{r.d}</p>
                </div>
              );
            })}
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
          <p className="max-w-3xl text-sm leading-[1.6] text-secondary">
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
      <div className="card enter p-3 [animation-delay:80ms] sm:p-4">
        <div className="ticket-map aspect-[2/1]">
          <WardMap />
          <span className="ticket-chip absolute left-2.5 top-2.5 px-2 py-1 text-xs">Example report · Vyttila</span>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 pt-4">
          <p className="flex items-center gap-1.5 font-mono text-xs font-medium">
            <MapPin aria-hidden size={14} strokeWidth={1.75} />
            SWW-261216-K4P2QX
          </p>
          <StatusChip status="IN_PROGRESS" />
        </div>
        <p className="card-title mt-3">Plastic · Medium (a handcart load)</p>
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

/** A quiet street-map fragment on clear glass, with the reported pin. The map is a picture (scripts/draw-art.mjs): drawn here, it slowed the first view. */
function WardMap() {
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/art/ward-map.webp" alt="" fetchPriority="high" className="absolute inset-0 h-full w-full object-cover" />
      <svg viewBox="0 0 520 240" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" aria-hidden>
        <defs>
          <linearGradient id="ticket-pin" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#ff8674" />
            <stop offset="0.45" stopColor="#ee4a41" />
            <stop offset="1" stopColor="#c22a2c" />
          </linearGradient>
        </defs>
        <circle className="pin-ripple" cx="302" cy="106" r="35" fill="none" stroke="#e8564d" strokeWidth="2" opacity="0" />
        <g transform="translate(302 106) scale(1.15)">
          <g className="pin-fall ticket-pin">
            <path d="M0 0 C -10 -12, -13 -18, -13 -24 A 13 13 0 1 1 13 -24 C 13 -18, 10 -12, 0 0Z" fill="url(#ticket-pin)" />
            <path d="M-10.5 -25 A 10.5 10.5 0 0 1 0 -34.8" fill="none" stroke="#fff" strokeOpacity="0.55" strokeWidth="1.5" strokeLinecap="round" />
            <circle cx="0" cy="-24" r="5.2" fill="#f6f4f2" />
          </g>
        </g>
      </svg>
    </>
  );
}
