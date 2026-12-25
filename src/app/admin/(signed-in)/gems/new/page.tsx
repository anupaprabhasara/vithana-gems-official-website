import type { Metadata } from "next";
import Link from "next/link";
import { GemEditor } from "@/components/admin/gems/gem-editor";
import { WhenReady } from "@/components/admin/when-ready";
import { actionLinkStyles } from "@/components/ui/button";
import { emptyGemForm } from "@/lib/gem-form";
import { requireAdminPage } from "@/server/admin/access";
import { listCategories } from "@/server/admin/categories";
import { listEvidenceFiles } from "@/server/admin/media";

export const metadata: Metadata = { title: "Add a gem" };
export const instant = false;

export default async function NewGemPage() {
  await requireAdminPage();
  const [categories, files] = await Promise.all([listCategories(), listEvidenceFiles(null)]);
  return (
    <>
      <Link href="/admin/gems" className={actionLinkStyles}>
        Back to gems
      </Link>
      <h1 className="mt-4 text-4xl font-medium sm:text-5xl">Add a gem</h1>
      <p className="mt-3 max-w-prose text-slate">
        It is saved as a private draft. Leave anything you do not know blank: visitors then read
        “Not specified”.
      </p>
      <WhenReady>
        <GemEditor
          loaded={{
            id: null,
            reference: "",
            revision: 0,
            publication: "draft",
            stock: "available",
            values: emptyGemForm,
          }}
          problems={[]}
          categories={categories}
          files={files}
        />
      </WhenReady>
    </>
  );
}
