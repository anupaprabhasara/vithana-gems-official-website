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
