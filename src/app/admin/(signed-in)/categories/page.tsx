import type { Metadata } from "next";
import { CategoryManager } from "@/components/admin/category-manager";
import { WhenReady } from "@/components/admin/when-ready";
import { requireAdminPage } from "@/server/admin/access";
import { listCategories } from "@/server/admin/categories";

export const metadata: Metadata = { title: "Categories" };
export const instant = false;

export default async function CategoriesPage() {
  await requireAdminPage();
  const categories = await listCategories();
  return (
    <>
      <h1 className="text-4xl font-medium sm:text-5xl">Categories</h1>
      <p className="mt-3 max-w-prose text-slate">
        Visitors see categories in this order. A hidden category cannot hold published listings.
      </p>
      <WhenReady>
        <CategoryManager categories={categories} />
      </WhenReady>
    </>
  );
}
