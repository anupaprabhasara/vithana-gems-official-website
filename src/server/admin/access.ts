import "server-only";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { adminCredentials } from "../env";
import { hasSession } from "./session";

export type AdminAccess = "admin" | "unconfigured" | "signed-out";

export class AdminAccessError extends Error {
  constructor(readonly reason: Exclude<AdminAccess, "admin">) {
    super(`Administrator access refused: ${reason}`);
    this.name = "AdminAccessError";
  }
}

export async function getAdminAccess(): Promise<AdminAccess> {
  // Nothing may be decided, and nothing private read, ahead of a real request.
  // This covers the session check itself and everything after the guard.
  await io();
  const credentials = adminCredentials();
  if (!credentials) return "unconfigured";
  return (await hasSession(credentials)) ? "admin" : "signed-out";
}

/**
 * The first line of every administrator operation, server action and route
 * handler. Throws unless the one administrator is signed in.
 */
export async function requireAdmin(): Promise<void> {
  const access = await getAdminAccess();
  if (access !== "admin") throw new AdminAccessError(access);
}

/** For pages and layouts: the sign-in page explains every refusal. */
export async function requireAdminPage(): Promise<void> {
  if ((await getAdminAccess()) !== "admin") redirect("/admin/sign-in");
}
