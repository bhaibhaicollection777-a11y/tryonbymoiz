import { createDecartClient } from "@decartai/sdk";
import { NextRequest, NextResponse } from "next/server";
import { getAppOrigin, getCostPerSecond, getSetupStatus } from "@/lib/config";
import { createSupabaseServerClient, hasTesterAccess } from "@/lib/supabase/server";
import { TRYON_MODEL } from "@/lib/provider";

export const runtime = "nodejs";

function error(message: string, status: number, retryAfter?: number) {
  return NextResponse.json(
    { error: message },
    {
      status,
      headers: {
        "Cache-Control": "no-store",
        ...(retryAfter ? { "Retry-After": String(retryAfter) } : {}),
      },
    },
  );
}

export async function POST(request: NextRequest) {
  const origin = getAppOrigin(request.url);
  if (!origin || request.headers.get("origin") !== origin) {
    return error(
      "Open the fitting room on its configured website to start a session.",
      403,
    );
  }
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return error("A JSON request is required.", 415);
  }
  if (!getSetupStatus().configured) {
    return error(
      "Connect Supabase, the owner account and Decart in setup to enable live try-on.",
      503,
    );
  }
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase!.auth.getUser();
  if (!user)
    return error("Sign in with your demo account to start live try-on.", 401);
  if (
    user.email?.toLowerCase() !== process.env.OWNER_EMAIL!.trim().toLowerCase() &&
    !(await hasTesterAccess(supabase!, user.id))
  ) {
    return error(
      "Live testing is available to approved demo accounts.",
      403,
    );
  }

  // The database owns the duration, daily budget and cooldown. Each token
  // issuance reserves its full allowance, including failed connection attempts.
  const { data, error: reservationError } = await supabase!.rpc(
    "reserve_tryon_demo_session",
  );
  if (reservationError)
    return error(
      "Apply the supplied Supabase migration to enable session limits.",
      503,
    );
  const reservation = data?.[0];
  if (!reservation)
    return error("The session reservation could not be created.", 503);
  if (!reservation.allowed) {
    return error(reservation.message, 429, reservation.retry_after);
  }

  try {
    const client = createDecartClient({ apiKey: process.env.DECART_API_KEY! });
    const token = await client.tokens.create({
      expiresIn: reservation.token_ttl,
      allowedModels: [TRYON_MODEL],
      allowedOrigins: [origin],
      constraints: {
        realtime: { maxSessionDuration: reservation.max_seconds },
      },
      metadata: { reservationId: reservation.session_id, ownerId: user.id },
    });
    return NextResponse.json(
      {
        apiKey: token.apiKey,
        expiresAt: token.expiresAt,
        sessionId: reservation.session_id,
        maxSeconds: reservation.max_seconds,
        estimatedUsdPerSecond: getCostPerSecond(),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return error(
      "The AI service could not issue a session. Check its API key, credits and availability, then retry after the demo cooldown.",
      502,
    );
  }
}
