import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getAppOrigin } from "@/lib/config";

export async function GET(request: NextRequest) {
  const origin = getAppOrigin(request.url) ?? request.nextUrl.origin;
  const code = request.nextUrl.searchParams.get("code");
  if (code) {
    const supabase = await createSupabaseServerClient();
    const result = await supabase?.auth.exchangeCodeForSession(code);
    if (result && !result.error) return NextResponse.redirect(new URL("/retailers/access", origin));
  }
  return NextResponse.redirect(new URL("/login?next=retailer", origin));
}
