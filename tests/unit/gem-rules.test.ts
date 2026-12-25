import { Types } from "mongoose";
import { expect, test } from "vitest";
import { canRequestQuote, publicationStates, stockStates } from "@/lib/gem";
import { createGemSchema, toGemFields, updateGemSchema } from "@/lib/gem-input";
import type { AssetRecord } from "@/server/models/asset";
import { Gem, type GemRecord } from "@/server/models/gem";
import { toPublicGem } from "@/server/public-gem";
import { assertDisposableDatabase, LOCAL_URI } from "../../scripts/local-database";

const show = { soldPriceDisplay: "show-last-listed" } as const;
const none = { category: null, assets: [] };

function gem(change: Partial<GemRecord> = {}): GemRecord {
  return new Gem({
    reference: "VG-900",
    slug: "test-gem",
    name: "Test gem",
    publication: "published",
    priceUsdMinor: 85_000,
    priceLkrMinor: 26_500_000,
    ...change,
  }).toObject();
}

function asset(change: Partial<AssetRecord>): AssetRecord {
  return {
    _id: new Types.ObjectId(),
    kind: "photo",
    state: "approved",
    storageKey: "private/key",
    cleanKey: "private/clean",
    publicKey: "public/key",
    fileName: "SECRET NAME.jpg",
    gem: null,
    replaces: null,
    uploadExpiresAt: null,
    problem: null,
    reviewedAt: null,
    claimedAt: null,
    publicUrl: "/photo.jpg",
    alt: null,
    contentType: "image/jpeg",
    sizeBytes: null,
    width: null,
    height: null,
    revision: 1,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...change,
  };
}

test("a quotation needs a published and available gem", () => {
  const allowed = publicationStates.flatMap((publication) =>
    stockStates
      .filter((stock) => canRequestQuote({ publication, stock }))
      .map((stock) => `${publication}/${stock}`),
  );
  expect(allowed).toEqual(["published/available"]);
});

test("only published gems have a public form, whatever their stock", () => {
  for (const publication of publicationStates) {
    for (const stock of stockStates) {
      const visible = toPublicGem(gem({ publication, stock }), none, show);
      expect(visible !== null).toBe(publication === "published");
      if (visible) expect(visible.quotable).toBe(stock === "available");
    }
  }
});

test("a hidden sold price is absent, while other prices stay", () => {
  const hide = { soldPriceDisplay: "hide" } as const;
  const listed = { USD: 85_000, LKR: 26_500_000 };
  expect(toPublicGem(gem({ stock: "sold" }), none, show)?.prices).toEqual(listed);
  expect(toPublicGem(gem({ stock: "sold" }), none, hide)?.prices).toBeNull();
  expect(toPublicGem(gem({ stock: "reserved" }), none, hide)?.prices).toEqual(listed);
});

test("favourable claims need evidence and disclosures do not", () => {
  const evidence = { note: "SECRET NOTE", asset: null };
  const claims = { origin: "Ceylon", treatment: "none", classification: "natural" } as const;
  expect(toPublicGem(gem(claims), none, show)).toMatchObject({
    origin: null,
    treatment: null,
    classification: null,
  });

  const proven = toPublicGem(
    gem({
      ...claims,
      originEvidence: evidence,
      treatmentEvidence: evidence,
      classificationEvidence: evidence,
    }),
    none,
    show,
  );
  expect(proven).toMatchObject(claims);
  expect(JSON.stringify(proven)).not.toContain("SECRET");

  expect(
    toPublicGem(gem({ treatment: "heated", classification: "synthetic" }), none, show),
  ).toMatchObject({ treatment: "heated", classification: "synthetic" });
});

test("photos and reports appear only once approved, in gallery order", () => {
  const first = asset({ publicUrl: "/first.jpg" });
  const second = asset({ publicUrl: "/second.jpg" });
  const waiting = asset({ state: "quarantined", publicUrl: "/waiting.jpg" });
  const report = asset({ kind: "certificate", publicUrl: null });
  const record = gem({
    gallery: [second._id, waiting._id, first._id],
    cover: second._id,
    lab: "Test lab",
    reportNumber: "0042",
    reportAsset: report._id,
  });

  const visible = toPublicGem(
    record,
    { category: null, assets: [first, second, waiting, report] },
    show,
  );
  expect(visible?.gallery.map((photo) => photo.url)).toEqual(["/second.jpg", "/first.jpg"]);
  expect(visible?.cover?.url).toBe("/second.jpg");
  expect(visible?.report).toEqual({ lab: "Test lab", number: "0042" });
  expect(JSON.stringify(visible)).not.toContain("private/key");

  const withdrawn = { ...report, state: "withdrawn" as const };
  expect(toPublicGem(record, { category: null, assets: [withdrawn] }, show)?.report).toBeNull();
});

test("input keeps identifiers as text and blank values as unknown", () => {
  const input = createGemSchema.parse({
    reference: " vg-007 ",
    slug: "a-gem",
    name: "A gem",
    colour: "  Royal   blue ",
    origin: "",
    carats: "1.5",
    priceUsd: "",
  });
  expect(input.reference).toBe("VG-007");
  expect(toGemFields(input)).toMatchObject({
    colour: "Royal blue",
    origin: null,
    caratMilli: 1500,
    priceUsdMinor: null,
  });
});

test("an edit contains only the supplied fields", () => {
  expect(toGemFields(updateGemSchema.parse({ priceUsd: "900" }))).toEqual({
    priceUsdMinor: 90_000,
  });
});

test("editors cannot set protected fields", () => {
  for (const change of [
    { reference: "VG-2" },
    { publication: "published" },
    { stock: "sold" },
    { revision: 9 },
    { salePrice: "1" },
    { slug: { $ne: "" } },
  ]) {
    expect(updateGemSchema.safeParse(change).success).toBe(false);
  }
});

test("seed and reset refuse anything but a local demo database", () => {
  expect(() => assertDisposableDatabase(LOCAL_URI)).not.toThrow();
  for (const uri of [
    undefined,
    "",
    "mongodb+srv://user:pass@cluster.mongodb.net/vithana_dev",
    "mongodb://db.example.com/vithana_dev",
    "mongodb://127.0.0.1,db.example.com/vithana_dev",
    "mongodb://127.0.0.1:27017/",
    "mongodb://127.0.0.1:27017/vithana",
    "mongodb://127.0.0.1:27017/vithana_production",
  ]) {
    expect(() => assertDisposableDatabase(uri), uri).toThrow("Refused");
  }
});
