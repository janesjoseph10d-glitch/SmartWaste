import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { CountUp } from "./count-up";
import { LinkSpinner } from "./button";

/** Glass tile with one number, for hero panels. With `href` it opens the list it counts. */
export function StatCard({ label, value, icon: Icon, href, highlight = false }: { label: string; value: number; icon: LucideIcon; href?: string; highlight?: boolean }) {
  const cls = "glass flex h-full min-h-[104px] flex-col gap-3 p-(--row) sm:p-4";
  const body = (
    <>
      <span aria-hidden className={`flex h-8 w-8 items-center justify-center rounded-full ${highlight ? "bg-lime text-night" : "bg-white/16 text-white"}`}>
        <LinkSpinner size={16} />
        <Icon size={16} strokeWidth={2} />
      </span>
      <span>
        <CountUp value={value} className="block font-display text-[31px] font-bold leading-none text-foreground sm:text-[32px]" />
        <span className="mt-1.5 block text-note font-medium leading-[1.25] text-foreground">{label}</span>
      </span>
    </>
  );
  return href ? (
    <Link href={href} className={`${cls} transition-[background-color,scale] duration-200 hover:bg-white/20 active:scale-[0.97]`}>{body}</Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}
