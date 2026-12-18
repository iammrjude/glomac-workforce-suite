// packages/db/src/auth.ts
import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual, type ScryptOptions } from "node:crypto";
import { promisify } from "node:util";
import { SignJWT, jwtVerify } from "jose";

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number, opts?: ScryptOptions) => Promise<Buffer>;

/**
 * Password hashing with scrypt (built into Node.js, no extra package).
 * Strength: N = 2^17, r = 8, p = 1 (about 128 MB of memory per hash), the level recommended for passwords today.
 * Stored as  scrypt2$N$r$p$salt$hash. Older hashes ("scrypt$salt$hash", Node's lighter default) still work,
 * and are upgraded the next time that person signs in (see needsRehash).
 */
const N = 2 ** 17, R = 8, P = 1;
const opts = (n: number, r: number, p: number): ScryptOptions => ({ N: n, r, p, maxmem: 256 * n * r + 32 * 1024 * 1024 });

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scrypt(password, salt, 64, opts(N, R, P));
  return `scrypt2$${N}$${R}$${P}$${salt.toString("hex")}$${key.toString("hex")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = (stored ?? "").split("$");
  let key: Buffer, expected: Buffer;
  if (parts[0] === "scrypt2" && parts.length === 6) {
    const [, n, r, p, saltHex, keyHex] = parts as [string, string, string, string, string, string];
    const nn = Number(n), rr = Number(r), pp = Number(p);
    if (!(nn >= 2 ** 14 && nn <= 2 ** 20) || !(rr >= 1 && rr <= 32) || !(pp >= 1 && pp <= 4)) return false;
    expected = Buffer.from(keyHex, "hex");
    key = await scrypt(password, Buffer.from(saltHex, "hex"), expected.length || 64, opts(nn, rr, pp));
  } else if (parts[0] === "scrypt" && parts.length === 3) {
    const [, saltHex, keyHex] = parts as [string, string, string];
    expected = Buffer.from(keyHex, "hex");
    key = await scrypt(password, Buffer.from(saltHex, "hex"), 64);
  } else return false;
  return expected.length === key.length && timingSafeEqual(expected, key);
}

/**
 * Kiosk PINs: 4 digits, so a heavy hash adds no real protection (there are only 10,000 PINs; the kiosk locks after 3 wrong tries).
 * They use Node's lighter default settings so clocking in stays quick on the tablet.
 */
export async function hashPin(pin: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scrypt(pin, salt, 64);
  return `scrypt$${salt.toString("hex")}$${key.toString("hex")}`;
}

/** True when a stored hash uses older, weaker settings and should be replaced after a successful sign-in. */
export const needsRehash = (stored: string) => !(stored ?? "").startsWith(`scrypt2$${N}$${R}$${P}$`);

/** One-way hash for tokens kept in the database (password-reset links), so a leaked database can't be used to reset passwords. */
export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export function randomToken(bytes = 24): string {
  return randomBytes(bytes).toString("base64url");
}

export type SessionPayload = {
  uid: string;
  role: string;
  cid?: string; // company id (not set for Glomac console users)
  eid?: string; // employee id
  name: string;
  sv?: number; // session version: changing the password raises it, which signs out every other device
};

function secret(): Uint8Array {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("SESSION_SECRET must be set and at least 32 characters long.");
  return new TextEncoder().encode(s);
}

export async function signSession(payload: SessionPayload, hours = 12): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${hours}h`)
    .sign(secret());
}

export async function verifySession(token: string | undefined): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ["HS256"] });
    if (typeof payload.uid !== "string" || typeof payload.role !== "string") return null;
    return payload as unknown as SessionPayload;
  } catch {
    return null;
  }
}
