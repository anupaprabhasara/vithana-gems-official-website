import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ContentEditor } from "@/components/admin/content/content-editor";
import { WhenReady } from "@/components/admin/when-ready";
import { actionLinkStyles } from "@/components/ui/button";
import { Notice } from "@/components/ui/feedback";
import { contentTitles, isSuggestion, parseContentKey } from "@/lib/content";
import { ownerPages } from "@/lib/site";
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
    "The order and wording of the links. A link appears only while its page is published, so you can add it early.",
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
  const { state, values } = editor.saved;
  const closed =
    ownerPages.some((page) => page === key) && ["unpublished", "withdrawn"].includes(state);
  return (
    <>
      <Link href="/admin/content" className={actionLinkStyles}>
        All content
      </Link>
      <h1 className="mt-4 text-4xl font-medium sm:text-5xl">{contentTitles[key]}</h1>
      {hints[key] && <p className="mt-3 max-w-prose text-slate">{hints[key]}</p>}
      {closed && (
        <div className="mt-4">
          <Notice title="Visitors cannot open this page">
            Its address answers “Page not found”, and no link leads there, until you publish it.
          </Notice>
        </div>
      )}
      {isSuggestion(key, values) && (
        <div className="mt-4">
          <Notice title="This text is only a suggestion">
            Nobody has approved it. Check every sentence, change what does not fit your business,
            and add what is missing before you publish.
          </Notice>
        </div>
      )}
      <WhenReady>
        <ContentEditor key={key} contentKey={key} loaded={editor} />
      </WhenReady>
    </>
  );
}
