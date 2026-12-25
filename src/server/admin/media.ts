import "server-only";
import { randomBytes } from "node:crypto";
import mongoose, { type ClientSession, type Types } from "mongoose";
import { z } from "zod";
import { objectIdSchema, referenceSchema } from "@/lib/gem-input";
import {
  assetStates,
  MAX_GALLERY,
  MAX_PENDING,
  UPLOAD_MINUTES,
  uploadRequestSchema,
  type AssetState,
  type AssetView,
  type FileType,
  type UploadGrant,
} from "@/lib/media";
import { connectDatabase } from "../database";
import { addToGallery, completeUpload, type Completion } from "../media/complete";
import { mediaStorage } from "../media/storage";
import { Asset, type AssetRecord } from "../models/asset";
import { Gem, type GemRecord } from "../models/gem";
import { inTransaction, parse, refuse } from "../operations";
import { requireAdmin } from "./access";

const PAGE_SIZE = 24;
const DAY = 24 * 60 * 60 * 1000;
/** Unused files stay this long, so a mistake can still be undone. */
export const KEEP_DAYS = 30;

const extensions: Record<FileType, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

const revisionSchema = z.int().min(1);
const altSchema = z
  .string()
  .trim()
  .min(1, "Describe the photograph in a few words.")
  .max(300);

/** Creates the pending record, then permission to upload exactly that file. */
export async function requestUpload(
  input: unknown,
): Promise<{ id: string; grant: UploadGrant }> {
  await requireAdmin();
  const upload = parse(uploadRequestSchema, input);
  const storage = await mediaStorage();
  const expiresAt = new Date(Date.now() + UPLOAD_MINUTES * 60_000);
  await connectDatabase();

  const open = { state: "pending", uploadExpiresAt: { $gt: new Date() } } as const;
  if ((await Asset.countDocuments(open)) >= MAX_PENDING) {
    throw refuse("invalid", "file", "Too many uploads are open. Finish or cancel some first.");
  }
  if (upload.gem) {
    const gem = await Gem.findById(upload.gem).lean();
    if (!gem || gem.publication === "archived") {
      throw refuse("not-found", "gem", "This listing can no longer be changed.");
    }
    if (upload.replaces) {
      if (!gem.gallery.some((id) => String(id) === upload.replaces)) {
        throw refuse("not-found", "replaces", "The photograph to replace is not in this listing.");
      }
    } else if (upload.kind === "photo") {
      const waiting = await Asset.countDocuments({
        ...open,
        gem: upload.gem,
        kind: "photo",
        replaces: null,
      });
      if (gem.gallery.length + waiting >= MAX_GALLERY) {
        throw refuse("invalid", "gem", `A listing can hold ${MAX_GALLERY} photographs.`);
      }
    }
  }

  const id = new mongoose.Types.ObjectId();
  const asset = await Asset.create({
    _id: id,
    kind: upload.kind,
    state: "pending",
    storageKey: `originals/${id}.${extensions[upload.type]}`,
    fileName: upload.fileName,
    contentType: upload.type,
    sizeBytes: upload.size,
    gem: upload.gem,
    replaces: upload.replaces,
    uploadExpiresAt: expiresAt,
  });
  const grant = await storage.grantUpload({
    id: String(id),
    key: asset.storageKey,
    contentType: upload.type,
    size: upload.size,
    expiresAt,
  });
  return { id: String(id), grant };
}

/** Runs the file checks now, without waiting for the provider's message. */
export async function finishUpload(id: string): Promise<Completion> {
  await requireAdmin();
  return completeUpload(parse(objectIdSchema, id));
}

/** A file that still arrives after this is ignored. */
export async function cancelUpload(id: string): Promise<void> {
  await requireAdmin();
  const _id = parse(objectIdSchema, id);
  await connectDatabase();
  await Asset.updateOne(
    { _id, state: "pending" },
    {
      $set: { state: "rejected", problem: "The upload was cancelled." },
      $inc: { revision: 1 },
    },
  );
}

