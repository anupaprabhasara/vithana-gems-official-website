import { readdirSync, readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import sharp, { type Sharp } from "sharp";
import { expect, test } from "vitest";
import { Logo } from "@/components/site/logo";
import { standInPhoto, standInScene } from "../../scripts/stand-ins";

const folder = "docs/vithana/logos";
const outlinesOf = (svg: string) => [...svg.matchAll(/ d="([^"]+)"/g)].map((match) => match[1]);

test("each logo proposal has every version, in the brand's colours and without outside parts", () => {
  const files = readdirSync(folder).filter((name) => name.endsWith(".svg"));
  const expected = ["1-setting", "2-cut", "3-star"].flatMap((proposal) =>
    ["horizontal", "symbol"].flatMap((version) =>
      ["navy", "white"].map((tone) => `${proposal}-${version}-${tone}.svg`),
    ),
  );
  expect(files.sort()).toEqual(expected.sort());
  for (const file of files) {
    const svg = readFileSync(`${folder}/${file}`, "utf8");
    const main = file.endsWith("navy.svg") ? "#0b1d36" : "#ffffff";
    expect(new Set(svg.match(/#[\da-f]{3,8}\b/gi)), file).toEqual(new Set([main, "#c4a15a"]));
    expect(svg.replace('xmlns="http://www.w3.org/2000/svg"', ""), file).not.toMatch(
      /https?:|href|url\(|<(text|image|style|script)/,
    );
  }
});

test("the site draws the approved logo and says the name in words", () => {
  const html = renderToStaticMarkup(Logo());
  const file = readFileSync(`${folder}/1-setting-horizontal-white.svg`, "utf8");
  expect(outlinesOf(html)).toEqual(outlinesOf(file));
  expect(html).toContain(file.match(/viewBox="[^"]+"/)![0]);
  expect(html.replace(/<svg.*<\/svg>/, "").replace(/<[^>]+>/g, "")).toBe("Vithana Gems");
});

/** How far two pictures of the same size are apart, from 0 to 255. */
async function apart(one: Sharp, other: Sharp) {
  const [a, b] = await Promise.all(
    [one, other].map((picture) => picture.flatten({ background: navy }).raw().toBuffer()),
  );
  expect(a.length).toBe(b.length);
  return a.reduce((sum, value, index) => sum + Math.abs(value - b[index]), 0) / a.length;
}

const navy = "#0b1d36";
const symbol = readFileSync(`${folder}/1-setting-symbol-white.svg`, "utf8");

test.each([
  ["src/app/icon.png", 192],
  ["src/app/apple-icon.png", 180],
])("%s shows the approved symbol", async (file, size) => {
  const drawn = sharp(Buffer.from(symbol)).resize(size, size);
  expect(await apart(sharp(file), drawn)).toBeLessThan(2);
});

test("the browser tab has the approved symbol in three sizes", async () => {
  // Without part of its margin, so that it can be read when it is small.
  const close = Buffer.from(symbol.replace("0 0 800 800", "50 50 700 700"));
  const ico = readFileSync("src/app/favicon.ico");
  const sizes = [];
  for (let entry = 6; entry < 6 + 16 * ico.readUInt16LE(4); entry += 16) {
    const start = ico.readUInt32LE(entry + 12);
    const picture = sharp(ico.subarray(start, start + ico.readUInt32LE(entry + 8)));
    const { width } = await picture.metadata();
    expect(await apart(picture, sharp(close).resize(width, width)), `${width}`).toBeLessThan(2);
    sizes.push(width);
  }
  expect(sizes).toEqual([48, 32, 16]);
});

test("the sharing picture shows the approved logo", async () => {
  const picture = sharp("public/share.png");
  expect(await picture.metadata()).toMatchObject({ width: 1200, height: 630 });
  const logo = sharp(`${folder}/1-setting-horizontal-white.svg`).resize({ width: 976 });
  const { width, height } = (await logo.toBuffer({ resolveWithObject: true })).info;
  const place = { left: 112, top: 253 - Math.round(height / 2), width, height };
  expect(await apart(picture.extract(place), logo)).toBeLessThan(4);
});

test("sample pictures are large enough to upload and differ by cut and side", async () => {
  const shapes = ["Oval", "Round", "Cushion", "Pear", "Octagon", "Cabochon"] as const;
  const pictures = await Promise.all(
    shapes.flatMap((shape) =>
      [0, 1, 2].map((view) => standInPhoto("#27579d", "VG-001", { shape, view })),
    ),
  );
  pictures.push(...(await Promise.all((["stones", "hills", "bench"] as const).map(standInScene))));
  expect(new Set(pictures.map((picture) => picture.toString("base64"))).size).toBe(21);
  for (const picture of pictures) {
    const { width, height, format } = await sharp(picture).metadata();
    expect([format, Math.min(width, height)]).toEqual(["jpeg", 1200]);
  }
});
