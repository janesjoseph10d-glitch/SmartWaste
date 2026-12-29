export type Notice = { id: number; message: string; readAt: string | null; createdAt: string; href: string | null; report: { id: number; referenceNo: string } | null };

/** Everything said about one report. `notices` is newest first and never empty. */
export type NoticeGroup = { key: string; referenceNo: string | null; href: string | null; unread: number[]; notices: Notice[] };

/** One group per report, in the order of its newest notification; what is about no report stays on its own. */
export function groupByReport(newestFirst: Notice[]): NoticeGroup[] {
  const groups = new Map<string, NoticeGroup>();
  for (const n of newestFirst) {
    const key = n.report ? `r${n.report.id}` : `n${n.id}`;
    let group = groups.get(key);
    if (!group) groups.set(key, (group = { key, referenceNo: n.report?.referenceNo ?? null, href: n.href, unread: [], notices: [] }));
    if (!n.readAt) group.unread.push(n.id);
    group.notices.push(n);
  }
  return [...groups.values()];
}

/** The message without the reference number, for use under a heading that already gives it. */
export function withoutReference(message: string, referenceNo: string | null) {
  return referenceNo ? message.replace(` ${referenceNo}`, "") : message;
}
