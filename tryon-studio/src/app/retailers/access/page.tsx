import Link from "next/link";
import { redirect } from "next/navigation";
import { createSupabaseServerClient, getFittingRoomRole } from "@/lib/supabase/server";
import { buttonVariants } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function RetailerAccess() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect("/retailers");
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=retailer");
  const { data: status, error } = await supabase.rpc("tryon_claim_retailer_trial");
  const role = await getFittingRoomRole();
  if (role) redirect("/");
  const message = error ? "We couldn’t check your access. Refresh to try again."
    : status === "pending" ? "Your application is awaiting review. Return here to check your access."
    : status === "rejected" ? "Your application was reviewed and trial access was declined."
    : status === "missing" ? "Apply with this email address and verify it before checking your access."
    : "This account’s live access is inactive.";
  return <main className="standalone-page"><section className="login-card">
    <h1>Retailer trial access</h1><p>{message}</p>
    <Link href="/retailers" className={buttonVariants({ variant: "secondary" })}>Back to retailer demo</Link>
  </section></main>;
}
