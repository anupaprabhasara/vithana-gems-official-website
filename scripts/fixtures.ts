import mongoose, { type Model } from "mongoose";
import { categoryInputSchema, createGemSchema, toGemFields } from "@/lib/gem-input";
import type { PublicationState, StockState } from "@/lib/gem";
import { connectDatabase } from "@/server/database";
import { createIndexes } from "@/server/indexes";
import { inspectFile } from "@/server/media/inspect";
import { clearLocalMedia, localStorage } from "@/server/media/local-storage";
import type { AssetState } from "@/lib/media";
import { Asset, type AssetRecord } from "@/server/models/asset";
import { Category } from "@/server/models/category";
import { Gem } from "@/server/models/gem";
import { assertDisposableDatabase } from "./local-database";
import { standInPhoto, standInReport } from "./stand-ins";

// Synthetic records for development and tests. None describes a real stone.

/** Fixed IDs make the command rerunnable. */
const id = (group: number, item: number) =>
  `de30${group.toString(16).padStart(4, "0")}${item.toString(16).padStart(16, "0")}`;

const sapphires = id(1, 1);
const garnets = id(1, 2);
const categories = [
  { _id: sapphires, slug: "demo-sapphires", name: "Demo Sapphires" },
  { _id: garnets, slug: "demo-garnets", name: "Demo Garnets" },
];

type Fixture = {
  gem: { reference: string; slug: string; name: string } & Record<string, unknown>;
  publication?: PublicationState;
  stock?: StockState;
  /** Colours of the stand-in pictures. The first one is the cover. */
  pictures: string[];
  /** One more picture that still waits for the owner's review. */
  unreviewed?: boolean;
  report?: boolean;
};

const gems: Fixture[] = [
  {
    pictures: ["#1d4f91", "#2f6bb5", "#173d70"],
    report: true,
    gem: {
      reference: "VG-001",
      slug: "demo-blue-sapphire",
      name: "Demo Blue Sapphire",
      category: sapphires,
      type: "Sapphire",
      carats: "1.52",
      lengthMm: "7.10",
      widthMm: "5.905",
      depthMm: "3.80",
      colour: "Blue",
      shape: "Oval",
      cut: "Mixed",
      clarity: "Eye clean",
      transparency: "transparent",
      origin: "Demo origin",
      originEvidence: { note: "Demo evidence, not a real document", asset: null },
      treatment: "heated",
      classification: "natural",
      classificationEvidence: { note: "Demo evidence, not a real document", asset: null },
      featured: true,
      lab: "Demo Laboratory",
      reportNumber: "DEMO-0001",
      priceUsd: "850.00",
      priceLkr: "265000.00",
    },
  },
  {
    pictures: ["#2a5ca8"],
    // Same prices as VG-001. Its favourable claims have no evidence.
    gem: {
      reference: "VG-002",
      slug: "demo-tied-price",
      name: "Demo Tied Price",
      category: sapphires,
      type: "Sapphire",
      carats: "1.520",
      colour: "Blue",
      origin: "Unproven demo origin",
      treatment: "none",
      classification: "natural",
      priceUsd: "850.00",
      priceLkr: "265000.00",
    },
  },
  {
    pictures: ["#6a6f78"],
    // Every optional attribute is unknown.
    gem: {
      reference: "VG-003",
      slug: "demo-unspecified",
      name: "Demo Unspecified Stone",
      category: garnets,
      priceUsd: "120.50",
      priceLkr: "38000",
    },
  },
  {
    pictures: ["#8f1d2c"],
    stock: "reserved",
    gem: {
      reference: "VG-004",
      slug: "demo-reserved",
      name: "Demo Reserved Garnet",
      category: garnets,
      type: "Garnet",
      carats: "2.05",
      priceUsd: "310",
      priceLkr: "95000",
    },
  },
  {
    pictures: ["#a3392f"],
    stock: "sold",
    gem: {
      reference: "VG-005",
      slug: "demo-sold",
      name: "Demo Sold Garnet",
      category: garnets,
      type: "Garnet",
      carats: "0.98",
      classification: "synthetic",
      priceUsd: "99.99",
      priceLkr: "31000.50",
    },
  },
  {
    pictures: ["#3d4fa0"],
    unreviewed: true,
    publication: "draft",
    gem: {
      reference: "VG-006",
      slug: "demo-hidden-draft",
      name: "Demo Hidden Draft",
      category: sapphires,
      priceUsd: "500",
    },
  },
  {
    pictures: ["#4b6cb7"],
    publication: "archived",
    stock: "sold",
    gem: {
      reference: "VG-007",
      slug: "demo-archived",
      name: "Demo Archived Stone",
      category: sapphires,
      priceUsd: "640",
      priceLkr: "200000",
    },
  },
];

