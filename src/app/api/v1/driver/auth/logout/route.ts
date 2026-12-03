import { NextResponse } from "next/server";
import { clearDriverSessionCookies } from "@/lib/auth";

// POST /api/v1/driver/auth/logout - Clear driver session cookie
export async function POST() {
  const response = NextResponse.json({ success: true });
  clearDriverSessionCookies(response);
  return response;
}
