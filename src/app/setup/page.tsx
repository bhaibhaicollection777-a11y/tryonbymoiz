import { redirect } from "next/navigation";
import Link from "next/link";
import {
  Check,
  Circle,
  Database,
  KeyRound,
  Layers2,
  Settings2,
  UserRound,
} from "lucide-react";
import { brand } from "@/lib/brand";
import { getSetupStatus, getCostPerSecond } from "@/lib/config";
import { createSupabaseServerClient, getOwner, getFittingRoomRole } from "@/lib/supabase/server";
import { Button, buttonVariants } from "@/components/ui/button";
import { signOut } from "./actions";

export const dynamic = "force-dynamic";

export default async function Setup() {
  const setup = getSetupStatus();
  const owner = await getOwner();
  if (!owner && await getFittingRoomRole() === "tester") redirect("/");
  let databaseReady = false;
  if (owner) {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase!
      .from("tryon_demo_sessions")
      .select("id")
      .limit(1);
    databaseReady = !error;
  }
  const checks = [
    {
      icon: Database,
      title: "Supabase connection",
      ready: setup.auth,
      status: setup.auth ? "Settings present" : "Connection needed",
      text: "Create a Supabase project. Add its project URL and publishable key to your environment.",
      code: [
        "NEXT_PUBLIC_SUPABASE_URL",
        "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
      ],
    },
    {
      icon: UserRound,
      title: "Owner access",
      ready: Boolean(owner),
      status: owner
        ? "Signed in"
        : setup.owner
          ? "Sign-in needed"
          : "Owner needed",
      text: "Create a confirmed owner user in Supabase Authentication. Set OWNER_EMAIL to the same email address, then sign in.",
      code: ["OWNER_EMAIL"],
    },
    {
      icon: Database,
      title: "Session database",
      ready: databaseReady,
      status: databaseReady ? "Table accessible" : "Migration needed",
      text: "Run the supplied migration in Supabase's SQL editor. It creates owner-isolated session reservations, a daily allowance, and a cooldown.",
      code: ["supabase/migrations/202611190001_demo_sessions.sql"],
    },
    {
      icon: KeyRound,
      title: "Live try-on provider",
      ready: setup.provider,
      status: setup.provider
        ? "Key present · live test pending"
        : "API key needed",
      text: "Add your Decart API key through environment settings. The key stays on the server. The browser receives a short-lived session token.",
      code: ["DECART_API_KEY"],
    },
  ];
  return (
    <main className="setup-page">
      <header className="setup-header">
        <Link href="/" className="wordmark">
          <span className="brand-mark">
            <Layers2 size={21} />
          </span>
          {brand.name}
        </Link>
        <Link
          href="/"
          className={buttonVariants({ variant: "secondary", size: "small" })}
        >
          Back to fitting room
        </Link>
      </header>
      <section className="setup-content">
        <p className="eyebrow">DEVELOPMENT WORKSPACE</p>
        <h1>
          Make it <em>live.</em>
        </h1>
        <p className="page-description">
          Connect your services and run your first real try-on.
        </p>
        <div className="setup-intro">
          <Settings2 size={22} />
          <p>
            Use <code>.env.local</code> for local development and Vercel
            environment settings for deployment. Restart or redeploy after
            changing settings. Use <code>APP_ORIGIN</code> for your site's exact
            origin.
          </p>
        </div>
        <div className="setup-checklist">
          {checks.map((check) => (
            <article key={check.title} className="setup-check">
              <div className="setup-check-symbol">
                <check.icon size={21} />
              </div>
              <div className="setup-check-body">
                <div className="setup-check-heading">
                  <h2>{check.title}</h2>
                  <span className={cnStatus(check.ready)}>
                    {check.ready ? <Check size={14} /> : <Circle size={13} />}
                    {check.status}
                  </span>
                </div>
                <p>{check.text}</p>
                <div className="code-list">
                  {check.code.map((code) => (
                    <code key={code}>{code}</code>
                  ))}
                </div>
              </div>
            </article>
          ))}
        </div>
        <div className="setup-cost">
          <div>
            <strong>Demo usage controls</strong>
            <p>
              Default limits are 30 seconds per session and 600 reserved seconds
              per owner per UTC day. Edit these in the database's{" "}
              <code>tryon_demo_limits</code> table.
            </p>
          </div>
          <div className="cost-highlight">
            <strong>${(30 * getCostPerSecond()).toFixed(2)}</strong>
            <span>estimated per 30s</span>
          </div>
        </div>
        <p className="form-note">
          The estimate uses ${getCostPerSecond().toFixed(2)}/second in standard
          mode. Check your provider's current pricing. Reservation totals
          include failed attempts and are separate from the provider's actual
          bill.
        </p>
        <div className="setup-actions">
          <Link href={owner ? "/" : "/login"} className={buttonVariants()}>
            {owner ? "Open fitting room" : "Owner login"}
          </Link>
          {owner && (
            <form action={signOut}>
              <Button type="submit" variant="secondary">
                Sign out
              </Button>
            </form>
          )}
        </div>
      </section>
    </main>
  );
}

function cnStatus(ready: boolean) {
  return `setup-check-status ${ready ? "ready" : "pending"}`;
}
