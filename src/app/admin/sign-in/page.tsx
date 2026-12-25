import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SignInForm } from "@/components/admin/sign-in-form";
import { Wordmark } from "@/components/site/wordmark";
import { Notice } from "@/components/ui/feedback";
import { getAdminAccess } from "@/server/admin/access";

export const metadata: Metadata = { title: "Sign in" };
export const instant = false;

export default async function SignInPage() {
  const access = await getAdminAccess();
  if (access === "admin") redirect("/admin");
  return (
    <>
      <header className="surface-navy border-b border-gold/60">
        <div className="shell py-3 text-center">
          <Wordmark />
        </div>
      </header>
      <main className="shell flex max-w-xl flex-col items-start gap-6 py-12">
        <h1 className="text-4xl font-medium sm:text-5xl">
          Administrator sign-in
        </h1>
        {access === "unconfigured" ? (
          <Notice tone="error" title="Sign-in is not available">
            Administrator access has not been set up on this site.
          </Notice>
        ) : (
          <SignInForm />
        )}
      </main>
    </>
  );
}
