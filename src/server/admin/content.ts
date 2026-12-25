import "server-only";
import type { ClientSession, HydratedDocument } from "mongoose";
import { z } from "zod";
import {
  changedFields,
  contentFieldLabels,
  contentKeys,
  contentPhotos,
  contentProblems,
  contentSchemas,
  isPageKey,
  isSuggestion,
  startingContent,
  type AnyContent,
  type ContentKey,
  type ContentProblem,
  type ContentState,
  type ContentValues,
  type PageValues,
  type SavedContent,
} from "@/lib/content";
import type { PublicGem } from "@/lib/gem";
import { siteLinks, type SiteLinks } from "@/lib/site";
import { sriLankanTime } from "@/lib/time";
import { loadContentPhotos, loadLinkCheck, openPages, readPublished } from "../content";
import { connectDatabase } from "../database";
import { findFeaturedGems } from "../gems";
import { Asset } from "../models/asset";
import {
  Content,
  ContentVersion,
  type ContentAction,
  type ContentRecord,
  type ContentVersionRecord,
} from "../models/content";
import { Gem } from "../models/gem";
import { inTransaction, InventoryError, parse, refuse } from "../operations";
import {
  toPublicBanners,
  toPublicBrand,
  toPublicPage,
  type PublicBanner,
  type PublicBrand,
  type PublicPage,
} from "../public-content";
import { requireAdmin } from "./access";

const HISTORY_SIZE = 50;
/** The only account there is. It has no name of its own. */
const AUTHOR = "Administrator";

const keySchema = z.enum(contentKeys, "This content does not exist.");
const revisionSchema = z.int().min(0);

type ContentRow = { key: ContentKey; state: ContentState; changedAt: string | null };

/** Every item that can be edited, saved or not. */
export async function listContent(): Promise<ContentRow[]> {
  await requireAdmin();
  await connectDatabase();
  const records = await Content.find().lean();
  return contentKeys.map((key) => {
    const record = records.find(({ _id }) => _id === key);
    return {
      key,
      state: stateOf(record),
      changedAt: record ? sriLankanTime(record.updatedAt) : null,
    };
  });
}

export type MissingItem = { key: ContentKey; text: string };

/** Without these, a visitor cannot judge the shop or reach it. */
const essentialPages = [
  "about",
  "buyingGuide",
  "authenticity",
  "faq",
  "shippingReturns",
  "privacy",
  "terms",
] as const satisfies ContentKey[];

/** What the owner still has to publish before the site can open. */
export async function listMissingContent(): Promise<MissingItem[]> {
  await requireAdmin();
  const [pages, brand, home] = await Promise.all([
    Promise.all(essentialPages.map(async (key) => ({ key, page: await readPublished(key) }))),
    readPublished("brand"),
    readPublished("home"),
  ]);
  const missing: MissingItem[] = pages.flatMap(({ key, page }) => {
    if (!page) return [{ key, text: "The page is not published." }];
    return isSuggestion(key, page)
      ? [{ key, text: "The published text is still the suggested draft." }]
      : [];
  });
  if (!brand || !(brand.email || brand.phone || brand.whatsapp)) {
    missing.push({ key: "brand", text: "No email address, phone or WhatsApp number is published." });
  }
  if (!home?.blocks.some(({ type }) => type === "photo")) {
    missing.push({ key: "home", text: "The home page has no photograph of your own." });
  }
  return missing;
}

export type ContentHistoryEntry = { revision: number; at: string; author: string; text: string };
export type ContentEditorData = {
  saved: SavedContent;
  publishedAt: string | null;
  history: ContentHistoryEntry[];
  /** Approved photographs, and any that the draft already holds. */
  photos: { id: string; label: string }[];
  /** Published stones, for the list of featured ones. */
  gems: { reference: string; label: string }[];
};

export async function getContentEditor(key: ContentKey): Promise<ContentEditorData> {
  await requireAdmin();
  await connectDatabase();
  const [record, versions] = await Promise.all([
    Content.findById(key).lean(),
    ContentVersion.find({ key }).sort({ revision: -1 }).limit(HISTORY_SIZE).lean(),
  ]);
  const saved = toSaved(key, record);
  return {
    saved,
    publishedAt:
      record?.published && record.publishedAt ? sriLankanTime(record.publishedAt) : null,
    history: versions.map(describe),
    photos: isPageKey(key) || key === "banners" ? await photoOptions(saved.values) : [],
    gems: key === "featured" ? await gemOptions() : [],
  };
}

