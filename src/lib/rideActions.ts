import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { AuthenticatedDriver } from "@/lib/auth";

/**
 * Atomically accept an open ride as a verified authenticated driver.
 * Shared by POST /api/v1/ride-requests/[id]/accept and POST /api/v1/ride-requests/[id].
 */
export async function acceptRideAsDriver(
  rideId: string,
  driver: AuthenticatedDriver,
  paymentDetails?: string | null
): Promise<NextResponse> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const checkRes = await client.query(
      `SELECT * FROM ride_requests WHERE id = $1 FOR UPDATE`,
      [rideId]
    );

    if (checkRes.rows.length === 0) {
      await client.query("ROLLBACK");
      return NextResponse.json({ detail: "Ride request not found" }, { status: 404 });
    }

    const current = checkRes.rows[0];
    if (current.status !== "open") {
      await client.query("ROLLBACK");
      return NextResponse.json(
        { detail: `Ride is no longer open. Current status is ${current.status}.` },
        { status: 409 }
      );
    }

    const updateRes = await client.query(
      `UPDATE ride_requests
       SET status = 'taken',
           driver_name = $1,
           driver_contact = $2,
           clean_driver_phone = $3,
           vehicle_details = $4,
           payment_details = $5,
           taken_at = NOW(),
           updated_at = NOW()
       WHERE id = $6
       RETURNING *`,
      [
        driver.full_name,
        driver.phone,
        driver.clean_phone,
        driver.vehicle_details,
        paymentDetails?.trim() || null,
        rideId,
      ]
    );

    await client.query(
      `UPDATE ride_offers SET status = 'declined', updated_at = NOW() WHERE ride_id = $1 AND status = 'pending'`,
      [rideId]
    );

    await client.query("COMMIT");

    const offersRes = await pool.query(
      `SELECT * FROM ride_offers WHERE ride_id = $1 ORDER BY created_at DESC`,
      [rideId]
    );

    const updatedRide = updateRes.rows[0];
    updatedRide.offers = offersRes.rows;

    return NextResponse.json(updatedRide);
  } catch (err: unknown) {
    await client.query("ROLLBACK");
    const message = err instanceof Error ? err.message : "Failed to accept ride";
    console.error("[API Error] Failed to accept ride:", err);
    return NextResponse.json(
      { detail: message },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}
