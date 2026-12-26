import sharp from "sharp";
import { expect, test } from "vitest";
import { uploadRequestSchema } from "@/lib/media";
import { detectType, inspectFile } from "@/server/media/inspect";

const image = (width = 900, height = 900, background = "#1d4f91") =>
  sharp({ create: { width, height, channels: 3, background } });
const jpeg = () => image().jpeg().toBuffer();
const pdf = (body = "") => Buffer.from(`%PDF-1.7\n${body}\n%%EOF\n`);

test("the type comes from the contents, not the label", async () => {
  expect(detectType(await jpeg())).toBe("image/jpeg");
  expect(detectType(await image().png().toBuffer())).toBe("image/png");
  expect(detectType(await image().webp().toBuffer())).toBe("image/webp");
  expect(detectType(pdf())).toBe("application/pdf");
  for (const text of ["<svg/>", "<html>", "GIF89a", "MZ", ""]) {
    expect(detectType(Buffer.from(text))).toBeNull();
  }
});

test("unsuitable files are refused with a reason", async () => {
  const good = await jpeg();
  const animated = await sharp(
    Buffer.concat([Buffer.alloc(900 * 900 * 3, 10), Buffer.alloc(900 * 900 * 3, 200)]),
    { raw: { width: 900, height: 1800, channels: 3, pageHeight: 900 } },
  )
    .webp()
    .toBuffer();
  for (const [file, kind, type, reason] of [
    [Buffer.from("<svg onload='x'/>"), "photo", "image/png", "not of an accepted type"],
    [good, "photo", "image/png", "do not match"],
    [good.subarray(0, good.length / 2), "photo", "image/jpeg", "damaged"],
    [await image(799, 2000).jpeg().toBuffer(), "photo", "image/jpeg", "at least 800"],
    [await image().toColourspace("cmyk").jpeg().toBuffer(), "photo", "image/jpeg", "RGB"],
    [await image(8100, 8000).png().toBuffer(), "photo", "image/png", "64 megapixels"],
    [animated, "photo", "image/webp", "Animated"],
    [pdf(), "photo", "application/pdf", "not of an accepted type"],
    [pdf(), "certificate", "application/pdf", "not of an accepted type"],
    [pdf("/JavaScript (x)"), "document", "application/pdf", "scripts"],
    // The same word, with letters written as numbers.
    [pdf("/J#61vaScript (x)"), "document", "application/pdf", "scripts"],
    [pdf("/Encrypt 5 0 R"), "document", "application/pdf", "locked"],
    [Buffer.from("%PDF-1.7 cut"), "document", "application/pdf", "incomplete"],
  ] as const) {
    await expect(inspectFile(file, kind, type), reason).rejects.toThrow(reason);
  }
  expect(await inspectFile(pdf(), "document", "application/pdf")).toBeNull();
});

test("the cleaned copy loses location data and anything appended", async () => {
  const original = Buffer.concat([
    await image(3000, 1500)
      .withExif({ IFD0: { Artist: "SECRET" }, IFD3: { GPSLatitudeRef: "N" } })
      .withXmp("<x:xmpmeta xmlns:x='adobe:ns:meta/'>SECRET</x:xmpmeta>")
      .jpeg()
      .toBuffer(),
    Buffer.from("SECRET-TRAILER"),
  ]);
  expect((await sharp(original).metadata()).exif).toBeDefined();
  const copy = (await inspectFile(original, "photo", "image/jpeg"))!;
  expect([copy.width, copy.height]).toEqual([2560, 1280]);
  const { exif, xmp, iptc } = await sharp(copy.body).metadata();
  expect([exif, xmp, iptc]).toEqual([undefined, undefined, undefined]);
  expect(copy.body.includes("SECRET")).toBe(false);
});

test("a sideways photograph is turned upright", async () => {
  const file = await image(1000, 900).jpeg().withMetadata({ orientation: 6 }).toBuffer();
  expect(await inspectFile(file, "photo", "image/jpeg")).toMatchObject({
    width: 900,
    height: 1000,
  });
});

test("colour and its profile survive cleaning", async () => {
  // A saturated blue stored in the wider Display P3 space.
  const file = await image(900, 900, "#1030d0").withIccProfile("p3").png().toBuffer();
  const copy = (await inspectFile(file, "photo", "image/png"))!;
  const [before, after] = [await sharp(file).metadata(), await sharp(copy.body).metadata()];
  expect(after.icc).toEqual(before.icc);
  expect(after.chromaSubsampling).toBe("4:4:4");
  // Compared as numbers in the same space, without converting either.
  const pixel = async (data: Buffer) =>
    (await sharp(data, { ignoreIcc: true }).extract({ left: 450, top: 450, width: 1, height: 1 }).removeAlpha().raw().toBuffer());
  const [a, b] = [await pixel(file), await pixel(copy.body)];
  for (const channel of [0, 1, 2]) expect(Math.abs(a[channel] - b[channel])).toBeLessThanOrEqual(3);
});

test("upload requests are limited by kind, type and size", () => {
  const request = {
    kind: "photo",
    fileName: "stone.jpg",
    type: "image/jpeg",
    size: 1000,
    gem: null,
    replaces: null,
  };
  const accepts = (change: object) =>
    uploadRequestSchema.safeParse({ ...request, ...change }).success;
  expect(accepts({})).toBe(true);
  expect(accepts({ size: 25 * 1024 * 1024 })).toBe(true);
  for (const change of [
    { size: 0 },
    { size: 25 * 1024 * 1024 + 1 },
    { type: "image/svg+xml" },
    { type: "application/pdf" },
    { kind: "certificate", type: "application/pdf" },
    { kind: "other" },
    { gem: "../x" },
    { replaces: "a".repeat(24) },
    { storageKey: "originals/chosen.jpg" },
  ]) {
    expect(accepts(change), JSON.stringify(change)).toBe(false);
  }
  expect(accepts({ kind: "document", type: "application/pdf" })).toBe(true);
});