/** The current draft, for an editor whose own version is out of date. */
export async function getSavedContent(key: string): Promise<SavedContent> {
  await requireAdmin();
  const known = parse(keySchema, key);
  await connectDatabase();
  return toSaved(known, await Content.findById(known).lean());
}

/** Keeps a draft. Visitors go on seeing what was published. */
export async function saveDraft(
  key: string,
  revision: number,
  input: unknown,
): Promise<SavedContent> {
  await requireAdmin();
  const known = parse(keySchema, key);
  const values = parseContent(known, input);
  return change(known, revision, "saved", (content) => {
    content.draft = values;
  });
}

/** Puts the saved draft in front of visitors, once it is complete and approved. */
export async function publishContent(
  key: string,
  revision: number,
  confirmed: boolean,
): Promise<SavedContent> {
  await requireAdmin();
  const known = parse(keySchema, key);
  if (confirmed !== true) {
    throw refuse("invalid", "confirmed", "Confirm that you have checked and approved this.");
  }
  return change(known, revision, "published", async (content, session) => {
    const values = parseContent(known, content.draft);
    const problems = [
      ...contentProblems(known, values),
      ...(await referenceProblems(values, session)),
    ];
    if (problems.length) throw new InventoryError("invalid", problems);
    content.draft = values;
    content.published = values;
    content.publishedAt = new Date();
  });
}

/** Takes it away from visitors at once. The draft stays. */
export async function withdrawContent(key: string, revision: number): Promise<SavedContent> {
  await requireAdmin();
  return change(parse(keySchema, key), revision, "withdrawn", (content) => {
    if (!content.published) throw refuse("invalid", "published", "This is not published.");
    content.published = null;
  });
}

/** Copies an earlier version into the draft. It still has to be published. */
export async function restoreContent(
  key: string,
  revision: number,
  version: number,
): Promise<SavedContent> {
  await requireAdmin();
  const known = parse(keySchema, key);
  const wanted = parse(revisionSchema, version);
  return change(
    known,
    revision,
    "restored",
    async (content, session) => {
      const old = await ContentVersion.findOne({ key: known, revision: wanted })
        .session(session)
        .lean();
      if (!old) throw refuse("not-found", "version", "This version no longer exists.");
      content.draft = parseContent(known, old.values);
    },
    wanted,
  );
}

export type ContentPreview =
  | { kind: "page"; page: PublicPage; suggested: boolean }
  | { kind: "brand"; brand: PublicBrand }
  | { kind: "navigation"; links: SiteLinks }
  | { kind: "banners"; banners: PublicBanner[] }
  | { kind: "featured"; gems: PublicGem[] };

/** What visitors would receive if the draft, or an earlier version, were live. */
export async function previewContent(
  key: ContentKey,
  version: number | null,
): Promise<ContentPreview | null> {
  await requireAdmin();
  await connectDatabase();
  let values: AnyContent;
  if (version === null) {
    values = toSaved(key, await Content.findById(key).lean()).values;
  } else {
    const old = await ContentVersion.findOne({ key, revision: version }).lean();
    if (!old) return null;
    values = parseContent(key, old.values);
  }
  if ("blocks" in values) {
    const [photos, works] = [await loadContentPhotos(values), await loadLinkCheck(values)];
    return {
      kind: "page",
      page: toPublicPage(values as PageValues, photos, works),
      suggested: isSuggestion(key, values),
    };
  }
  if ("banners" in values) {
    const [photos, works] = [await loadContentPhotos(values), await loadLinkCheck(values)];
    return { kind: "banners", banners: toPublicBanners(values, photos, works) };
  }
  if ("references" in values) {
    return { kind: "featured", gems: await findFeaturedGems(values.references) };
  }
  if ("header" in values) {
    return { kind: "navigation", links: siteLinks(values, await openPages()) };
  }
  return { kind: "brand", brand: toPublicBrand(values) };
}

/** The one way to change content. Every step is checked, counted and recorded. */
async function change(
  key: ContentKey,
  revision: number,
  action: ContentAction,
  apply: (
    content: HydratedDocument<ContentRecord>,
    session: ClientSession,
  ) => void | Promise<void>,
  restoredFrom: number | null = null,
): Promise<SavedContent> {
  const expected = parse(revisionSchema, revision);
  try {
    return await inTransaction(async (session) => {
      const saved = await Content.findById(key).session(session);
      if ((saved?.revision ?? 0) !== expected) throw changedElsewhere();
      const content = saved ?? new Content({ _id: key, draft: startingContent[key] });
      const before: ContentRecord = content.toObject();
      await apply(content, session);
      content.revision = expected + 1;
      // Mongoose cannot see a change inside a value of mixed type.
      content.markModified("draft");
      content.markModified("published");
      await content.save({ session });

      const after: ContentRecord = content.toObject();
      const changes =
        action === "published"
          ? changedFields(before.published, after.draft)
          : action === "withdrawn"
            ? []
            : changedFields(before.draft, after.draft);
      await ContentVersion.create(
        [
          {
            key,
            revision: after.revision,
            action,
            author: AUTHOR,
            changes,
            restoredFrom,
            values: after.draft,
          },
        ],
        { session },
      );
      return toSaved(key, after);
    });
  } catch (error) {
    // Two first saves at the same moment.
    if (error instanceof InventoryError && error.code === "duplicate") throw changedElsewhere();
    throw error;
  }
}

