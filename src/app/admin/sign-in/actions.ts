"use server";

import { redirect } from "next/navigation";
import { endSession, startSession } from "@/server/admin/session";
import { logFailure } from "@/server/log";

// The only administrator actions that a visitor without a session may call.

/** Returns what to tell the visitor. A success leads to the overview. */
export async function signIn(_previous: string, form: FormData): Promise<string> {
  const text = (name: string) => String(form.get(name) ?? "").slice(0, 200);
  let result;
  try {
    result = await startSession(text("password").trim(), text("code").replace(/\s/g, ""));
  } catch (error) {
    logFailure("Sign-in failed.", error);
    return "Sign-in is not possible right now. Please try again.";
  }
  if (result === "signed-in") redirect("/admin");
  return result === "too-many"
    ? "Too many attempts. Please try again in an hour."
    : "The password or code is not correct. Each code works only once.";
}

export async function signOut(): Promise<void> {
  await endSession();
}
