import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedDriver } from "@/lib/auth";

// GET /api/v1/driver/auth/me - Return the currently signed-in driver profile
export async function GET(req: NextRequest) {
  try {
    const driver = await getAuthenticatedDriver(req);
    if (!driver) {
      return NextResponse.json(
        { detail: "Driver authentication required." },
        { status: 401 }
      );
    }

    return NextResponse.json({
      driver: {
        id: driver.id,
        phone: driver.phone,
        clean_phone: driver.clean_phone,
        full_name: driver.full_name,
        vehicle_details: driver.vehicle_details,
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to verify driver session";
    console.error("[API Error] Failed to verify driver session:", err);
    return NextResponse.json(
      { detail: message },
      { status: 500 }
    );
  }
}
