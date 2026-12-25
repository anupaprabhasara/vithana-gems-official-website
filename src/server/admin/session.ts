import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { connectDatabase } from "../database";
import { adminCredentials, type AdminCredentials } from "../env";
import { AdminSession } from "../models/admin-session";
import { senderAddress, withinHourlyLimit } from "../rate-limit";
import { matchTotp, verifyPassword } from "./credentials";

export const SESSION_COOKIE = "vithana_admin";
const SESSION_MS = 12 * 60 * 60 * 1000;
/** Attempts an hour from one network address. */
const MAX_ATTEMPTS = 10;
/** Codes tried an hour, from anywhere, by someone who knows the password. */
const MAX_CODES = 20;

const sha256 = (text: string) => createHash("sha256").update(text).digest("hex");
export const sessionId = (token: string) => sha256(token);
export const credentialsId = ({ passwordHash, totpSecret }: AdminCredentials) =>
  sha256(`${passwordHash}:${totpSecret}`);

/** Whether this request comes from the signed-in administrator. */
export async function hasSession(credentials: AdminCredentials): Promise<boolean> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return false;
  await connectDatabase();
  const session = await AdminSession.exists({
    _id: sessionId(token),
    credentials: credentialsId(credentials),
    endedAt: null,
    expiresAt: { $gt: new Date() },
  });
  return session !== null;
}

/** Checks both factors and opens a session. Never says which one was wrong. */
export async function startSession(
  password: string,
  code: string,
): Promise<"signed-in" | "wrong" | "too-many"> {
  const credentials = adminCredentials();
  if (!credentials) return "wrong";
  const request = await headers();
  const address = senderAddress({ headers: request });
  if (!(await withinHourlyLimit(`sign-in:${address}`, MAX_ATTEMPTS))) return "too-many";
  if (!(await verifyPassword(password, credentials.passwordHash))) return "wrong";
  // Counted only after the right password, so strangers cannot lock the owner out.
  if (!(await withinHourlyLimit("sign-in-code", MAX_CODES))) return "wrong";
  const totpStep = matchTotp(credentials.totpSecret, code, Date.now());
  if (totpStep === null) return "wrong";

  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_MS);
  try {
    await AdminSession.create({
      _id: sessionId(token),
      credentials: credentialsId(credentials),
      totpStep,
      expiresAt,
    });
  } catch (error) {
    // This code has already opened a session.
    if ((error as { code?: number }).code === 11000) return "wrong";
    throw error;
  }
  // Safari does not keep a secure cookie on http://localhost.
  const local = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(request.get("origin") ?? "");
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: !local,
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
  return "signed-in";
}

/** Kept until it expires, so that its authenticator code stays used. */
export async function endSession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return;
  await connectDatabase();
  await AdminSession.updateOne({ _id: sessionId(token) }, { $set: { endedAt: new Date() } });
  jar.delete(SESSION_COOKIE);
}
