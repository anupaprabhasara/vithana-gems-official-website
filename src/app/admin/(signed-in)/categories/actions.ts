"use server";

import { attempt, type Result } from "@/server/action-result";
import { requireAdmin } from "@/server/admin/access";
import * as categories from "@/server/admin/categories";

export type CategoryInput = {
  name: string;
  slug: string;
  description: string;
  active: boolean;
  otherProducts: boolean;
};

export async function createCategory(input: CategoryInput): Promise<Result<void>> {
  await requireAdmin();
  return attempt(() => categories.createCategory(input));
}

export async function updateCategory(
  id: string,
  revision: number,
  input: CategoryInput,
): Promise<Result<void>> {
  await requireAdmin();
  return attempt(() => categories.updateCategory(id, revision, input));
}

export async function orderCategories(ids: string[]): Promise<Result<void>> {
  await requireAdmin();
  return attempt(() => categories.orderCategories(ids));
}

export async function deleteCategory(id: string, revision: number): Promise<Result<void>> {
  await requireAdmin();
  return attempt(() => categories.deleteCategory(id, revision));
}
