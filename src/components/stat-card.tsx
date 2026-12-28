import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { CountUp } from "./count-up";
import { LinkSpinner } from "./button";

/** One number: a tile on a hero panel, or with `card` a card of its own. With `href` it opens the list it counts. */
export function StatCard({ label, value, icon: Icon, href, highlight = false, card = false }: { label: string; value: number; icon: LucideIcon; href?: string; highlight?: boolean; card?: boolean }) {
  const cls = `${card ? "card" : "glass"} flex h-full min-h-[104px] flex-col gap-3 p-(--row) sm:p-4`;
  const body = (
    <>
      <span aria-hidden className={`flex h-6 items-center ${highlight ? "text-[#c5ee7d]" : "text-secondary"}`}>
        <LinkSpinner size={20} />
        <Icon size={20} strokeWidth={1.75} />
      </span>
      <span>
        <CountUp value={value} className="block font-display text-[28px] font-bold leading-none text-foreground sm:text-[32px]" />
        <span className="mt-1.5 block text-xs font-medium leading-[15px] text-foreground">{label}</span>
      </span>
    </>
  );
  return href ? (
    <Link href={href} className={`${cls} transition-[background-color,scale] duration-200 hover:bg-white/14 active:scale-[0.97]`}>{body}</Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}
