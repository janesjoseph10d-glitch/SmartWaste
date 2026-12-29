"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Avatar } from "./avatar";
import { LinkSpinner, Spinner } from "./button";
import { Tick } from "./tick";

export type SignedIn = { name: string; role: "CITIZEN" | "WORKER" | "ADMIN"; avatarUrl: string | null; unread: number; to: string; isNew?: boolean };

const WelcomeContext = createContext<(who: SignedIn) => void>(() => {});
/** Turns the card the form is in over to its back, which greets the person and opens their pages. */
export const useWelcome = () => useContext(WelcomeContext);

/** Milliseconds: the green tick is seen, the card turns to its edge, the greeting is read. */
const TICK = 620;
const TURN = 260;
const READ = 1500;

/** Card of the sign-in pages: logo, heading and a form. */
export function AuthCard({ title, subtitle, children }: { title: string; subtitle?: ReactNode; children: ReactNode }) {
  const card = useRef<HTMLDivElement>(null);
  const [who, setWho] = useState<SignedIn | null>(null);
  const [side, setSide] = useState<"front" | "edge" | "back">("front");
  const [height, setHeight] = useState<number>();
  const router = useRouter();

  const welcome = useCallback((person: SignedIn) => {
    // Their pages load behind the greeting, so that it does not make anyone wait.
    router.prefetch(person.to, { kind: "full" });
    setWho(person);
  }, [router]);

  useEffect(() => {
    if (!who) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const edge = setTimeout(() => {
      setHeight(card.current?.offsetHeight);
      setSide("edge");
    }, TICK);
    const back = setTimeout(() => setSide("back"), TICK + (calm ? 0 : TURN));
    return () => {
      clearTimeout(edge);
      clearTimeout(back);
    };
  }, [who]);

  return (
    <div className="flip-stage">
      <div className={`flip flip-${side}`}>
        <div ref={card} className="card relative px-5 py-6 sm:px-8 sm:py-8" style={height ? { minHeight: height } : undefined}>
          {side === "back" && who ? (
            <Welcome who={who} />
          ) : (
            <WelcomeContext value={welcome}>
              <Link href="/" className="auth-logo" aria-label="Smart Waste Watch, start page">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/logo-160.webp" srcSet="/logo-96.webp 96w, /logo-160.webp 160w" sizes="52px" alt="" width={52} height={52} />
              </Link>
              <h1 className="mt-5 font-display text-[28px] leading-tight font-bold tracking-[-0.02em] text-foreground">{title}</h1>
              {subtitle && <p className="mt-1.5 text-sm text-muted">{subtitle}</p>}
              <div className="mt-6">{children}</div>
            </WelcomeContext>
          )}
        </div>
      </div>
    </div>
  );
}

/** "———  or  ———" and the way to the other page. */
export function AuthSwitch({ question, href, children }: { question: string; href: string; children: ReactNode }) {
  return (
    <div className="mt-6">
      <p className="auth-divider">{question}</p>
      <Link href={href} className="btn-secondary mt-4 w-full"><LinkSpinner />{children}</Link>
    </div>
  );
}

const SHORTCUTS: Record<SignedIn["role"], { href: string; label: string }[]> = {
  CITIZEN: [{ href: "/citizen/reports/new", label: "Report waste" }, { href: "/citizen/reports", label: "My reports" }],
  WORKER: [{ href: "/worker", label: "My tasks" }, { href: "/profile", label: "Profile" }],
  ADMIN: [{ href: "/admin", label: "Overview" }, { href: "/admin/reports", label: "Reports" }],
};

function Welcome({ who }: { who: SignedIn }) {
  const router = useRouter();
  const heading = useRef<HTMLHeadingElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [leaving, setLeaving] = useState(false);

  const wait = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setLeaving(true);
      router.push(who.to);
      router.refresh();
    }, READ);
  }, [router, who.to]);
  const stay = () => clearTimeout(timer.current);

  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    wait();
    return () => clearTimeout(timer.current);
  }, [wait]);

  const news = who.unread > 0 ? `${who.unread} new notification${who.unread === 1 ? "" : "s"}.` : "No new notifications.";
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
      <Confetti />
      <span className="relative">
        <Avatar name={who.name} url={who.avatarUrl} className={`h-24 w-24 ${who.avatarUrl ? "" : "overflow-visible"} border-[3px] border-white/85 text-3xl shadow-[0_14px_34px_rgba(2,12,5,0.45)]`} />
        <span aria-hidden className="welcome-badge"><Tick /></span>
      </span>
      <h1 ref={heading} tabIndex={-1} className="mt-5 max-w-full font-display text-[28px] leading-tight font-bold tracking-[-0.02em] break-words text-foreground outline-none">
        Hi {who.name.split(/\s+/)[0]}
      </h1>
      <p className="mt-1.5 text-sm text-muted">{who.isNew ? "Your account is ready." : `You're in. ${news}`}</p>
      {/* Someone about to press one of these is not sent elsewhere under their finger. */}
      <div className="mt-6 flex flex-wrap justify-center gap-2" onPointerEnter={stay} onPointerLeave={() => !leaving && wait()} onFocus={stay}>
        {SHORTCUTS[who.role].map((s) => (
          <Link key={s.href} href={s.href} className="btn-secondary px-4"><LinkSpinner size={14} />{s.label}</Link>
        ))}
      </div>
      <p className="mt-5 flex h-5 items-center gap-2 text-xs text-muted">{leaving && <><Spinner size={14} />Opening your pages…</>}</p>
    </div>
  );
}

// Fixed places spread by the golden angle: it looks random, and every render is the same.
const PIECES = Array.from({ length: 30 }, (_, i) => {
  const angle = i * 2.39996, reach = 0.5 + ((i * 37) % 50) / 100;
  return { "--x": `${Math.round(Math.cos(angle) * reach * 230)}px`, "--y": `${Math.round(Math.sin(angle) * reach * 230 + 30)}px`, "--turn": `${(i % 2 ? 1 : -1) * (160 + ((i * 53) % 260))}deg` } as CSSProperties;
});
function Confetti() {
  return (
    <div aria-hidden className="confetti">
      {PIECES.map((style, i) => <span key={i} className={`confetti-${i % 5}`} style={style} />)}
    </div>
  );
}
