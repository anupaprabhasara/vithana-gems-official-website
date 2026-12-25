import type { Metadata } from "next";
import { SettingsEditor } from "@/components/admin/settings-form";
import { WhenReady } from "@/components/admin/when-ready";
import { requireAdminPage } from "@/server/admin/access";
import { getSettingsEditor } from "@/server/admin/settings";

export const metadata: Metadata = { title: "Settings" };
export const instant = false;

export default async function SettingsPage() {
  await requireAdminPage();
  const saved = await getSettingsEditor();
  return (
    <>
      <h1 className="text-4xl font-medium sm:text-5xl">Settings</h1>
      <p className="mt-3 max-w-prose text-slate">
        Each choice takes effect as soon as it is saved. Tick a choice once the owner has decided
        on it. The tick is a reminder for you and changes nothing on the site.
      </p>
      <WhenReady>
        <SettingsEditor saved={saved} />
      </WhenReady>
    </>
  );
}
