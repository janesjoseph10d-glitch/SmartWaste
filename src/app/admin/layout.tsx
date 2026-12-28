import { AppShell } from "@/components/app-shell";
import { requirePageUser } from "@/lib/auth/current-user";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePageUser("ADMIN");
  return <AppShell user={user}>{children}</AppShell>;
}
