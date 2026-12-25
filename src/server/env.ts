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

const adminSchema = z.object({
  ADMIN_PASSWORD_HASH: z.string().regex(/^scrypt:[\w-]{22}:[\w-]{43}$/),
  ADMIN_TOTP_SECRET: z.string().regex(/^[A-Z2-7]{32}$/),
});

export type AdminCredentials = { passwordHash: string; totpSecret: string };

/** What `pnpm admin:setup` printed, or null unless both values are set. */
export function adminCredentials(): AdminCredentials | null {
  const result = adminSchema.safeParse(process.env);
  return result.success
    ? {
        passwordHash: result.data.ADMIN_PASSWORD_HASH,
        totpSecret: result.data.ADMIN_TOTP_SECRET,
      }
    : null;
}

/** The key of the private file store, or null when it is missing or malformed. */
export function blobToken(): string | null {
  const token = process.env.BLOB_PRIVATE_READ_WRITE_TOKEN ?? "";
  return /^vercel_blob_rw_[A-Za-z0-9]+_[A-Za-z0-9]+$/.test(token) ? token : null;
}

export function usesLocalDatabase(): boolean {
  const uri = process.env.MONGODB_URI ?? "";
  return (
    URL.canParse(uri) &&
    ["127.0.0.1", "localhost", "[::1]"].includes(new URL(uri).hostname)
  );
}
