import type { Metadata } from "next";
import { connection } from "next/server";
import { AuthProvider } from "@/components/admin/auth";
import { configuredAdminId } from "@/server/env";

export const metadata: Metadata = {
  title: { default: "Administration", template: "%s | Vithana Gems admin" },
  robots: { index: false, follow: false },
};

// Admin pages wait for the access check, so nothing is prerendered or shared.
export const instant = false;

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  await connection();
  return configuredAdminId() ? (
    <AuthProvider>{children}</AuthProvider>
  ) : (
    children
  );
}
