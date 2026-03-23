import { NextResponse } from "next/server";
import { getDefaultCurrency } from "@/lib/geo";

/**
 * Returns the currency inferred from the request's IP (Vercel/Cloudflare geo headers).
 * Used by the client when user declines browser location - we fall back to IP.
 */
export async function GET() {
  const currency = await getDefaultCurrency();
  return NextResponse.json({ currency });
}
