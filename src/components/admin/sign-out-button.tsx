"use client";

import { signOut } from "@/app/admin/sign-in/actions";
import { useTask } from "./media/use-task";

export function SignOutButton({ className }: { className: string }) {
  const { pending, error, run } = useTask();
  return (
    <>
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          run(async () => {
            await signOut();
            // A full page load also discards private pages held in memory.
            window.location.replace("/admin/sign-in");
            return { ok: true };
          })
        }
        className={className}
      >
        Sign out
      </button>
      {error && <span role="alert">{error}</span>}
    </>
  );
}
