import "server-only";
import { auth } from "@clerk/nextjs/server";

/** What the guard needs to know, whichever provider supplies it. */
export type ProviderSession = {
  userId: string;
  secondFactorVerified: boolean;
  /** Someone at the provider is acting as this user. */
  impersonated: boolean;
};

/**
 * The verified session of this request, or null. Clerk reports expired
 * sessions, and those still waiting for MFA setup, as signed out.
 */
export async function readSession(): Promise<ProviderSession | null> {
  const { userId, factorVerificationAge, actor } = await auth();
  if (!userId) return null;
  return {
    userId,
    // Minutes since each factor was checked; -1 means never.
    secondFactorVerified: (factorVerificationAge?.[1] ?? -1) >= 0,
    impersonated: Boolean(actor),
  };
}
