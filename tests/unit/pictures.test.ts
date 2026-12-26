import { readdirSync, readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import sharp from "sharp";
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

test("the site draws the recommended proposal and says the name in words", () => {
  const html = renderToStaticMarkup(Logo());
  const file = readFileSync(`${folder}/1-setting-horizontal-white.svg`, "utf8");
  expect(outlinesOf(html)).toEqual(outlinesOf(file));
  expect(html).toContain(file.match(/viewBox="[^"]+"/)![0]);
  expect(html.replace(/<svg.*<\/svg>/, "").replace(/<[^>]+>/g, "")).toBe("Vithana Gems");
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
