import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/lib/db";

export const DRIVER_SESSION_COOKIE = "tripmate_driver_session";
export const DRIVER_SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

export interface AuthenticatedDriver {
  id: string;
  phone: string;
  clean_phone: string;
  full_name: string;
  vehicle_details: string;
  is_active: boolean;
}

interface SessionPayload {
  driverId: string;
  exp: number;
}

function getAuthSecret(): string {
  return (
    process.env.AUTH_SECRET ||
    process.env.JWT_SECRET ||
    "tripmate-kl-driver-auth-fallback-secret-set-env-in-prod"
  );
}

/**
 * Normalize Malaysian phone numbers to canonical local digits (e.g. +6012-3456789 -> 0123456789).
 */
export function normalizeMalaysianPhone(rawPhone: string): string {
  let digits = (rawPhone || "").replace(/\D/g, "");
  if (digits.startsWith("60") && digits.length >= 11) {
    digits = "0" + digits.slice(2);
  }
  return digits;
}

/**
 * Return both local ('01...') and international ('601...') digit forms for indexed DB matching.
 */
export function getPhoneLookupVariants(rawPhone: string): string[] {
  const normalized = normalizeMalaysianPhone(rawPhone);
  if (!normalized) return [];
  const variants = new Set<string>([normalized]);
  const rawDigits = (rawPhone || "").replace(/\D/g, "");
  if (rawDigits) variants.add(rawDigits);
  if (normalized.startsWith("0") && normalized.length >= 10) {
    variants.add("60" + normalized.slice(1));
  }
  return Array.from(variants);
}

export function signDriverSession(driverId: string): string {
  const payload: SessionPayload = {
    driverId,
    exp: Date.now() + DRIVER_SESSION_TTL_SECONDS * 1000,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), "utf-8").toString("base64url");
  const signature = crypto
    .createHmac("sha256", getAuthSecret())
    .update(encodedPayload)
    .digest("base64url");
  return `${encodedPayload}.${signature}`;
}

export function verifyDriverSessionToken(token: string | undefined): SessionPayload | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) return null;

  const expectedSig = crypto
    .createHmac("sha256", getAuthSecret())
    .update(encodedPayload)
    .digest("base64url");

  const providedBuf = Buffer.from(providedSig, "utf-8");
  const expectedBuf = Buffer.from(expectedSig, "utf-8");
  if (providedBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(providedBuf, expectedBuf)) return null;

  try {
    const payload = JSON.parse(
      Buffer.from(encodedPayload, "base64url").toString("utf-8")
    ) as SessionPayload;
    if (!payload.driverId || typeof payload.exp !== "number" || payload.exp <= Date.now()) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

/**
 * Verify driver session cookie and ensure account is still active in driver_accounts.
 */
export async function getAuthenticatedDriver(
  req: NextRequest
): Promise<AuthenticatedDriver | null> {
  const token = req.cookies.get(DRIVER_SESSION_COOKIE)?.value;
  const session = verifyDriverSessionToken(token);
  if (!session) return null;

  const res = await pool.query(
    `SELECT id, phone, clean_phone, full_name, vehicle_details, is_active
     FROM driver_accounts
     WHERE id = $1 AND is_active = TRUE
     LIMIT 1`,
    [session.driverId]
  );

  if (res.rows.length === 0) return null;
  return res.rows[0] as AuthenticatedDriver;
}

export function attachDriverSessionCookies(
  response: NextResponse,
  driver: { id: string; phone: string }
): void {
  const token = signDriverSession(driver.id);
  const isProd = process.env.NODE_ENV === "production";

  response.cookies.set(DRIVER_SESSION_COOKIE, token, {
    httpOnly: true,
    secure: isProd,
    sameSite: "lax",
    path: "/",
    maxAge: DRIVER_SESSION_TTL_SECONDS,
  });

  response.cookies.set("tripmate_driver_phone", driver.phone, {
    httpOnly: false,
    secure: isProd,
    sameSite: "lax",
    path: "/",
    maxAge: DRIVER_SESSION_TTL_SECONDS,
  });
}

export function clearDriverSessionCookies(response: NextResponse): void {
  const isProd = process.env.NODE_ENV === "production";
  response.cookies.set(DRIVER_SESSION_COOKIE, "", {
    httpOnly: true,
    secure: isProd,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  response.cookies.set("tripmate_driver_phone", "", {
    httpOnly: false,
    secure: isProd,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}
