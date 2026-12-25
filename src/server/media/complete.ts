import "server-only";
import type { ClientSession } from "mongoose";
import { MAX_GALLERY, type AssetState } from "@/lib/media";
import { connectDatabase } from "../database";
import { Asset, type AssetRecord } from "../models/asset";
import { Gem } from "../models/gem";
import { inTransaction } from "../operations";
import { FileRefusedError, inspectFile, type CleanCopy } from "./inspect";
import { mediaStorage } from "./storage";

export type Completion = {
  state: AssetState | "not-uploaded" | "unknown";
  problem: string | null;
};

const outcome = (asset: AssetRecord | null): Completion => ({
  state: asset?.state ?? "unknown",
  problem: asset?.problem ?? null,
});
const NOT_UPLOADED: Completion = { state: "not-uploaded", problem: null };

/**
 * Checks an uploaded file and moves its record to quarantine or rejection.
 * Both the provider's message and the administrator's browser lead here, in
 * any order and any number of times; only a pending record can change.
 *
 * It is safe without an administrator session: it reads one fixed location
 * and can make nothing public. The caller must have verified the message.
 */
export async function completeUpload(id: string): Promise<Completion> {
  await connectDatabase();
  const asset = await Asset.findById(id).lean();
  if (asset?.state !== "pending") return outcome(asset);

  const storage = await mediaStorage();
  const size = await storage.size(asset.storageKey);
  if (size === null) return NOT_UPLOADED;

  let copy: CleanCopy | null;
  try {
    // Also keeps an oversized file out of memory.
    if (size !== asset.sizeBytes) {
      throw new FileRefusedError("The upload is incomplete or was changed.");
    }
    const file = await storage.read(asset.storageKey);
    if (!file) return NOT_UPLOADED;
    copy = await inspectFile(file, asset.kind, asset.contentType);
  } catch (error) {
    // A storage failure is not the file's fault: the check can run again.
    if (!(error instanceof FileRefusedError)) throw error;
    return settle(asset, { state: "rejected", problem: error.message });
  }

  if (!copy) return settle(asset, { state: "quarantined" });
  const cleanKey = `clean/${asset._id}.jpg`;
  await storage.write(cleanKey, copy.body, "image/jpeg");
  const { width, height } = copy;
  return settle(asset, { state: "quarantined", cleanKey, width, height });
}

function settle(
  { _id }: AssetRecord,
  change: Partial<AssetRecord> & { state: AssetState },
): Promise<Completion> {
  return inTransaction(async (session) => {
    const asset = await Asset.findOneAndUpdate(
      { _id, state: "pending" },
      { $set: change, $inc: { revision: 1 } },
      { session, returnDocument: "after" },
    ).lean();
    if (!asset) {
      return outcome(await Asset.findById(_id).session(session).lean());
    }
    // A replacement waits for approval; until then the old photograph stays.
    if (asset.state === "quarantined" && asset.kind === "photo" && !asset.replaces) {
      await addToGallery(asset, session);
    }
    return outcome(asset);
  });
}

/** Adds a photograph to the listing it was uploaded for, once. */
export async function addToGallery(asset: AssetRecord, session: ClientSession) {
  if (!asset.gem) return;
  const gem = await Gem.findById(asset.gem).session(session);
  const inUse = gem?.gallery.some((id) => String(id) === String(asset._id));
  if (inUse) return;
  if (!gem || gem.publication === "archived" || gem.gallery.length >= MAX_GALLERY) {
    await Asset.updateOne(
      { _id: asset._id },
      { $set: { problem: "It could not be added to the listing." } },
      { session },
    );
    return;
  }
  gem.gallery.push(asset._id);
  // A published cover must be approved, so only a draft may start with this.
  if (gem.publication === "draft") gem.cover ??= asset._id;
  gem.revision += 1;
  await gem.save({ session });
}
