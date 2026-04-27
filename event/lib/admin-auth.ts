import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

const COOKIE = "bloom_admin";
const MAX_AGE = 60 * 60 * 8; // 8 hours

function secret(): string {
  const passcode = process.env.ADMIN_PASSCODE;
  if (!passcode) throw new Error("ADMIN_PASSCODE missing");
  return passcode;
}

function sign(value: string): string {
  return createHmac("sha256", secret()).update(value).digest("hex");
}

export function makeSession(): { value: string; sig: string } {
  const value = String(Date.now());
  return { value, sig: sign(value) };
}

export function verifyToken(raw: string | undefined): boolean {
  if (!raw) return false;
  const [value, sig] = raw.split(".");
  if (!value || !sig) return false;
  const expected = sign(value);
  if (expected.length !== sig.length) return false;
  if (!timingSafeEqual(Buffer.from(expected), Buffer.from(sig))) return false;
  const ts = Number(value);
  if (!Number.isFinite(ts)) return false;
  if (Date.now() - ts > MAX_AGE * 1000) return false;
  return true;
}

export function checkPasscode(input: string): boolean {
  const expected = secret();
  if (expected.length !== input.length) return false;
  return timingSafeEqual(Buffer.from(expected), Buffer.from(input));
}

export async function setAdminCookie(): Promise<void> {
  const { value, sig } = makeSession();
  const c = await cookies();
  c.set(COOKIE, `${value}.${sig}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/bloom-evolve",
    maxAge: MAX_AGE,
  });
}

export async function clearAdminCookie(): Promise<void> {
  const c = await cookies();
  c.delete(COOKIE);
}

export async function isAdmin(): Promise<boolean> {
  const c = await cookies();
  return verifyToken(c.get(COOKIE)?.value);
}
