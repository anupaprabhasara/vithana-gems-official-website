import "server-only";
import { connectDatabase } from "./database";
import { AdminSession } from "./models/admin-session";
import { Asset } from "./models/asset";
import { Category } from "./models/category";
import { Content, ContentVersion } from "./models/content";
import { DailyCount } from "./models/daily-count";
import { Enquiry } from "./models/enquiry";
import { FileChunk } from "./models/file-chunk";
import { Gem } from "./models/gem";
import { InventoryEvent } from "./models/inventory-event";
import { PrivacyEvent } from "./models/privacy-event";
import { RateCount } from "./models/rate-count";
import { Redirect } from "./models/redirect";
import { StoreSettingsModel } from "./models/store-settings";
import { Transfer, TransferRow } from "./models/transfer";

export const models = [
  Category,
  Gem,
  Asset,
  Redirect,
  StoreSettingsModel,
  InventoryEvent,
  Enquiry,
  RateCount,
  FileChunk,
  AdminSession,
  Content,
  ContentVersion,
  Transfer,
  TransferRow,
  DailyCount,
  PrivacyEvent,
];

/**
 * Creates missing collections and indexes. It never drops or replaces an index;
 * ones the code no longer defines are returned for a person to review.
 */
export async function createIndexes(): Promise<string[]> {
  await connectDatabase();
  const unexpected: string[] = [];
  for (const model of models) {
    await model.createCollection();
    await model.createIndexes();
    const { toDrop } = await model.diffIndexes();
    unexpected.push(
      ...toDrop.map((name) => `${model.collection.collectionName}.${name}`),
    );
  }
  return unexpected;
}
