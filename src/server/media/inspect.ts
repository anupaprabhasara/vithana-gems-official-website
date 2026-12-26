import "server-only";
import sharp from "sharp";
import {
  MAX_PIXELS,
  mediaRules,
  type AssetKind,
  type FileType,
} from "@/lib/media";

/** The file itself is at fault. The message is shown to the administrator. */
export class FileRefusedError extends Error {}

/** Reads the type from the first bytes, whatever the name or label says. */
export function detectType(file: Buffer): FileType | null {
  const starts = (...bytes: number[]) =>
    bytes.every((byte, index) => file[index] === byte);
  const text = (from: number, to: number) => file.toString("latin1", from, to);
  if (starts(0xff, 0xd8, 0xff)) return "image/jpeg";
  if (starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "image/png";
  if (text(0, 4) === "RIFF" && text(8, 12) === "WEBP") return "image/webp";
  if (text(0, 5) === "%PDF-") return "application/pdf";
  return null;
}

export type CleanCopy = { body: Buffer; width: number; height: number };

/**
 * Checks a file and returns the copy that may be shown, or null for a private
 * document. This is not a virus scan, and nothing may present it as one.
 */
export async function inspectFile(
  file: Buffer,
  kind: AssetKind,
  declared: string,
): Promise<CleanCopy | null> {
  const type = detectType(file);
  if (!type || !mediaRules[kind].types.includes(type)) {
    throw new FileRefusedError("The file is not of an accepted type.");
  }
  if (type !== declared) {
    throw new FileRefusedError("The contents do not match the file type.");
  }
  if (type === "application/pdf") {
    checkPdf(file);
    return null;
  }
  const copy = await cleanImage(file, kind);
  return kind === "document" ? null : copy;
}

function checkPdf(file: Buffer) {
  // A PDF may write any letter of a name as its number: "/J#53" is "/JS".
  const text = file
    .toString("latin1")
    .replace(/#([0-9a-f]{2})/gi, (_, code: string) => String.fromCharCode(parseInt(code, 16)));
  if (!text.slice(-2048).includes("%%EOF")) {
    throw new FileRefusedError("The PDF is incomplete.");
  }
  if (/\/(JavaScript|JS|Launch|EmbeddedFile|RichMedia|Encrypt)\b/.test(text)) {
    throw new FileRefusedError(
      "The PDF is locked or holds scripts or attachments. Export a plain copy.",
    );
  }
}

/**
 * Draws the image again, which leaves behind location, camera and author data
 * and anything hidden after the picture. The colour profile is kept, and
 * colour is stored at full resolution, because a gem's hue is what is sold.
 */
async function cleanImage(file: Buffer, kind: AssetKind): Promise<CleanCopy> {
  const { minSide, copySide } = mediaRules[kind];
  let image;
  try {
    image = sharp(file, { limitInputPixels: MAX_PIXELS });
    const { width, height, space, pages = 1 } = await image.metadata();
    if (width * height > MAX_PIXELS) {
      throw new FileRefusedError("The image has more than 64 megapixels.");
    }
    if (Math.min(width, height) < minSide) {
      throw new FileRefusedError(
        `The shorter side must be at least ${minSide} pixels. This image is ${width} by ${height}.`,
      );
    }
    if (pages > 1) throw new FileRefusedError("Animated images are not accepted.");
    if (!["srgb", "rgb", "rgb16", "b-w", "grey16"].includes(space)) {
      throw new FileRefusedError("Save the image in RGB colour and upload it again.");
    }
    const side = copySide || undefined;
    const { data, info } = await image
      .autoOrient()
      .resize({ width: side, height: side, fit: "inside", withoutEnlargement: true })
      .flatten({ background: "#ffffff" })
      .keepIccProfile()
      .jpeg({ quality: 92, chromaSubsampling: "4:4:4" })
      .toBuffer({ resolveWithObject: true });
    return { body: data, width: info.width, height: info.height };
  } catch (error) {
    if (error instanceof FileRefusedError) throw error;
    if (/pixel limit/i.test(String(error))) {
      throw new FileRefusedError("The image has more than 64 megapixels.");
    }
    throw new FileRefusedError("The image is damaged or incomplete.");
  }
}

/** A small preview for the administrator's lists. */
export const thumbnail = (file: Buffer) =>
  sharp(file)
    .resize({ width: 480, height: 480, fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 80 })
    .toBuffer();
