import { cookies } from "next/headers";
import { getSession } from "./session";
import { getDefaultCurrency } from "./geo";
import { isValidCurrency } from "./currency";

/**
 * Get the user's currency preference for this request.
 * Priority: session > legacy cookie > geo default.
 * Migrates cookie to session and persists geo default.
 */
export async function getEffectiveCurrency(): Promise<string> {
  const session = await getSession();

  if (session.currency && isValidCurrency(session.currency)) {
    return session.currency;
  }

  const cookieStore = await cookies();
  const fromCookie = cookieStore.get("currency")?.value;
  if (fromCookie && isValidCurrency(fromCookie)) {
    session.currency = fromCookie;
    try {
      await session.save();
    } catch {
      // Cookies can only be modified in Server Actions or Route Handlers.
      // In Layout/RSC render we skip persist; currency is still correct.
    }
    return fromCookie;
  }

  const fromGeo = await getDefaultCurrency();
  session.currency = fromGeo;
  try {
    await session.save();
  } catch {
    // Cookies can only be modified in Server Actions or Route Handlers.
    // In Layout/RSC render we skip persist; currency is still correct.
  }
  return fromGeo;
}