/** What the local upload address may accept, or null. */
export async function openLocalUpload(
  id: string,
): Promise<{ key: string; size: number; contentType: string } | null> {
  await requireAdmin();
  const _id = parse(objectIdSchema, id);
  await connectDatabase();
  const asset = await Asset.findOne({
    _id,
    state: "pending",
    uploadExpiresAt: { $gt: new Date() },
  }).lean();
  return (
    asset && {
      key: asset.storageKey,
      size: asset.sizeBytes ?? 0,
      contentType: asset.contentType,
    }
  );
}

const approvalSchema = z.strictObject({
  revision: revisionSchema,
  alt: z.string().nullable(),
  confirmed: z.literal(true, "Confirm that you have checked the file."),
});

/**
 * The owner's decision. A photograph gets a new public copy; a report stays
 * private and is served by `readApprovedReport`; a document is only filed.
 */
export async function approveAsset(id: string, input: unknown): Promise<void> {
  await requireAdmin();
  const { revision, alt, confirmed } = parse(approvalSchema, input);
  const asset = await findForReview(id, revision, ["quarantined", "withdrawn"]);
  if (!confirmed) return;
  const description = asset.kind === "photo" ? parseAlt(alt) : null;

  const storage = await mediaStorage();
  let published: { publicKey: string; publicUrl: string } | null = null;
  if (asset.kind !== "document") {
    // Publishes the very copy that was on screen, not the original.
    const copy = asset.cleanKey && (await storage.read(asset.cleanKey));
    if (!copy) throw refuse("not-found", "file", "The file could not be found.");
    if (asset.kind === "photo") {
      if (asset.publicKey) await storage.unpublish(asset.publicKey);
      // A new name every time, so no cache can show an older version.
      const publicKey = `photos/${asset._id}-${randomBytes(8).toString("hex")}.jpg`;
      const publicUrl = await storage.publish(publicKey, copy, "image/jpeg");
      published = { publicKey, publicUrl };
    }
  }

  try {
    await inTransaction(async (session) => {
      const approved = await Asset.findOneAndUpdate(
        { _id: asset._id, revision, state: asset.state },
        {
          $set: {
            state: "approved",
            alt: description,
            problem: null,
            reviewedAt: new Date(),
            ...published,
          },
          $inc: { revision: 1 },
        },
        { session, returnDocument: "after" },
      ).lean();
      if (!approved) throw changedElsewhere();
      // Only the first approval places it; later ones respect the owner's edits.
      if (!asset.reviewedAt) await placeInListing(approved, session);
    });
  } catch (error) {
    const saved =
      published && (await Asset.exists({ _id: asset._id, publicKey: published.publicKey }));
    if (published && !saved) await storage.unpublish(published.publicKey);
    throw error;
  }
}

async function placeInListing(asset: AssetRecord, session: ClientSession) {
  if (!asset.gem || asset.kind === "document") return;
  const gem = await Gem.findById(asset.gem).session(session);
  if (!gem || gem.publication === "archived") return;
  if (asset.kind === "certificate") {
    gem.reportAsset = asset._id;
  } else {
    if (!asset.replaces) return;
    const old = String(asset.replaces);
    const place = gem.gallery.findIndex((photo) => String(photo) === old);
    if (place < 0) return addToGallery(asset, session);
    gem.gallery.splice(place, 1, asset._id);
    if (String(gem.cover) === old) gem.cover = asset._id;
  }
  gem.revision += 1;
  await gem.save({ session });
}

const rejectionSchema = z.strictObject({
  revision: revisionSchema,
  reason: z.string().trim().max(300),
});

/** Refuses a file for good and takes it out of the drafts that held it. */
export async function rejectAsset(id: string, input: unknown): Promise<void> {
  await requireAdmin();
  const { revision, reason } = parse(rejectionSchema, input);
  const { _id } = await findForReview(id, revision, ["quarantined"]);
  await inTransaction(async (session) => {
    await moveState(_id, revision, "quarantined", session, {
      state: "rejected",
      problem: reason || "Not approved by the owner.",
      reviewedAt: new Date(),
    });
    for (const gem of await Gem.find(uses([_id])).session(session)) {
      gem.gallery = gem.gallery.filter((photo) => !photo.equals(_id));
      if (gem.cover?.equals(_id)) gem.cover = null;
      if (gem.reportAsset?.equals(_id)) gem.reportAsset = null;
      for (const field of evidenceFields) {
        if (gem[field]?.asset?.equals(_id)) gem.set(`${field}.asset`, null);
      }
      gem.revision += 1;
      await gem.save({ session });
    }
  });
}

