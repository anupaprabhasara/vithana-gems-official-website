import "server-only";
import { z } from "zod";

// Each operation validates only the variables it needs, when it needs them.
// A missing database therefore never stops an install, a build or a static page.

const databaseSchema = z.object({
  MONGODB_URI: z.string().regex(/^mongodb(\+srv)?:\/\/[^/\s]+/),
});

export function databaseUri(): string {
  const result = databaseSchema.safeParse(process.env);
  if (!result.success) {
    // Never include the value: it contains the database password.
    throw new Error(
      "MONGODB_URI is missing or is not a MongoDB address. See README.md.",
    );
  }
  return result.data.MONGODB_URI;
}

const adminAuthSchema = z.object({
  NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: z.string().regex(/^pk_(test|live)_./),
  CLERK_SECRET_KEY: z.string().regex(/^sk_(test|live)_./),
  CLERK_ADMIN_USER_ID: z.string().regex(/^user_[A-Za-z0-9]+$/),
});

/** The administrator's Clerk ID, or null unless sign-in is fully set up. */
export function configuredAdminId(): string | null {
  const result = adminAuthSchema.safeParse(process.env);
  return result.success ? result.data.CLERK_ADMIN_USER_ID : null;
}

const blobToken = z.string().regex(/^vercel_blob_rw_[A-Za-z0-9]+_[A-Za-z0-9]+$/);
const blobSchema = z
  .object({
    BLOB_PRIVATE_READ_WRITE_TOKEN: blobToken,
    BLOB_PUBLIC_READ_WRITE_TOKEN: blobToken,
  })
  // One store for both would put originals beside public files.
  .refine(
    (tokens) =>
      blobStoreId(tokens.BLOB_PRIVATE_READ_WRITE_TOKEN) !==
      blobStoreId(tokens.BLOB_PUBLIC_READ_WRITE_TOKEN),
  );

/** Undefined for a malformed key, which the pattern above refuses anyway. */
const blobStoreId = (token: string) => token.split("_")[3]?.toLowerCase();

/** The keys of the two file stores, or null unless both are set up. */
export function blobTokens() {
  const result = blobSchema.safeParse(process.env);
  return result.success
    ? {
        private: result.data.BLOB_PRIVATE_READ_WRITE_TOKEN,
        public: result.data.BLOB_PUBLIC_READ_WRITE_TOKEN,
      }
    : null;
}

/**
 * Files may be kept on this computer only while developing against a database
 * on this computer, so shared records can never point to local files.
 */
export function localMediaAllowed(): boolean {
  if (process.env.NODE_ENV === "production" || process.env.VERCEL) return false;
  const uri = process.env.MONGODB_URI ?? "";
  return (
    URL.canParse(uri) &&
    ["127.0.0.1", "localhost", "[::1]"].includes(new URL(uri).hostname)
  );
}
