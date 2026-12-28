import { AppShell } from "@/components/app-shell";
import { requirePageUser } from "@/lib/auth/current-user";

export default async function CitizenLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePageUser("CITIZEN");
  return <AppShell user={user}>{children}</AppShell>;
}