/**
 * Takes an approved file away from visitors. Calling it again finishes a
 * withdrawal whose public copy could not be deleted the first time.
 */
export async function withdrawAsset(id: string, revision: number): Promise<void> {
  await requireAdmin();
  const asset = await findForReview(id, parse(revisionSchema, revision), [
    "approved",
    "withdrawn",
  ]);
  if (asset.state === "approved") {
    await inTransaction(async (session) => {
      const covers = await Gem.find({ cover: asset._id, publication: "published" })
        .select({ reference: 1 })
        .session(session)
        .lean();
      if (covers.length) {
        const names = covers.map((gem) => gem.reference).join(", ");
        throw refuse(
          "invalid",
          "cover",
          `This is the cover of ${names}. Choose another cover there first.`,
        );
      }
      await moveState(asset._id, revision, "approved", session, {
        state: "withdrawn",
        publicUrl: null,
      });
    });
  }
  if (!asset.publicKey) return;
  try {
    await (await mediaStorage()).unpublish(asset.publicKey);
  } catch (error) {
    console.error("A public photograph could not be deleted.", error);
    throw refuse(
      "invalid",
      "file",
      "It is hidden from listings, but its public copy could not be deleted. Try again.",
    );
  }
  await Asset.updateOne(
    { _id: asset._id, publicKey: asset.publicKey, state: "withdrawn" },
    { $set: { publicKey: null } },
  );
}

/** Changes the description that screen readers and search engines receive. */
export async function updateAlt(id: string, revision: number, alt: string): Promise<void> {
  await requireAdmin();
  const _id = parse(objectIdSchema, id);
  await connectDatabase();
  const result = await Asset.updateOne(
    { _id, kind: "photo", revision: parse(revisionSchema, revision) },
    { $set: { alt: parseAlt(alt) }, $inc: { revision: 1 } },
  );
  if (!result.matchedCount) throw changedElsewhere();
}

/** Uses a library file in one more listing. */
export async function attachAsset(id: string, reference: string): Promise<void> {
  await requireAdmin();
  const _id = parse(objectIdSchema, id);
  const gemReference = parse(referenceSchema, reference);
  await inTransaction(async (session) => {
    const gem = await Gem.findOne({ reference: gemReference }).session(session);
    if (!gem || gem.publication === "archived") {
      throw refuse("not-found", "reference", "No open listing has this reference.");
    }
    const asset = await Asset.findOneAndUpdate(
      { _id, kind: { $ne: "document" }, state: { $in: ["quarantined", "approved"] } },
      { $set: { claimedAt: new Date() } },
      { session },
    ).lean();
    if (!asset) throw refuse("invalid", "file", "This file cannot be used in a listing.");
    if (asset.kind === "certificate") {
      gem.reportAsset = _id as unknown as Types.ObjectId;
    } else {
      if (gem.gallery.some((photo) => photo.equals(_id))) {
        throw refuse("duplicate", "reference", "The photograph is already in this listing.");
      }
      if (gem.gallery.length >= MAX_GALLERY) {
        throw refuse("invalid", "reference", `A listing can hold ${MAX_GALLERY} photographs.`);
      }
      gem.gallery.push(asset._id);
      if (gem.publication === "draft") gem.cover ??= asset._id;
    }
    gem.revision += 1;
    await gem.save({ session });
  });
}

const listSchema = z.strictObject({
  state: z.enum(assetStates),
  page: z.int().min(1).max(10_000),
});

