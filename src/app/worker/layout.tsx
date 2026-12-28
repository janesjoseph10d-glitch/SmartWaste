import { AppShell } from "@/components/app-shell";
import { requirePageUser } from "@/lib/auth/current-user";

export default async function WorkerLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePageUser("WORKER");
  return <AppShell user={user}>{children}</AppShell>;
}
