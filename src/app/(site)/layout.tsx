import { PageSpeed } from "@/components/measure";
import { SiteShell } from "@/components/site/site-shell";

export default function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <PageSpeed />
      <SiteShell>{children}</SiteShell>
    </>
  );
}
