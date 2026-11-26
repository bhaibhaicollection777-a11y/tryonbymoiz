import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getSetupStatus } from "@/lib/config";

export async function createSupabaseServerClient() {
  if (!getSetupStatus().auth) return null;
  const store = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => store.getAll(),
        setAll(values) {
          try {
            values.forEach(({ name, value, options }) =>
              store.set(name, value, options),
            );
          } catch {
            // Server Components read cookies. The Next.js proxy refreshes them.
          }
        },
      },
    },
  );
}

export async function getOwner() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const ownerEmail = process.env.OWNER_EMAIL?.trim().toLowerCase();
  if (!ownerEmail || !user?.email) return null;
  return user?.email?.toLowerCase() === ownerEmail ? user : null;
}

export async function hasTesterAccess(supabase: NonNullable<Awaited<ReturnType<typeof createSupabaseServerClient>>>, userId: string) {
  const { data } = await supabase
    .from("tryon_testers")
    .select("user_id")
    .eq("user_id", userId)
    .maybeSingle();
  return Boolean(data);
}

export async function getFittingRoomRole() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  if (user.email && user.email.toLowerCase() === process.env.OWNER_EMAIL?.trim().toLowerCase())
    return "owner";
  return await hasTesterAccess(supabase, user.id) ? "tester" : null;
}
