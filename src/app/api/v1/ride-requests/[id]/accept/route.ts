import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedDriver } from "@/lib/auth";
import { acceptRideAsDriver } from "@/lib/rideActions";

// POST /api/v1/ride-requests/[id]/accept - Direct accept ride by authenticated driver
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
    // Allow empty JSON body when driver uses verified account profile
  }

  return acceptRideAsDriver(id, driver, paymentDetails);
}
