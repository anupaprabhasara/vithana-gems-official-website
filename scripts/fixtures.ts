import mongoose, { type Model } from "mongoose";
import { categoryInputSchema, createGemSchema, toGemFields } from "@/lib/gem-input";
import type { PublicationState, StockState } from "@/lib/gem";
import { suggestSlug } from "@/lib/gem-form";
import { connectDatabase } from "@/server/database";
import { createIndexes } from "@/server/indexes";
import { inspectFile } from "@/server/media/inspect";
import { readFile, removeFile, writeFile } from "@/server/media/storage";
import type { AssetState } from "@/lib/media";
import { Asset, type AssetRecord } from "@/server/models/asset";
import { Category, type CategoryRecord } from "@/server/models/category";
import { Gem } from "@/server/models/gem";
import { assertDisposableDatabase } from "./local-database";
import { standInPhoto, standInReport, standInScene, type StandInShape } from "./stand-ins";

// Synthetic records for development and tests. None describes a real stone.

/** Fixed IDs make the command rerunnable. */
export const id = (group: number, item: number) =>
  `de30${group.toString(16).padStart(4, "0")}${item.toString(16).padStart(16, "0")}`;

const sapphires = id(1, 1);
const garnets = id(1, 2);
const spinels = id(1, 3);
const beryls = id(1, 4);
const moonstones = id(1, 5);
const categories = [
  { _id: sapphires, slug: "demo-sapphires", name: "Demo Sapphires" },
  { _id: garnets, slug: "demo-garnets", name: "Demo Garnets" },
];
const moreCategories = [
  { _id: spinels, slug: "demo-spinels", name: "Demo Spinels" },
  { _id: beryls, slug: "demo-beryls", name: "Demo Beryls" },
  { _id: moonstones, slug: "demo-moonstones", name: "Demo Moonstones" },
];

type CategoryFixture = Pick<CategoryRecord, "slug" | "name"> &
  Partial<Pick<CategoryRecord, "description" | "active" | "otherProducts">> & { _id: string };

