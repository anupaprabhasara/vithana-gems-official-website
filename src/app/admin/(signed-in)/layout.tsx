import { AdminShell } from "@/components/admin/admin-shell";
import { requireAdminPage } from "@/server/admin/access";

export const instant = false;

export default async function SignedInLayout({
  children,
}: LayoutProps<"/admin">) {
  await requireAdminPage();
  return <AdminShell>{children}</AdminShell>;
}