/** Restores the named demo records. Other records are left alone. */
export async function seedDemoData(): Promise<number> {
  await openDisposableDatabase();
  await createIndexes();

  for (const [index, { _id, ...category }] of categories.entries()) {
    const input = { ...category, description: null, order: index, active: true };
    await put(Category, { _id, ...categoryInputSchema.parse(input) });
  }

  for (const [index, fixture] of gems.entries()) {
    const { name, reference: label } = fixture.gem;
    const picture = async (number: number, colour: string, state: AssetState) => {
      const _id = id(2 + number, index + 1);
      await putAsset({
        _id,
        kind: "photo",
        state,
        file: await standInPhoto(colour, `${label}, view ${number + 1}`),
        fileName: `${label.toLowerCase()}-view-${number + 1}.jpg`,
        alt: state === "approved" ? `Stand-in ${number + 1} for ${name}` : null,
      });
      return _id;
    };
    const gallery: string[] = [];
    for (const [number, colour] of fixture.pictures.entries()) {
      gallery.push(await picture(number, colour, "approved"));
    }
    if (fixture.unreviewed) {
      gallery.push(await picture(gallery.length, "#7a3da0", "quarantined"));
    }
    const reportAsset = fixture.report ? id(0x20, index + 1) : null;
    if (reportAsset) {
      await putAsset({
        _id: reportAsset,
        kind: "certificate",
        state: "approved",
        file: await standInReport(label),
        fileName: `${label.toLowerCase()}-report.jpg`,
        alt: null,
      });
    }

    const { reference, ...rest } = createGemSchema.parse({
      ...fixture.gem,
      gallery,
      cover: gallery[0],
      reportAsset,
    });
    const publication = fixture.publication ?? "published";
    await put(Gem, {
      _id: id(3, index + 1),
      reference,
      ...toGemFields(rest),
      publication,
      stock: fixture.stock ?? "available",
      publishedAt: publication === "draft" ? null : day(index + 1),
    });
  }
  return gems.length;
}

/** Deletes the whole local database. */
export async function resetDatabase(): Promise<void> {
  await openDisposableDatabase();
  await mongoose.connection.dropDatabase();
  await clearLocalMedia();
}

/** Stores a stand-in as an upload would, on this computer only. */
async function putAsset({
  file,
  ...record
}: Pick<AssetRecord, "kind" | "state" | "fileName" | "alt"> & {
  _id: string;
  file: Buffer;
}) {
  const { _id, kind, state } = record;
  const copy = await inspectFile(file, kind, "image/jpeg");
  if (!copy) throw new Error("A stand-in must be an image.");
  const storageKey = `originals/${_id}.jpg`;
  const cleanKey = `clean/${_id}.jpg`;
  await localStorage.write(storageKey, file, "image/jpeg");
  await localStorage.write(cleanKey, copy.body, "image/jpeg");
  const publicKey =
    kind === "photo" && state === "approved" ? `photos/${_id}-demo.jpg` : null;
  await put(Asset, {
    ...record,
    storageKey,
    cleanKey,
    publicKey,
    publicUrl:
      publicKey && (await localStorage.publish(publicKey, copy.body, "image/jpeg")),
    contentType: "image/jpeg",
    sizeBytes: file.length,
    width: copy.width,
    height: copy.height,
    reviewedAt: state === "approved" ? day(1) : null,
  });
}

async function openDisposableDatabase() {
  const uri = process.env.MONGODB_URI;
  assertDisposableDatabase(uri);
  await connectDatabase();
  // The connection may have been opened earlier with a different address.
  const { host, port, name } = mongoose.connection;
  assertDisposableDatabase(`mongodb://${host}:${port}/${name}`);
}

const day = (date: number) => new Date(Date.UTC(2026, 0, date));

async function put<T>(model: Model<T>, data: Record<string, unknown>) {
  const document = new model({ ...data, createdAt: day(1), updatedAt: day(1) });
  await document.validate();
  await model.collection.replaceOne(
    { _id: document._id as never },
    document.toObject() as never,
    { upsert: true },
  );
}
