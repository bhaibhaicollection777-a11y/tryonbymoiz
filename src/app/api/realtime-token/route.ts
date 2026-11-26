import { createDecartClient } from "@decartai/sdk";
import { NextRequest, NextResponse } from "next/server";
import { getAppOrigin, getCostPerSecond, getSetupStatus } from "@/lib/config";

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
  if (!getSetupStatus().provider) {
    return error(
      "Add your Decart API key in project setup to enable live try-on.",
      503,
    );
  }

  const maxSeconds = 30;
  const tokenTtl = 15;

  try {
    const client = createDecartClient({ apiKey: process.env.DECART_API_KEY! });
    const token = await client.tokens.create({
      expiresIn: tokenTtl,
      allowedModels: [TRYON_MODEL],
      allowedOrigins: [origin],
      constraints: {
        realtime: { maxSessionDuration: maxSeconds },
      },
      metadata: { origin },
    });
    return NextResponse.json(
      {
        apiKey: token.apiKey,
        expiresAt: token.expiresAt,
        sessionId: crypto.randomUUID(),
        maxSeconds,
        estimatedUsdPerSecond: getCostPerSecond(),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return error(
      "The AI service could not issue a session. Check its API key, credits and availability, then retry.",
      502,
    );
  }
}
