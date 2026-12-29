import { describe, expect, it } from "vitest";
import { groupByReport, withoutReference, type Notice } from "@/lib/client/notification-groups";

const notice = (id: number, report: number | null, read = false): Notice => ({
  id, message: `m${id}`, readAt: read ? "2026-12-29T00:00:00Z" : null, createdAt: "2026-12-29T00:00:00Z", href: report ? `/r/${report}` : null,
  report: report ? { id: report, referenceNo: `SWW-${report}` } : null,
});

describe("notification groups", () => {
  it("puts everything about one report together, newest first", () => {
    const groups = groupByReport([notice(9, 1), notice(8, 2, true), notice(7, 1, true), notice(6, null), notice(5, 1), notice(4, null)]);
    expect(groups.map((g) => g.notices.map((n) => n.id))).toEqual([[9, 7, 5], [8], [6], [4]]);
    expect(groups.map((g) => g.unread)).toEqual([[9, 5], [], [6], [4]]);
    expect(groups[0]).toMatchObject({ referenceNo: "SWW-1", href: "/r/1" });
    expect(groupByReport([])).toEqual([]);
  });

  it("leaves out the reference number the heading already gives", () => {
    const ref = "SWW-261228-5XP44Y";
    expect(withoutReference(`Cleanup has started for your report ${ref}.`, ref)).toBe("Cleanup has started for your report.");
    expect(withoutReference(`Cleanup for your report ${ref} has been completed.`, ref)).toBe("Cleanup for your report has been completed.");
    expect(withoutReference("A task has been reassigned away from you.", ref)).toBe("A task has been reassigned away from you.");
    expect(withoutReference("Password changed.", null)).toBe("Password changed.");
  });
});
