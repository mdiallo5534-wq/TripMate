import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { attachDriverSessionCookies, normalizeMalaysianPhone } from "@/lib/auth";

// POST /api/v1/driver/auth/login - Authenticate a database-created driver account via Phone + Password
export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rateCheck = checkRateLimit(`driver-login:${ip}`, 10, 5 * 60 * 1000);
    if (!rateCheck.success) {
      return NextResponse.json(
        { detail: "Too many login attempts. Please wait 5 minutes and try again." },
        { status: 429 }
      );
    }

    const body = await req.json();
    const rawPhone = body.phone?.trim() || "";
    const password = typeof body.password === "string" ? body.password : "";

    if (!rawPhone || !password) {
      return NextResponse.json(
        { detail: "Phone number and password are required." },
        { status: 400 }
      );
    }

    const cleanPhone = normalizeMalaysianPhone(rawPhone);
    if (!cleanPhone) {
      return NextResponse.json(
        { detail: "Please enter a valid phone number." },
        { status: 400 }
      );
    }

    const res = await pool.query(
      `SELECT id, phone, clean_phone, full_name, vehicle_details, is_active,
              public.verify_driver_password(password_hash, $2) AS password_valid
       FROM driver_accounts
       WHERE clean_phone = $1
       LIMIT 1`,
      [cleanPhone, password]
    );

    if (res.rows.length === 0 || !res.rows[0].password_valid) {
      return NextResponse.json(
        { detail: "Invalid phone number or password." },
        { status: 401 }
      );
    }

    const driver = res.rows[0];
    if (!driver.is_active) {
      return NextResponse.json(
        { detail: "Your driver account is currently suspended. Please contact TripMate management." },
        { status: 403 }
      );
    }

    await pool.query(
      `UPDATE driver_accounts SET last_login_at = NOW(), updated_at = NOW() WHERE id = $1`,
      [driver.id]
    );

    const response = NextResponse.json({
      driver: {
        id: driver.id,
        phone: driver.phone,
        clean_phone: driver.clean_phone,
        full_name: driver.full_name,
        vehicle_details: driver.vehicle_details,
      },
    });

    attachDriverSessionCookies(response, { id: driver.id, phone: driver.phone });
    return response;
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Authentication failed";
    console.error("[API Error] Driver login failed:", err);
    return NextResponse.json(
      { detail: message },
      { status: 500 }
    );
  }
}
