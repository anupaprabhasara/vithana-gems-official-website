"use client";

import { ClerkProvider, SignIn, useAuth, UserButton } from "@clerk/nextjs";
import type { ReactNode } from "react";
import { buttonStyles } from "../ui/button";

const SIGN_IN = "/admin/sign-in";

/** Wraps admin pages only: visitors never load the sign-in provider. */
export function AuthProvider({ children }: { children: ReactNode }) {
  return (
    <ClerkProvider
      signInUrl={SIGN_IN}
      afterSignOutUrl={SIGN_IN}
      appearance={{
        variables: {
          colorPrimary: "#0b1d36",
          borderRadius: "0",
          fontFamily: "inherit",
        },
        // Nobody can register here, so the sign-up prompt is left out.
        elements: {
          footerAction: { display: "none" },
          cardBox: { boxShadow: "none", border: "1px solid #d5dae2" },
        },
      }}
    >
      {children}
    </ClerkProvider>
  );
}

/** Includes the second factor and any setup still required. */
export function SignInForm() {
  return (
    <SignIn
      routing="path"
      path={SIGN_IN}
      withSignUp={false}
      forceRedirectUrl="/admin"
      fallback={<p role="status">Loading sign-in…</p>}
    />
  );
}

/** Password, second factor, backup codes and active devices. */
export function AccountButton() {
  return <UserButton />;
}

export function SignOutButton({ className = buttonStyles.secondary }) {
  const { isLoaded, signOut } = useAuth();
  return (
    <button
      type="button"
      disabled={!isLoaded}
      // A full page load also discards private pages held in memory.
      onClick={() => void signOut(() => window.location.replace(SIGN_IN))}
      className={className}
    >
      Sign out
    </button>
  );
}
