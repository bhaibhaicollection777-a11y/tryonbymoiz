"use server";

import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getAppOrigin } from "@/lib/config";

export type ApplicationState = { error?: string; email?: string; registered?: boolean };

export async function submitRetailer(_: ApplicationState, fields: FormData): Promise<ApplicationState> {
  const get = (name: string) => String(fields.get(name) ?? "").trim();
  if (get("contact_website")) return { error: "Please refresh and try again." };
  const email = get("email").toLowerCase();
  const online = get("online");
  if (!["yes","no"].includes(online)) return { error: "Tell us whether you already sell online." };
  let shopLink = get("store");
  if (online === "yes") {
    try {
      const link = new URL(/^https?:\/\//i.test(shopLink) ? shopLink : `https://${shopLink}`);
      if (!link.hostname.includes(".") || link.username || link.password) throw Error();
      shopLink = link.href;
    } catch { return { error: "Enter a valid store or social shop link." }; }
  }
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase?.rpc("tryon_submit_retailer", {
    contact_email: email, business_name: get("brand"), online: online === "yes",
    shop_link: shopLink || null, intended_use: get("use"),
    physical_locations: get("locations") === "" ? null : Number(get("locations")), products: Number(get("products")),
  }) ?? { error: true };
  return error ? { error: "Check that all required fields are filled and try again." } : { email };
}

export async function registerRetailer(_: ApplicationState, fields: FormData): Promise<ApplicationState> {
  const email = String(fields.get("email") ?? "").trim().toLowerCase();
  const password = String(fields.get("password") ?? "");
  if (password.length < 8 || password.length > 72) return { email, error: "Use a password between 8 and 72 characters." };
  const supabase = await createSupabaseServerClient();
  const origin = getAppOrigin();
  if (!supabase || !origin) return { email, error: "Registration is temporarily unavailable. Your application is saved." };
  const { data, error } = await supabase.auth.signUp({
    email, password, options: { emailRedirectTo: `${origin}/auth/confirm` },
  });
  if (error?.code === "email_address_invalid" || error?.code === "email_address_not_authorized") {
    return { email, error: "Your application is saved. We couldn’t send verification to this address. Contact the person who shared the trial link for help with access." };
  }
  if (error) return { email, error: "Your application is saved. Account creation failed. If you already have an account, sign in. You can also retry in a few minutes." };
  if (data.session) redirect("/retailers/access");
  return { email, registered: true };
}
