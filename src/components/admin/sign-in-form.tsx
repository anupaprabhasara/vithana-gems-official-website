"use client";

import { useActionState } from "react";
import { signIn } from "@/app/admin/sign-in/actions";
import { buttonStyles } from "../ui/button";
import { Notice } from "../ui/feedback";
import { TextField } from "../ui/form";

export function SignInForm() {
  const [problem, submit, pending] = useActionState(signIn, "");
  return (
    <form
      action={submit}
      aria-label="Sign in"
      className="flex w-full flex-col gap-6 border border-line p-6"
    >
      {problem && <Notice tone="error" title={problem} />}
      {/* Lets a password manager file the password under a name. */}
      <input hidden readOnly name="username" autoComplete="username" value="administrator" />
      <TextField
        required
        label="Password"
        name="password"
        type="password"
        autoComplete="current-password"
      />
      <TextField
        required
        label="Authenticator code"
        hint="The six digits shown in your authenticator app."
        name="code"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={7}
      />
      <button type="submit" disabled={pending} className={buttonStyles.primary}>
        {pending ? "Signing in" : "Sign in"}
      </button>
    </form>
  );
}
