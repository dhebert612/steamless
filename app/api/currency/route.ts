import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { isValidCurrency, DEFAULT_CURRENCY } from "@/lib/currency";

/**
 * PATCH /api/currency — Set currency preference in session.
 * Replaces the previous cookie-based storage for session persistence.
 */
export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const raw = typeof body.currency === "string" ? body.currency.trim() : "";
    const currency = isValidCurrency(raw) ? raw : DEFAULT_CURRENCY;

    const session = await getSession();
    session.currency = currency;
    await session.save();

    return NextResponse.json({ ok: true, currency });
  } catch (e) {
    console.error("Currency update failed:", e);
    return NextResponse.json(
      { error: "Failed to update currency" },
      { status: 500 }
    );
  }
}
