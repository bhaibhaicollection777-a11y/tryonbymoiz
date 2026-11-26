import "server-only";

export function getSetupStatus() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  let validSupabaseUrl = false;
  try {
    validSupabaseUrl = Boolean(url && new URL(url).protocol === "https:");
  } catch {
    validSupabaseUrl = false;
  }
  const auth =
    validSupabaseUrl &&
    Boolean(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
  const owner = Boolean(process.env.OWNER_EMAIL?.trim());
  const provider = Boolean(process.env.DECART_API_KEY?.trim());
  return { auth, owner, provider, configured: auth && owner && provider };
}

export function getAppOrigin(requestUrl?: string) {
  const origin =
    process.env.APP_ORIGIN ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : requestUrl);
  try {
    return origin ? new URL(origin).origin : null;
  } catch {
    return null;
  }
}

export function getCostPerSecond() {
  const value = Number(process.env.DECART_ESTIMATED_USD_PER_SECOND ?? "0.02");
  return Number.isFinite(value) && value >= 0 ? value : 0.02;
}