export type Fixture = {
  gem: { reference: string; slug: string; name: string } & Record<string, unknown>;
  publication?: PublicationState;
  stock?: StockState;
  /** Colours of the stand-in pictures. The first one is the cover. */
  pictures: string[];
  /** One more picture that still waits for the owner's review. */
  unreviewed?: boolean;
  report?: boolean;
  /** Approved unless it is said otherwise. */
  reportState?: AssetState;
  /** Archived without visitors ever having seen it. */
  neverPublished?: true;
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

type Row = [
  category: string,
  type: string,
  colour: string,
  picture: string,
  shape: string,
  carats: string | null,
  usd: string,
  lkr: string,
];
// Made-up values. The two prices are chosen separately and follow no rate.
const rows: Row[] = [
  [sapphires, "Sapphire", "Blue", "#27579d", "Cushion", "2.11", "790", "248000"],
  [sapphires, "Sapphire", "Pink", "#c45c8d", "Oval", "1.04", "420", "131000"],
  [sapphires, "Sapphire", "Yellow", "#d3ab32", "Round", "1.75", "365", "114500"],
  [sapphires, "Sapphire", "Teal", "#2b7f86", "Pear", "1.38", "540.50", "169000"],
  [sapphires, "Sapphire", "Violet", "#6d58a8", "Oval", "0.92", "275", "86000"],
  [sapphires, "Sapphire", "Colourless", "#aeb8c4", "Round", "1.20", "210", "65500"],
  [sapphires, "Star sapphire", "Grey blue", "#6f86a5", "Cabochon", "4.60", "480", "150000"],
  [garnets, "Garnet", "Red", "#8b2430", "Round", "1.33", "95", "29500"],
  [garnets, "Garnet", "Orange", "#c7612b", "Oval", "2.48", "230", "72000"],
  [garnets, "Garnet", "Purple", "#7c3560", "Cushion", "3.05", "310", "95000"],
  [garnets, "Garnet", "Green", "#4d8a43", "Round", "0.71", "355", "111000"],
  [garnets, "Garnet", "Brownish orange", "#a55a2c", "Octagon", null, "140", "43500"],
  [spinels, "Spinel", "Red", "#a92c3f", "Cushion", "1.08", "690", "216000"],
  [spinels, "Spinel", "Pink", "#cf7596", "Oval", "1.61", "515", "161000"],
  [spinels, "Spinel", "Blue", "#3a5c8c", "Round", "1.95", "445", "139500"],
  [spinels, "Spinel", "Lavender", "#9484b5", "Pear", "2.20", "310", "95000"],
  [spinels, "Spinel", "Black", "#2a2c31", "Round", "3.40", "75", "23500"],
  [beryls, "Aquamarine", "Light blue", "#7fb3cc", "Octagon", "2.87", "390", "122000"],
  [beryls, "Emerald", "Green", "#23754f", "Octagon", "0.84", "620", "194500"],
  [beryls, "Heliodor", "Yellow", "#d8bc4a", "Oval", "3.12", "185", "58000"],
  [beryls, "Morganite", "Peach", "#e0a58c", "Cushion", "2.45", "260", "81500"],
  [moonstones, "Moonstone", "Blue sheen", "#a9bdd6", "Cabochon", "5.25", "160", "50000"],
  [moonstones, "Moonstone", "White", "#cfd4da", "Cabochon", "3.80", "85", "26500"],
  [moonstones, "Moonstone", "Peach", "#d9b59b", "Cabochon", null, "70", "22000"],
  [moonstones, "Moonstone", "Grey", "#8d949e", "Cabochon", "6.10", "110", "34500"],
];

/** Published, available stones that fill the list to more than one page. */
const moreGems = rows.map(
  ([category, type, colour, picture, shape, carats, priceUsd, priceLkr], index): Fixture => {
    const reference = `VG-${String(gems.length + index + 1).padStart(3, "0")}`;
    const name = `Demo ${colour} ${type}`;
    return {
      pictures: [picture],
      // Every eighth stone has a report. The rest have none.
      report: index % 8 === 0,
      gem: {
        reference,
        slug: suggestSlug(name, reference),
        name,
        category,
        type,
        colour,
        shape,
        carats,
        featured: index % 9 === 0,
        ...(index % 8 === 0 && {
          lab: "Demo Laboratory",
          reportNumber: `DEMO-${reference.slice(3)}`,
        }),
        priceUsd,
        priceLkr,
      },
    };
  },
);

/** Pictures for pages, by their place in this list. */
export const scenes = [
  { name: "stones", alt: "Sample drawing of four cut stones" },
  { name: "hills", alt: "Sample drawing of hill country at sunrise" },
  { name: "bench", alt: "Sample drawing of a stone under a magnifying glass" },
] as const;

/** Restores the seven core records that the tests build on. */
export const seedDemoData = () => seed(categories, gems);

/**
 * The core records and enough others to browse: 32 stones in 5 categories, and
 * pictures that can be tried on the pages of the site. `samples.ts` adds more.
 */
export async function seedDemoCatalogue(
  extraCategories: CategoryFixture[] = [],
  extraGems: Fixture[] = [],
  open = openDisposableDatabase,
) {
  const count = await seed(
    [...categories, ...moreCategories, ...extraCategories],
    [...gems, ...moreGems, ...extraGems],
    open,
  );
  const drawn = scenes.map(async ({ name, alt }, index) => ({
    _id: id(0x30, index + 1),
    kind: "photo" as const,
    state: "approved" as const,
    file: await standInScene(name),
    fileName: `sample-${name}.jpg`,
    alt,
  }));
  await putAssets(await Promise.all(drawn));
  return count;
}

/**
 * Restores the given demo records. Other records are left alone. `open` refuses every
 * database that is not meant for samples: a local one, unless `trial-database.ts` says
 * otherwise.
 */
async function seed(
  categories: CategoryFixture[],
  gems: Fixture[],
  open = openDisposableDatabase,
): Promise<number> {
  await open();
  await createIndexes();

  await putAll(
    Category,
    categories.map(({ _id, ...category }, index) => {
      const input = { description: null, active: true, ...category, order: index };
      return { _id, ...categoryInputSchema.parse(input) };
    }),
  );

  const assets: StandIn[] = [];
  // Drawing takes most of the time, so the stones are made side by side.
  const records = await Promise.all(gems.map(async (fixture, index) => {
    const { name, reference: label } = fixture.gem;
    const picture = async (number: number, colour: string, state: AssetState) => {
      const _id = id(2 + number, index + 1);
      assets.push({
        _id,
        kind: "photo",
        state,
        file: await standInPhoto(colour, `${label}, view ${number + 1}`, {
          shape: fixture.gem.shape as StandInShape | undefined,
          view: number,
          star: fixture.gem.type === "Star sapphire",
        }),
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
      assets.push({
        _id: reportAsset,
        kind: "certificate",
        state: fixture.reportState ?? "approved",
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
    const seen = publication !== "draft" && !fixture.neverPublished;
    return {
      _id: id(3, index + 1),
      reference,
      ...toGemFields(rest),
      publication,
      stock: fixture.stock ?? "available",
      publishedAt: seen ? day(index + 1) : null,
    };
  }));
  await putAssets(assets);
  await putAll(Gem, records);
  return gems.length;
}

/** Deletes the whole local database. */
export async function resetDatabase(): Promise<void> {
  await openDisposableDatabase();
  await mongoose.connection.dropDatabase();
}

type StandIn = Pick<AssetRecord, "kind" | "state" | "fileName" | "alt"> &
  Partial<Pick<AssetRecord, "problem" | "createdAt" | "updatedAt">> & {
    _id: string;
    file: Buffer;
    type?: "jpeg" | "png" | "webp" | "pdf";
    /** The listing it was uploaded for, and the photograph it takes over from. */
    gem?: string;
    replaces?: string;
  };

/** Stores stand-ins as uploads would. */
export async function putAssets(standIns: StandIn[]) {
  const files: [key: string, body: Buffer, contentType: string][] = [];
  const records = await Promise.all(standIns.map(async ({ file, type = "jpeg", ...record }) => {
    const { _id, kind, state } = record;
    const contentType = type === "pdf" ? "application/pdf" : `image/${type}`;
    // Null for a PDF, which only the administrator may open.
    const copy = await inspectFile(file, kind, contentType);
    const storageKey = `originals/${_id}.${type === "jpeg" ? "jpg" : type}`;
    const cleanKey = copy && `clean/${_id}.jpg`;
    files.push([storageKey, file, contentType]);
    if (copy) files.push([`clean/${_id}.jpg`, copy.body, "image/jpeg"]);
    return {
      ...record,
      storageKey,
      cleanKey,
      publicKey: kind === "photo" && state === "approved" ? `${_id}-demo` : null,
      contentType,
      sizeBytes: file.length,
      width: copy?.width ?? null,
      height: copy?.height ?? null,
      reviewedAt: state === "quarantined" ? null : (record.updatedAt ?? day(1)),
    };
  }));
  // The names go first. After an interruption `pnpm db:trial clear` still finds each file.
  await putAll(Asset, records);
  await sideBySide(files, (file) => storeFile(...file));
}

/** Puts a file in place, unless exactly this one is there already. */
export async function storeFile(key: string, body: Buffer, contentType: string) {
  const stored = await readFile(key);
  if (stored?.equals(body)) return;
  // Writing never changes a file that exists in a local database.
  if (stored) await removeFile(key);
  await writeFile(key, body, contentType);
}

/** Sixteen at a time: quick on the network, and below the 20 requests a second that Vercel Blob allows. */
export async function sideBySide<T>(items: T[], work: (item: T) => Promise<unknown>) {
  const waiting = items.values();
  await Promise.all(
    Array.from({ length: 16 }, async () => {
      for (const item of waiting) await work(item);
    }),
  );
}

async function openDisposableDatabase() {
  const uri = process.env.MONGODB_URI;
  assertDisposableDatabase(uri);
  await connectDatabase();
  // The connection may have been opened earlier with a different address.
  const { host, port, name } = mongoose.connection;
  assertDisposableDatabase(`mongodb://${host}:${port}/${name}`);
}

export const day = (date: number) => new Date(Date.UTC(2026, 0, date));

/** Checks each record as the site would, and puts them in place of earlier copies. */
export async function putAll<T>(model: Model<T>, records: Record<string, unknown>[]) {
  const times = model.schema.path("createdAt") && { createdAt: day(1), updatedAt: day(1) };
  const documents = records.map((record) => new model({ ...times, ...record }));
  for (const document of documents) await document.validate();
  if (!documents.length) return;
  // Together, because each separate write to a database on the network takes a while.
  await model.collection.bulkWrite(
    documents.map((document) => ({
      replaceOne: {
        filter: { _id: document._id as never },
        replacement: document.toObject() as never,
        upsert: true,
      },
    })),
  );
}
