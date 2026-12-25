import "server-only";
import {
  createHmac,
  randomBytes,
  randomInt,
  scrypt,
  timingSafeEqual,
  type ScryptOptions,
} from "node:crypto";

// The two things the administrator proves: a password (scrypt) and a code from
// an authenticator app (TOTP, RFC 6238). Both use only Node's own crypto.

const COST: ScryptOptions = { N: 2 ** 15, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };

const derive = (password: string, salt: Buffer) =>
  new Promise<Buffer>((resolve, reject) =>
    scrypt(password.normalize("NFKC"), salt, 32, COST, (error, key) =>
      error ? reject(error) : resolve(key),
    ),
  );

/** No "$" in the result, because .env files would replace it. */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await derive(password, salt);
  return `scrypt:${salt.toString("base64url")}:${key.toString("base64url")}`;
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  const [, salt, key] = hash.split(":");
  const expected = Buffer.from(key, "base64url");
  return timingSafeEqual(await derive(password, Buffer.from(salt, "base64url")), expected);
}

const BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const pick = (symbols: string, count: number) =>
  Array.from({ length: count }, () => symbols[randomInt(symbols.length)]).join("");

/** 125 random bits, in groups that can be typed. */
export const newPassword = () =>
  Array.from({ length: 5 }, () => pick("abcdefghijkmnpqrstuvwxyz23456789", 5)).join("-");

/** 160 random bits in the form that authenticator apps accept. */
export const newTotpSecret = () => pick(BASE32, 32);

const STEP_MS = 30_000;
export const totpStep = (time: number) => Math.floor(time / STEP_MS);

export function totpCode(secret: string, step: number): string {
  const bits = Array.from(secret, (symbol) =>
    BASE32.indexOf(symbol).toString(2).padStart(5, "0"),
  ).join("");
  const key = Buffer.from(bits.match(/.{8}/g)!.map((byte) => parseInt(byte, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const digest = createHmac("sha1", key).update(counter).digest();
  const offset = digest[digest.length - 1] & 15;
  const number = digest.readUInt32BE(offset) & 0x7fffffff;
  return String(number % 1_000_000).padStart(6, "0");
}

/**
 * The 30-second step a code belongs to, or null. One step either side is
 * accepted, because a phone's clock may be slightly off.
 */
export function matchTotp(secret: string, code: string, time: number): number | null {
  if (!/^\d{6}$/.test(code)) return null;
  const now = totpStep(time);
  const steps = [now - 1, now, now + 1].filter((step) =>
    timingSafeEqual(Buffer.from(totpCode(secret, step)), Buffer.from(code)),
  );
  return steps[0] ?? null;
}
