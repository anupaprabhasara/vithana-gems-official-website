import type { Metadata } from "next";
import { Suspense } from "react";
import { SiteShell } from "@/components/site/site-shell";
import { plannedNavigation } from "@/lib/site";
import { Preview } from "./preview";

export const metadata: Metadata = {
  title: "Component preview",
  robots: { index: false },
};

export default function ComponentPreviewPage() {
  return (
    <SiteShell navigation={plannedNavigation}>
      <Suspense>
        <Preview />
      </Suspense>
    </SiteShell>
  );
}
