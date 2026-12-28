import { ReportForm } from "@/components/report-form";
import { PageHeader } from "@/components/ui";
import { requirePageUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/db";

export const metadata = { title: "Report waste" };

export default async function NewReportPage() {
  await requirePageUser("CITIZEN");
  const categories = await prisma.wasteCategory.findMany({ where: { isActive: true }, orderBy: { id: "asc" }, select: { id: true, name: true, description: true } });
  const maxUploadMb = Math.max(1, Number(process.env.MAX_UPLOAD_MB ?? 8));
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Report waste" subtitle="Add a photo, confirm the location, and tell us what you see." />
      <ReportForm categories={categories} maxUploadMb={maxUploadMb} />
    </div>
  );
}
