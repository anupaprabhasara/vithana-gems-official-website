import { z } from "zod";
import "./zod-in-browser";
import { objectIdSchema } from "./gem-input";

export const assetKinds = ["photo", "certificate", "document"] as const;
export type AssetKind = (typeof assetKinds)[number];

export const assetStates = [
  /** An upload was allowed, but no checked file has arrived. */
  "pending",
  /** The file passed its checks and waits for the owner's decision. */
  "quarantined",
  "approved",
  "rejected",
  "withdrawn",
  /** Being removed by the reviewed clean-up. */
  "deleting",
] as const;
export type AssetState = (typeof assetStates)[number];

const IMAGES = ["image/jpeg", "image/png", "image/webp"] as const;
export const fileTypes = [...IMAGES, "application/pdf"] as const;
export type FileType = (typeof fileTypes)[number];

const MB = 1024 * 1024;

/** The limits shown to the administrator and enforced on the server. */
export const mediaRules: Record<
  AssetKind,
  {
    label: string;
    hint: string;
    types: readonly FileType[];
    maxBytes: number;
    /** Shortest side of an image, in pixels. */
    minSide: number;
    /** Longest side of the cleaned copy, in pixels. */
    copySide: number;
  }
> = {
  photo: {
    label: "Photograph",
    hint: "JPEG, PNG or WebP, up to 25 MB, and at least 800 pixels on the shorter side.",
    types: IMAGES,
    maxBytes: 25 * MB,
    minSide: 800,
    copySide: 2560,
  },
  certificate: {
    label: "Report for visitors",
    hint: "JPEG, PNG or WebP, up to 25 MB, and at least 800 pixels on the shorter side. Cover names, addresses and other personal details in the image before uploading it.",
    types: IMAGES,
    maxBytes: 25 * MB,
    minSide: 800,
    copySide: 3200,
  },
  document: {
    label: "Original report (private)",
    hint: "PDF, JPEG, PNG or WebP, up to 25 MB. Visitors can never open this file.",
    types: fileTypes,
    maxBytes: 25 * MB,
    minSide: 1,
    copySide: 0,
  },
};

/** 64 megapixels covers full-frame cameras and bounds the memory used. */
export const MAX_PIXELS = 64_000_000;
export const MAX_GALLERY = 30;
/** Uploads that may be open at once. */
export const MAX_PENDING = 60;
/**
 * Bytes per request and per record while files live in the local database.
 * Next.js reads no more than 10 MB of a request when a proxy is in use.
 */
export const UPLOAD_PART = 3 * MB;
/** How long the browser may take to send one file. */
export const UPLOAD_MINUTES = 60;

export const uploadRequestSchema = z
  .strictObject({
    kind: z.enum(assetKinds),
    fileName: z.string().trim().min(1).max(200),
    type: z.enum(fileTypes, "This file type is not accepted."),
    size: z.int().positive("This file is empty."),
    /** The listing this file is for. */
    gem: objectIdSchema.nullable(),
    /** The gallery photograph this one takes over from once approved. */
    replaces: objectIdSchema.nullable(),
  })
  .superRefine(({ kind, type, size, gem, replaces }, context) => {
    const { types, maxBytes } = mediaRules[kind];
    const refuse = (path: string, message: string) =>
      context.addIssue({ code: "custom", path: [path], message });
    if (!types.includes(type)) refuse("type", "This file type is not accepted here.");
    if (size > maxBytes) {
      refuse("size", `The file is larger than ${maxBytes / MB} MB.`);
    }
    if (replaces && (kind !== "photo" || !gem)) {
      refuse("replaces", "Only a photograph in a listing can be replaced.");
    }
  });
export type UploadRequest = z.input<typeof uploadRequestSchema>;

/** Lets the browser send one file straight to Vercel Blob, for a limited time. */
export type UploadGrant = { pathname: string; token: string };

/** What the administrator's screens receive. It names no storage location. */
export type AssetView = {
  id: string;
  kind: AssetKind;
  state: AssetState;
  revision: number;
  fileName: string;
  contentType: string;
  alt: string | null;
  sizeBytes: number | null;
  width: number | null;
  height: number | null;
  problem: string | null;
  createdAt: string;
  /** A cleaned copy exists and can be shown. */
  viewable: boolean;
  /** References of the gems, and titles of the site content, that use it. */
  usedBy: string[];
};

export function formatFileSize(bytes: number): string {
  return bytes < MB
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / MB).toFixed(1)} MB`;
}