const changedElsewhere = () =>
  refuse("conflict", "revision", "This was changed elsewhere, so nothing was saved.");

/** Like `parse`, but names the exact place, such as "blocks.2.text". */
function parseContent<K extends ContentKey>(key: K, input: unknown): ContentValues[K] {
  const result = contentSchemas[key].safeParse(input);
  if (result.success) return result.data as ContentValues[K];
  throw new InventoryError(
    "invalid",
    result.error.issues.map(({ path, message }) => ({ field: path.join("."), message })),
  );
}

/** Photographs and stones must be fit for visitors when content goes live. */
async function referenceProblems(
  values: AnyContent,
  session: ClientSession,
): Promise<ContentProblem[]> {
  const photos = contentPhotos(values);
  const approved = await Asset.find({
    _id: { $in: photos.map(({ id }) => id) },
    kind: "photo",
    state: "approved",
  })
    .select({ _id: 1 })
    .session(session)
    .lean();
  const usable = new Set(approved.map(({ _id }) => String(_id)));
  const problems = photos
    .filter(({ id }) => !usable.has(id))
    .map(({ field }) => ({
      field,
      message: "This photograph is not approved any more. Choose another one.",
    }));

  if ("references" in values) {
    const gems = await Gem.find({
      reference: { $in: values.references },
      publication: "published",
    })
      .select({ reference: 1 })
      .session(session)
      .lean();
    const listed = new Set(gems.map(({ reference }) => reference));
    values.references.forEach((reference, index) => {
      if (listed.has(reference)) return;
      problems.push({
        field: `references.${index}`,
        message: `${reference} is not a published listing.`,
      });
    });
  }
  return problems;
}

function toSaved(key: ContentKey, record: ContentRecord | null | undefined): SavedContent {
  const checked = contentSchemas[key].safeParse(record?.draft ?? startingContent[key]);
  return {
    revision: record?.revision ?? 0,
    state: stateOf(record),
    values: checked.success ? checked.data : startingContent[key],
  };
}

function stateOf(record: ContentRecord | null | undefined): ContentState {
  if (!record?.published) return record?.publishedAt ? "withdrawn" : "unpublished";
  return changedFields(record.published, record.draft).length ? "changed" : "published";
}

const actionLabels: Record<ContentAction, string> = {
  saved: "Draft saved",
  published: "Published",
  withdrawn: "Withdrawn",
  restored: "Restored",
};

function describe(version: ContentVersionRecord): ContentHistoryEntry {
  const { revision, action, author, changes, restoredFrom, createdAt } = version;
  const names = changes.map((field) => contentFieldLabels[field] ?? field).join(", ");
  const from = restoredFrom === null ? "" : ` from version ${restoredFrom}`;
  return {
    revision,
    at: sriLankanTime(createdAt),
    author,
    text: `${actionLabels[action]}${from}${names && `. Changed: ${names}`}`,
  };
}

async function photoOptions(values: AnyContent) {
  const held = contentPhotos(values).map(({ id }) => id);
  const [recent, used] = await Promise.all([
    Asset.find({ kind: "photo", state: "approved" })
      .sort({ createdAt: -1, _id: -1 })
      .limit(200)
      .lean(),
    Asset.find({ _id: { $in: held } }).lean(),
  ]);
  const all = new Map([...used, ...recent].map((asset) => [String(asset._id), asset]));
  return [...all].map(([id, { alt, fileName, state }]) => ({
    id,
    label: `${alt ?? fileName ?? "Photograph"}${state === "approved" ? "" : " (not approved)"}`,
  }));
}

async function gemOptions() {
  const gems = await Gem.find({ publication: "published" })
    .sort({ reference: 1 })
    .limit(500)
    .select({ reference: 1, name: 1, stock: 1 })
    .lean();
  return gems.map(({ reference, name, stock }) => ({
    reference,
    label: `${reference}, ${name}${stock === "available" ? "" : ` (${stock})`}`,
  }));
}