/** One page of the library, newest first. */
export async function listAssets(
  input: z.input<typeof listSchema>,
): Promise<{ assets: AssetView[]; pages: number }> {
  await requireAdmin();
  const { state, page } = parse(listSchema, input);
  await connectDatabase();
  const [assets, total] = await Promise.all([
    Asset.find({ state })
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * PAGE_SIZE)
      .limit(PAGE_SIZE)
      .lean(),
    Asset.countDocuments({ state }),
  ]);
  return { assets: await toViews(assets), pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

export type GemMedia = {
  id: string;
  reference: string;
  name: string;
  publication: GemRecord["publication"];
  revision: number;
  cover: string | null;
  /** In display order. */
  photos: AssetView[];
  /** Replacements and reports that are not in the listing yet. */
  waiting: AssetView[];
  report: AssetView | null;
};

/** Everything the photograph screen of one listing needs. */
export async function getGemMedia(id: string): Promise<GemMedia | null> {
  await requireAdmin();
  if (!objectIdSchema.safeParse(id).success) return null;
  await connectDatabase();
  const gem = await Gem.findById(id).lean();
  if (!gem) return null;
  const listed = [...gem.gallery, gem.reportAsset].filter((item) => item !== null);
  const assets = await Asset.find({
    $or: [{ _id: { $in: listed } }, { gem: gem._id, state: { $in: ["pending", "quarantined"] } }],
  })
    .sort({ createdAt: 1, _id: 1 })
    .lean();
  const views = await toViews(assets);
  const view = (item: unknown) => views.find((asset) => asset.id === String(item));
  const inListing = new Set(listed.map(String));
  return {
    id: String(gem._id),
    reference: gem.reference,
    name: gem.name,
    publication: gem.publication,
    revision: gem.revision,
    cover: gem.cover && String(gem.cover),
    photos: gem.gallery.map(view).filter((item) => item !== undefined),
    waiting: views.filter((asset) => !inListing.has(asset.id)),
    report: view(gem.reportAsset) ?? null,
  };
}

/** Listings to open from the media library, most recently changed first. */
export async function listGemsForMedia(): Promise<
  { id: string; reference: string; name: string }[]
> {
  await requireAdmin();
  await connectDatabase();
  const gems = await Gem.find({ publication: { $ne: "archived" } })
    .sort({ updatedAt: -1, _id: -1 })
    .limit(50)
    .select({ reference: 1, name: 1 })
    .lean();
  return gems.map(({ _id, reference, name }) => ({ id: String(_id), reference, name }));
}

/**
 * A private file for the administrator's screen. The cleaned copy is what
 * visitors would get; the original is returned only once it passed its checks.
 */
export async function readAssetFile(
  id: string,
  version: "clean" | "original",
): Promise<{ body: Buffer; contentType: string; extension: string } | null> {
  await requireAdmin();
  const _id = parse(objectIdSchema, id);
  await connectDatabase();
  const asset = await Asset.findOne({
    _id,
    state: { $in: ["quarantined", "approved", "withdrawn"] },
  }).lean();
  const clean = version === "clean";
  const key = clean ? asset?.cleanKey : asset?.storageKey;
  const body = key && (await (await mediaStorage()).read(key));
  if (!asset || !body) return null;
  const contentType = clean ? "image/jpeg" : asset.contentType;
  return { body, contentType, extension: extensions[contentType as FileType] };
}

/** Private files that can prove a claim, and any that this gem already uses. */
export async function listEvidenceFiles(
  gem: string | null,
): Promise<{ id: string; name: string }[]> {
  await requireAdmin();
  await connectDatabase();
  const current = gem ? await Gem.findById(parse(objectIdSchema, gem)).lean() : null;
  const held = evidenceFields.map((field) => current?.[field]?.asset).filter((id) => id != null);
  const usable = { kind: "document", state: { $in: ["quarantined", "approved"] } } as const;
  const [files, used] = await Promise.all([
    Asset.find(usable).sort({ createdAt: -1, _id: -1 }).limit(100).lean(),
    Asset.find({ _id: { $in: held } }).lean(),
  ]);
  const all = new Map([...used, ...files].map((file) => [String(file._id), file]));
  return [...all].map(([id, file]) => ({
    id,
    name: `${file.fileName ?? "Unnamed file"}, ${file.createdAt.toISOString().slice(0, 10)}`,
  }));
}

/** Unused files that may be deleted. Nothing is deleted without a review. */
export async function listCleanup(): Promise<AssetView[]> {
  await requireAdmin();
  await connectDatabase();
  const assets = await Asset.find(removable()).sort({ updatedAt: 1, _id: 1 }).limit(200).lean();
  const views = await toViews(assets);
  return views.filter((asset) => asset.usedBy.length === 0);
}

/** Deletes the files the administrator selected, checking each one again. */
export async function deleteUnused(ids: string[]): Promise<number> {
  await requireAdmin();
  const chosen = parse(z.array(objectIdSchema).min(1, "Choose at least one file.").max(200), ids);
  const storage = await mediaStorage();
  let deleted = 0;
  for (const _id of chosen) {
    const asset = await inTransaction(async (session) => {
      if (await Gem.exists(uses([_id])).session(session)) return null;
      return Asset.findOneAndUpdate(
        { $and: [{ _id }, removable()] },
        { $set: { state: "deleting", publicUrl: null } },
        { session },
      ).lean();
    });
    if (!asset) continue;
    // The record goes last. After a failure it stays listed for another try.
    if (asset.publicKey) await storage.unpublish(asset.publicKey);
    if (asset.cleanKey) await storage.remove(asset.cleanKey);
    await storage.remove(asset.storageKey);
    await Asset.deleteOne({ _id, state: "deleting" });
    deleted += 1;
  }
  return deleted;
}

function removable() {
  const ago = (days: number) => new Date(Date.now() - days * DAY);
  return {
    $or: [
      { state: "deleting" as const },
      {
        state: { $in: ["rejected", "withdrawn"] as AssetState[] },
        updatedAt: { $lt: ago(KEEP_DAYS) },
      },
      // Interrupted uploads. Permission to send the file ended long before.
      { state: "pending" as const, uploadExpiresAt: { $lt: ago(1) } },
    ],
  };
}

const evidenceFields = [
  "originEvidence",
  "treatmentEvidence",
  "classificationEvidence",
] as const;

/** Matches every gem that refers to one of these files, archived ones too. */
function uses(ids: readonly unknown[]) {
  const wanted = { $in: ids as Types.ObjectId[] };
  return {
    $or: [
      { gallery: wanted },
      { cover: wanted },
      { reportAsset: wanted },
      ...evidenceFields.map((field) => ({ [`${field}.asset`]: wanted })),
    ],
  };
}

async function toViews(assets: AssetRecord[]): Promise<AssetView[]> {
  const gems = assets.length
    ? await Gem.find(uses(assets.map((asset) => asset._id))).sort({ reference: 1 }).lean()
    : [];
  return assets.map((asset) => ({
    id: String(asset._id),
    kind: asset.kind,
    state: asset.state,
    revision: asset.revision,
    fileName: asset.fileName ?? "Unnamed file",
    contentType: asset.contentType,
    alt: asset.alt,
    sizeBytes: asset.sizeBytes,
    width: asset.width,
    height: asset.height,
    problem: asset.problem,
    createdAt: asset.createdAt.toISOString(),
    viewable:
      asset.cleanKey !== null &&
      ["quarantined", "approved", "withdrawn"].includes(asset.state),
    stillPublic: asset.state === "withdrawn" && asset.publicKey !== null,
    usedBy: gems
      .filter((gem) =>
        [
          ...gem.gallery,
          gem.cover,
          gem.reportAsset,
          ...evidenceFields.map((field) => gem[field]?.asset),
        ].some((item) => String(item) === String(asset._id)),
      )
      .map((gem) => gem.reference),
  }));
}

function parseAlt(alt: string | null): string {
  const result = altSchema.safeParse(alt ?? "");
  if (result.success) return result.data;
  throw refuse("invalid", "alt", result.error.issues[0].message);
}

const changedElsewhere = () =>
  refuse("conflict", "revision", "This file was changed elsewhere. Reload and try again.");

async function findForReview(id: string, revision: number, states: AssetState[]) {
  const _id = parse(objectIdSchema, id);
  await connectDatabase();
  const asset = await Asset.findById(_id).lean();
  if (!asset) throw refuse("not-found", "id", "This file no longer exists.");
  if (asset.revision !== revision || !states.includes(asset.state)) throw changedElsewhere();
  return asset;
}

async function moveState(
  _id: Types.ObjectId,
  revision: number,
  from: AssetState,
  session: ClientSession,
  change: Partial<AssetRecord>,
) {
  const result = await Asset.updateOne(
    { _id, revision, state: from },
    { $set: change, $inc: { revision: 1 } },
    { session },
  );
  if (!result.matchedCount) throw changedElsewhere();
}
