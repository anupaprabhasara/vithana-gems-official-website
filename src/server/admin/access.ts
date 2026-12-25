import "server-only";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { configuredAdminId } from "../env";
import { readSession } from "./session";

export type AdminAccess =
  | "admin"
  | "unconfigured"
  | "signed-out"
  | "forbidden"
  | "second-factor-missing";

export class AdminAccessError extends Error {
  constructor(readonly reason: Exclude<AdminAccess, "admin">) {
    super(`Administrator access refused: ${reason}`);
    this.name = "AdminAccessError";
  }
}

export async function getAdminAccess(): Promise<AdminAccess> {
  const adminId = configuredAdminId();
  if (!adminId) return "unconfigured";
  const session = await readSession();
  if (!session) return "signed-out";
  if (session.userId !== adminId || session.impersonated) return "forbidden";
  return session.secondFactorVerified ? "admin" : "second-factor-missing";
}

/**
 * The first line of every administrator operation, server action, route
 * handler and upload grant. Throws unless the one administrator is signed in.
 */
export async function requireAdmin(): Promise<void> {
  const access = await getAdminAccess();
  if (access !== "admin") throw new AdminAccessError(access);
  // Private data must never be read ahead of a real request.
  await io();
}

/** For pages and layouts: the sign-in page explains every refusal. */
export async function requireAdminPage(): Promise<void> {
  if ((await getAdminAccess()) !== "admin") redirect("/admin/sign-in");
  await io();
}
