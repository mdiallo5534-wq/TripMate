import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { getAuthenticatedDriver } from "@/lib/auth";
import { acceptRideAsDriver } from "@/lib/rideActions";

// GET /api/v1/ride-requests/[id] - Get details for a specific ride with its offers
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const rideRes = await pool.query(
      `SELECT * FROM ride_requests WHERE id = $1`,
      [id]
    );

    if (rideRes.rows.length === 0) {
      return NextResponse.json({ detail: "Ride request not found" }, { status: 404 });
    }

    const offersRes = await pool.query(
      `SELECT * FROM ride_offers WHERE ride_id = $1 ORDER BY created_at DESC`,
      [id]
    );

    const ride = rideRes.rows[0];
    ride.offers = offersRes.rows;

    return NextResponse.json(ride);
  } catch (err: any) {
    console.error("[API Error] Failed to get ride details:", err);
    return NextResponse.json({ detail: err.message || "Failed to get ride details" }, { status: 500 });
  }
}

// POST /api/v1/ride-requests/[id] - Direct accept ride by authenticated driver
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const driver = await getAuthenticatedDriver(req);
  if (!driver) {
    return NextResponse.json(
      { detail: "Driver authentication required to accept rides." },
      { status: 401 }
    );
  }

  const { id } = await params;
  let paymentDetails: string | null = null;
  try {
    const body = await req.json();
    paymentDetails = body?.payment_details || null;
  } catch {
    // Allow empty JSON body
  }

  return acceptRideAsDriver(id, driver, paymentDetails);
}
