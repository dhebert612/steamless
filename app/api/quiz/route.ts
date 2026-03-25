import { NextResponse, type NextRequest } from "next/server";
import { getSession } from "@/lib/session";
import { getQuizAnswer, upsertQuizAnswer } from "@/lib/crud";

const VALID_PRICE_RANGES = ["free", "under10", "under30", "under60", "any"];
const VALID_PLAY_STYLES = ["solo", "coop", "competitive", "any"];
const VALID_SESSION_LENGTHS = ["quick", "medium", "long", "any"];

/**
 * GET /api/quiz — Fetch the current user's quiz answers (or null if not taken).
 */
export async function GET() {
  try {
    const session = await getSession();
    if (!session.userId) {
      return NextResponse.json({ error: "Please login to access quiz" }, { status: 401 });
    }

    const quiz = await getQuizAnswer(session.userId);
    return NextResponse.json({ quiz });
  } catch (e) {
    console.error("GET /api/quiz error", e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

/**
 * POST /api/quiz — Save or overwrite quiz answers.
 * Body: { genres: string[], priceRange: string, playStyle: string, sessionLength: string }
 */
export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session.userId) {
      return NextResponse.json({ error: "Please login to submit quiz" }, { status: 401 });
    }

    const body = await request.json();
    const { genres, priceRange, playStyle, sessionLength } = body;

    // Validate genres
    if (!Array.isArray(genres) || genres.length === 0) {
      return NextResponse.json({ error: "Select at least one genre" }, { status: 400 });
    }
    if (!genres.every((g: unknown) => typeof g === "string" && g.trim().length > 0)) {
      return NextResponse.json({ error: "Invalid genre values" }, { status: 400 });
    }

    // Validate enums
    if (!VALID_PRICE_RANGES.includes(priceRange)) {
      return NextResponse.json({ error: "Invalid price range" }, { status: 400 });
    }
    if (!VALID_PLAY_STYLES.includes(playStyle)) {
      return NextResponse.json({ error: "Invalid play style" }, { status: 400 });
    }
    if (!VALID_SESSION_LENGTHS.includes(sessionLength)) {
      return NextResponse.json({ error: "Invalid session length" }, { status: 400 });
    }

    const quiz = await upsertQuizAnswer(session.userId, {
      genres,
      priceRange,
      playStyle,
      sessionLength,
    });

    return NextResponse.json({ success: true, quiz }, { status: 200 });
  } catch (e) {
    console.error("POST /api/quiz error", e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
