import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { GemDetail } from "@/components/gem/gem-detail";
import { actionLinkStyles } from "@/components/ui/button";
import { Notice } from "@/components/ui/feedback";
import { formatMoney } from "@/lib/money";
import { requireAdminPage } from "@/server/admin/access";
import { getGemEditor, previewGem } from "@/server/admin/gem-views";

export const metadata: Metadata = { title: "Preview" };
export const instant = false;

export default async function PreviewPage({ params }: PageProps<"/admin/gems/[id]/preview">) {
  await requireAdminPage();
  const { id } = await params;
  const [gem, editor] = await Promise.all([previewGem(id), getGemEditor(id)]);
  if (!gem || !editor) notFound();
  return (
    <>
      <Link href={`/admin/gems/${id}`} className={actionLinkStyles}>
        Back to editing
      </Link>
      <div className="mt-4">
        <Notice
          title={
            editor.saved.publication === "published"
              ? "This is what visitors receive now"
              : "Only you can see this preview"
          }
        >
          It shows the saved information. Photographs that are not approved, and claims without
          recorded evidence, are left out for visitors and therefore here.
        </Notice>
      </div>
      <div className="mt-8">
        <GemDetail
          gem={gem}
          price={
            gem.prices ? (
              <span className="flex flex-wrap gap-x-8 font-semibold tabular-nums">
                <span>{formatMoney(gem.prices.USD, "USD")}</span>
                <span>{formatMoney(gem.prices.LKR, "LKR")}</span>
              </span>
            ) : (
              <span className="text-slate">Price not shown</span>
            )
          }
        />
      </div>
    </>
  );
}
