import { notFound } from "next/navigation";
import { SingleLocationMap } from "@/components/map";
import { Facts, ReportPhotos, Section, Timeline } from "@/components/report-detail";
import { Alert, fmtDate, PageHeader, RefNo, StatusChip } from "@/components/ui";
import { requirePageUser } from "@/lib/auth/current-user";
import { SEVERITY_LABELS, type SeverityBand } from "@/lib/constants";
import { AppError } from "@/lib/errors";
import { getReportForUser } from "@/lib/services/report-service";
import { toRowId } from "@/lib/validation";

export const metadata = { title: "Report" };

export default async function CitizenReportPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePageUser("CITIZEN");
  const id = toRowId((await params).id);
  if (id === null) notFound();
  let r;
  try {
    r = await getReportForUser(user, id);
  } catch (e) {
    if (e instanceof AppError && (e.status === 404 || e.status === 403)) notFound();
    throw e;
  }

  const closedNote =
    r.status === "REJECTED" ? "This report was closed without action." : r.status === "DUPLICATE" ? "This spot was already reported by someone else and is being handled there." : null;

  return (
    <>
      <PageHeader back={{ href: "/citizen/reports", label: "My reports" }} title={<RefNo value={r.referenceNo} large />} subtitle={`Submitted ${fmtDate(r.createdAt)}`} actions={<StatusChip status={r.status} />} />
      {closedNote && (
        <div className="mb-(--gap)">
          <Alert kind="warning">
            {closedNote}
            {r.reviewNote && <> Reason: {r.reviewNote}</>}
          </Alert>
        </div>
      )}
      {r.status === "COMPLETED" && <div className="mb-(--gap)"><Alert kind="success">Cleanup completed. The after-cleanup photo is shown below. Thank you for reporting.</Alert></div>}

      <div className="grid gap-(--gap) lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-(--gap)">
          <Section title="Photos"><ReportPhotos images={r.images} /></Section>
          <Section title="Location">
            <SingleLocationMap lat={r.latitude} lng={r.longitude} />
            <p className="hint font-mono">{r.latitude.toFixed(6)}, {r.longitude.toFixed(6)} · {r.locationSource === "GPS" ? "GPS" : "Map pin"}</p>
          </Section>
        </div>
        <div className="space-y-(--gap)">
          <Section title="Details">
            <Facts
              rows={[
                ["Category", r.category?.name ?? "Not sure"],
                ["Size (your estimate)", r.severityReported ? SEVERITY_LABELS[r.severityReported as SeverityBand] : null],
                ["Ward", r.ward?.name],
                ["Landmark", r.addressText],
                ["Description", r.description],
              ]}
            />
          </Section>
          <Section title="Progress"><Timeline items={r.timeline} /></Section>
        </div>
      </div>
    </>
  );
}
