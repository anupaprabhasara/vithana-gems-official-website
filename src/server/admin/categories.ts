import "server-only";
import type { ClientSession } from "mongoose";
import { z } from "zod";
import { categoryInputSchema, objectIdSchema } from "@/lib/gem-input";
import { connectDatabase } from "../database";
import { Category, type CategoryRecord } from "../models/category";
import { Gem } from "../models/gem";
import { Redirect } from "../models/redirect";
import { inTransaction, parse, refuse } from "../operations";
import { requireAdmin } from "./access";

const MAX_CATEGORIES = 100;

export type CategoryView = {
  id: string;
  slug: string;
  name: string;
  description: string;
  active: boolean;
  otherProducts: boolean;
  revision: number;
  /** Every gem in it, including drafts and archived ones. */
  gems: number;
};

/** All categories in the owner's order. */
export async function listCategories(): Promise<CategoryView[]> {
  await requireAdmin();
  await connectDatabase();
  const [categories, counts] = await Promise.all([
    Category.find().sort({ order: 1, _id: 1 }).lean(),
    Gem.aggregate<{ _id: unknown; count: number }>([
      { $group: { _id: "$category", count: { $sum: 1 } } },
    ]),
  ]);
  const used = new Map(counts.map(({ _id, count }) => [String(_id), count]));
  return categories.map((category) => ({
    id: String(category._id),
    slug: category.slug,
    name: category.name,
    description: category.description ?? "",
    active: category.active,
    otherProducts: category.otherProducts ?? false,
    revision: category.revision,
    gems: used.get(String(category._id)) ?? 0,
  }));
}

// The order has its own operation, so an edit never moves a category.
const editSchema = categoryInputSchema.omit({ order: true });

/** Adds a category at the end. */
export async function createCategory(input: unknown): Promise<void> {
  await requireAdmin();
  const fields = parse(editSchema, input);
  await inTransaction(async (session) => {
    const last = await Category.findOne().sort({ order: -1, _id: -1 }).session(session).lean();
    if ((await Category.countDocuments().session(session)) >= MAX_CATEGORIES) {
      throw refuse("invalid", "name", `There can be ${MAX_CATEGORIES} categories.`);
    }
    await checkNames(fields, null, session);
    await Category.create([{ ...fields, order: last ? last.order + 1 : 0 }], { session });
  });
}

/** Renames, describes, hides or shows a category. */
export async function updateCategory(
  id: string,
  revision: number,
  input: unknown,
): Promise<void> {
  await requireAdmin();
  const _id = parse(objectIdSchema, id);
  const fields = parse(editSchema, input);
  await inTransaction(async (session) => {
    const category = await findCurrent(_id, revision, session);
    const { slug: oldSlug, active: wasActive } = category;
    await checkNames(fields, category._id, session);
    if (wasActive && !fields.active) {
      const published = await Gem.countDocuments({
        category: category._id,
        publication: "published",
      }).session(session);
      if (published) {
        throw refuse(
          "invalid",
          "active",
          `Published listings use this category: ${published}. Move or unpublish them first.`,
        );
      }
    }
    if (oldSlug !== fields.slug) {
      await Redirect.deleteOne({ scope: "category", from: fields.slug }, { session });
      await Redirect.create([{ scope: "category", from: oldSlug, target: category._id }], {
        session,
      });
    }
    category.set(fields);
    category.revision += 1;
    await category.save({ session });
  });
}

/** Saves a new order. The list must name every category exactly once. */
export async function orderCategories(ids: string[]): Promise<void> {
  await requireAdmin();
  const wanted = parse(z.array(objectIdSchema).max(MAX_CATEGORIES), ids);
  await inTransaction(async (session) => {
    const current = await Category.find().select({ _id: 1 }).session(session).lean();
    const known = new Set(current.map((category) => String(category._id)));
    if (
      wanted.length !== known.size ||
      new Set(wanted).size !== wanted.length ||
      wanted.some((id) => !known.has(id))
    ) {
      throw refuse("conflict", "order", "The categories changed elsewhere. Try again.");
    }
    for (const [order, _id] of wanted.entries()) {
      await Category.updateOne({ _id }, { $set: { order } }, { session });
    }
  });
}

/** Refused while any gem uses it, even a draft or an archived one. */
export async function deleteCategory(id: string, revision: number): Promise<void> {
  await requireAdmin();
  const _id = parse(objectIdSchema, id);
  await inTransaction(async (session) => {
    const category = await findCurrent(_id, revision, session);
    const used = await Gem.countDocuments({ category: category._id }).session(session);
    if (used) {
      throw refuse(
        "invalid",
        "category",
        `Gems still use this category: ${used}, counting drafts and archived ones. Move them first.`,
      );
    }
    await Redirect.deleteMany({ scope: "category", target: category._id }, { session });
    await category.deleteOne({ session });
  });
}

async function findCurrent(_id: string, revision: number, session: ClientSession) {
  const category = await Category.findById(_id).session(session);
  if (!category) throw refuse("not-found", "id", "This category no longer exists.");
  if (category.revision !== revision) {
    throw refuse(
      "conflict",
      "revision",
      "This category was changed elsewhere. Reload the page and try again.",
    );
  }
  return category;
}

async function checkNames(
  { name, slug }: Pick<CategoryRecord, "name" | "slug">,
  owner: CategoryRecord["_id"] | null,
  session: ClientSession,
) {
  const others = await Category.find({ _id: { $ne: owner } }).session(session).lean();
  if (others.some((other) => other.name.toLowerCase() === name.toLowerCase())) {
    throw refuse("duplicate", "name", "Another category has this name.");
  }
  const retired = await Redirect.findOne({ scope: "category", from: slug })
    .session(session)
    .lean();
  if (
    others.some((other) => other.slug === slug) ||
    (retired && String(retired.target) !== String(owner))
  ) {
    throw refuse("duplicate", "slug", "This web address is already in use.");
  }
}
