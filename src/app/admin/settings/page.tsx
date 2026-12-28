import { SettingsForm } from "@/components/admin/manage-forms";
import { Facts, Section } from "@/components/report-detail";
import { PageHeader } from "@/components/ui";
import { aiMode, getClassifier } from "@/lib/ai/classifier";
import { requirePageUser } from "@/lib/auth/current-user";
import { getSettings } from "@/lib/settings";

export const metadata = { title: "Configuration" };

export default async function SettingsPage() {
  await requirePageUser("ADMIN");
  const settings = await getSettings();
  const c = getClassifier();
  const mode = aiMode();
  return (
    <>
      <PageHeader title="Configuration" />
      <div className="grid gap-(--gap) xl:grid-cols-[1fr_360px] xl:items-start">
        <section className="card pad"><SettingsForm settings={settings} /></section>
        <Section title="AI service">
          <Facts rows={[
            ["Mode", mode === "baseline" ? "Built-in demo classifier" : mode === "remote" ? "Remote model service" : "Disabled"],
            ["Model", c ? `${c.name} ${c.version}` : null],
            ["Validated", c ? (c.isValidated ? "Yes" : "No — demonstration only") : null],
          ]} />
          <p className="hint mt-3">The mode is set with <code>AI_MODE</code> in the server environment (options are described in .env.example).</p>
        </Section>
      </div>
    </>
  );
}
