import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ContentEditor } from "@/components/admin/content/content-editor";
import { textLinkStyles } from "@/components/ui/button";
import { Notice } from "@/components/ui/feedback";
import { contentTitles, isPageKey, parseContentKey } from "@/lib/content";
import { liveNavigation } from "@/lib/site";
import { requireAdminPage } from "@/server/admin/access";
import { getContentEditor } from "@/server/admin/content";

export const metadata: Metadata = { title: "Edit content" };
export const instant = false;

const hints: Partial<Record<string, string>> = {
  home: "The introduction at the top of the home page.",
  gems: "The heading above the catalogue.",
  contact: "The introduction above the contact form.",
  brand: "Shown in the footer of every page. Leave a field empty to show nothing.",
  navigation:
    "The order and wording of the links. A link appears only once its page works, so you can add it early.",
  banners: "Shown on the home page in this order.",
  featured:
    "Shown on the home page in this order while they are available. Until you publish a list, stones ticked as featured are shown.",
  testimonials:
    "Add only real feedback that you have checked yourself. Visitors cannot send any. The notes about proof and permission stay private.",
};

export default async function ContentItemPage({ params }: PageProps<"/admin/content/[key]">) {
  await requireAdminPage();
  const key = parseContentKey((await params).key);
  if (!key) notFound();
  const editor = await getContentEditor(key);
  const waiting = isPageKey(key) && !liveNavigation.pages.includes(key);
  return (
    <>
      <Link href="/admin/content" className={textLinkStyles}>
        All content
      </Link>
      <h1 className="mt-4 text-4xl font-medium sm:text-5xl">{contentTitles[key]}</h1>
      {hints[key] && <p className="mt-3 max-w-prose text-slate">{hints[key]}</p>}
      {waiting && (
        <div className="mt-4">
          <Notice title="Visitors cannot open this page yet">
            Its public address is still to be built. You can write, preview and publish the text
            now. It appears once the page exists.
          </Notice>
        </div>
      )}
      <ContentEditor key={key} contentKey={key} loaded={editor} />
    </>
  );
}
