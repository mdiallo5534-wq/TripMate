import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { getAuthenticatedDriver, getPhoneLookupVariants } from "@/lib/auth";

// GET /api/v1/ride-requests/driver - Get accepted rides and active offers for the signed-in driver
export async function GET(req: NextRequest) {
  try {
    const driver = await getAuthenticatedDriver(req);
    if (!driver) {
      return NextResponse.json(
        { detail: "Driver authentication required." },
        { status: 401 }
      );
    }

    const phoneVariants = getPhoneLookupVariants(driver.phone);

    // 1. Rides assigned to this authenticated driver (Uses idx_ride_requests_clean_driver_phone_status)
    const acceptedQuery = `
      SELECT r.*,
        COALESCE(
          json_agg(
            json_build_object(
              'id', o.id,
              'ride_id', o.ride_id,
              'driver_name', o.driver_name,
              'driver_contact', o.driver_contact,
              'vehicle_details', o.vehicle_details,
              'counter_fare', o.counter_fare,
              'payment_details', o.payment_details,
              'message', o.message,
              'offered_by', o.offered_by,
              'parent_offer_id', o.parent_offer_id,
              'status', o.status,
              'created_at', o.created_at
            )
          ) FILTER (WHERE o.id IS NOT NULL), '[]'
        ) as offers
      FROM ride_requests r
      LEFT JOIN ride_offers o ON o.ride_id = r.id
      WHERE r.clean_driver_phone = ANY($1::text[])
        AND r.status IN ('taken', 'completed')
      GROUP BY r.id
      ORDER BY r.updated_at DESC
      LIMIT 20
    `;

    // 2. Open rides where this driver submitted an offer that's still pending (Uses idx_ride_offers_clean_driver_phone_status)
    const offersQuery = `
      SELECT r.*,
        COALESCE(
          json_agg(
            json_build_object(
              'id', o.id,
              'ride_id', o.ride_id,
              'driver_name', o.driver_name,
              'driver_contact', o.driver_contact,
              'vehicle_details', o.vehicle_details,
              'counter_fare', o.counter_fare,
              'payment_details', o.payment_details,
              'message', o.message,
              'offered_by', o.offered_by,
              'parent_offer_id', o.parent_offer_id,
              'status', o.status,
              'created_at', o.created_at
            )
          ) FILTER (WHERE o.id IS NOT NULL), '[]'
        ) as offers
      FROM ride_requests r
      INNER JOIN ride_offers o ON o.ride_id = r.id
      WHERE o.clean_driver_phone = ANY($1::text[])
        AND r.status = 'open'
        AND o.status = 'pending'
      GROUP BY r.id
      ORDER BY r.scheduled_at ASC
    `;

    const [acceptedRes, offersRes] = await Promise.all([
      pool.query(acceptedQuery, [phoneVariants]),
      pool.query(offersQuery, [phoneVariants]),
    ]);

    return NextResponse.json({
      driver_phone: driver.phone,
      accepted_rides: acceptedRes.rows,
      my_offers: offersRes.rows,
    });
  } catch (err: any) {
    console.error("[API Error] Failed to get driver rides:", err);
    return NextResponse.json({ detail: err.message || "Failed to fetch driver rides" }, { status: 500 });
  }
}
