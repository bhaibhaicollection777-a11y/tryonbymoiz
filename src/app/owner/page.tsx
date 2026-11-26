import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Button, buttonVariants } from "@/components/ui/button";
import { createSupabaseServerClient, getFittingRoomRole } from "@/lib/supabase/server";
import { isSavedGarmentId } from "@/lib/fitting-room-link";
import { isOutfitType, outfitTypes } from "@/lib/pakistani-outfits";
import { RetailerApplications } from "./retailer-applications";
import { updateTester, resolveIssue } from "./actions";

export const dynamic = "force-dynamic";

type Activity = {
  id: string;
  event: string;
  email: string;
  garment_name: string | null;
  garment_category: string | null;
  catalog_slug: string | null;
  diagnostic: string | null;
  garment_match: boolean | null;
  appearance_match: boolean | null;
  created_at: string;
  resolved_at: string | null;
};

type TesterTryOn = Pick<Activity, "id" | "email" | "garment_name" | "garment_category" | "catalog_slug" | "event" | "created_at">;

type Dashboard = {
  events: Activity[];
  testers: {
    user_id: string;
    email: string;
    expires_at: string;
    daily_session_limit: number | null;
    used_today: number;
  }[];
  summary: { started: number; failures: number; feedback: number };
};

const labels: Record<string, string> = {
  camera_ready: "Camera ready",
  camera_failed: "Camera failed",
  session_started: "Live session started",
  session_failed: "Live session failed",
  garment_switched: "Switched garment",
  feedback: "Feedback",
};

const date = new Intl.DateTimeFormat("en-PK", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Karachi",
});

export default async function OwnerDashboard({ searchParams }: {
  searchParams: Promise<{ result?: string; view?: string; tester?: string }>;
}) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) notFound();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=owner");
  if (await getFittingRoomRole() !== "owner") notFound();
  const { result, view, tester } = await searchParams;
  const testerId = isSavedGarmentId(tester) ? tester : undefined;
  const [{ data, error }, history, applications] = await Promise.all([
    supabase.rpc("tryon_owner_dashboard"),
    supabase.rpc("tryon_owner_tester_history", { tester_id: testerId ?? null }),
    supabase.rpc("tryon_owner_retailer_applications"),
  ]);
  const dashboard = data as Dashboard | null;
  const testerTryOns = (history.data ?? []) as TesterTryOn[];
  const selectedTester = dashboard?.testers.find((account) => account.user_id === testerId);
  const notice = result === "approved" ? "Retailer trial approved." : result === "rejected" ? "Retailer application rejected." : result === "access" ? "Tester access updated." : result === "issue" ? "Issue status updated."
    : result === "invalid" ? "Enter a valid daily limit and access period." : result === "error" ? "The change could not be saved." : "";
  const issuesOnly = view === "issues";
  const events = dashboard?.events.filter((item) => !issuesOnly || isIssue(item)) ?? [];

  return <main className="setup-page">
    <header className="setup-header">
      <Link className="wordmark" href="/">Try On Studio</Link>
      <Link href="/setup" className={buttonVariants({ variant: "secondary", size: "small" })}>Project setup</Link>
    </header>
    <div className="owner-content">
      <h1>Owner dashboard</h1>
      <p className="muted">Review fitting-room activity, track issues, and manage demo access.</p>
      {notice && <p className="session-message" role="status">{notice}</p>}
      {error && <p className="error-message" role="alert">The dashboard could not load. Refresh to retry.</p>}
      <RetailerApplications applications={applications.data ?? []} failed={Boolean(applications.error)} />
      {dashboard && <>
        <div className="owner-stats" aria-label="Activity in the last seven days">
          <div><strong>{dashboard.summary.started}</strong><span>Live sessions started</span></div>
          <div><strong>{dashboard.summary.failures}</strong><span>Reported failures</span></div>
          <div><strong>{dashboard.summary.feedback}</strong><span>Feedback responses</span></div>
        </div>
        <section className="owner-section" id="tester-history">
          <h2>Tester try-on history</h2>
          <p className="muted">Latest 100 live garments tried. Times are shown in Pakistan time.</p>
          <form method="get" action="/owner#tester-history" className="setup-actions">
            <label className="field-label">Tester
              <select name="tester" defaultValue={testerId ?? ""} key={testerId ?? "all"}>
                <option value="">All testers</option>
                {dashboard.testers.map((account) => <option key={account.user_id} value={account.user_id}>{account.email}</option>)}
              </select>
            </label>
            <Button type="submit" variant="secondary">View history</Button>
          </form>
          {selectedTester && <p>Showing try-ons for <strong>{selectedTester.email}</strong>.</p>}
          {history.error ? <p className="error-message" role="alert">Tester history could not load. Refresh to retry.</p>
            : testerTryOns.length ? <div className="owner-table-scroll"><table>
              <thead><tr><th>Time</th><th>Tester</th><th>Garment</th><th>Fitting room</th><th>Action</th></tr></thead>
              <tbody>{testerTryOns.map((item) => <tr key={item.id}>
                <td>{date.format(new Date(item.created_at))}</td>
                <td>{item.email}</td>
                <td>{item.garment_name ?? legacyGarmentLabel(item.garment_category)}</td>
                <td>{item.catalog_slug ?? "Default fitting room"}</td>
                <td>{item.event === "garment_switched" ? "Switched to garment" : "Started try-on"}</td>
              </tr>)}</tbody>
            </table></div> : <p>{testerId ? "No live garments tried by this tester yet." : "No live garments tried by testers yet."}</p>}
        </section>
        <section className="owner-section">
          <h2>Tester access</h2>
          <p className="muted">Reservations reset at 5:00 AM Pakistan time. Extending access starts the new period today.</p>
          {dashboard.testers.length ? dashboard.testers.map((tester) => (
            <div className="owner-tester" key={tester.user_id}>
              <div>
                <strong>{tester.email}</strong>{" "}
                <Link href={`/owner?tester=${tester.user_id}#tester-history`}>View try-ons<span className="sr-only"> for {tester.email}</span></Link>
                <p>{tester.used_today} reserved today · {new Date(tester.expires_at).getTime() > Date.now()
                  ? `Expires ${date.format(new Date(tester.expires_at))}` : "Access inactive"}</p>
              </div>
              <form action={updateTester}>
                <input type="hidden" name="tester" value={tester.user_id} />
                <label className="field-label">Sessions per day<input type="number" name="limit" min={1} max={30} defaultValue={tester.daily_session_limit ?? 15} required /></label>
                <label className="field-label">Days of access<input type="number" name="days" min={1} max={90} defaultValue={7} required /></label>
                <Button type="submit">Save access</Button>
                <Button type="submit" name="operation" value="pause" variant="secondary" formNoValidate>Pause</Button>
              </form>
            </div>
          )) : <p>No tester accounts yet.</p>}
        </section>
        <section className="owner-section">
          <div className="owner-section-heading">
            <h2>{issuesOnly ? "Recent issues" : "Recent activity"}</h2>
            <Link href={issuesOnly ? "/owner" : "/owner?view=issues"}>{issuesOnly ? "All activity" : "Show issues"}</Link>
          </div>
          <p className="muted">Latest 100 events. Times are shown in Pakistan time.</p>
          {events.length ? <div className="owner-table-scroll"><table>
            <thead><tr><th>Time</th><th>Account</th><th>Garment</th><th>Event</th><th>Details</th></tr></thead>
            <tbody>{events.map((item) => <tr key={item.id}>
              <td>{date.format(new Date(item.created_at))}</td>
              <td>{item.email}</td>
              <td>{item.garment_name ?? legacyGarmentLabel(item.garment_category)}{item.catalog_slug && <small>{item.catalog_slug}</small>}</td>
              <td>{labels[item.event] ?? item.event}</td>
              <td>
                {item.diagnostic && <p>{item.diagnostic}</p>}
                {item.event === "feedback" && <p>Outfit matched {answer(item.garment_match)}. Appearance consistent {answer(item.appearance_match)}.</p>}
                {isIssue(item) && <form action={resolveIssue}>
                  <input type="hidden" name="event" value={item.id} />
                  <input type="hidden" name="resolved" value={String(!item.resolved_at)} />
                  <Button type="submit" variant="secondary" size="small">{item.resolved_at ? "Reopen resolved issue" : "Mark resolved"}</Button>
                </form>}
              </td>
            </tr>)}</tbody>
          </table></div> : <p>{issuesOnly ? "No recent issues recorded." : "No activity recorded yet."}</p>}
        </section>
      </>}
      <section className="owner-section">
        <h2>Shopify pilot</h2>
        <p>Publish a brand catalog and save its garments. Select a saved garment in the fitting room to get a product link and a Shopify button.</p>
        <Link href="/">Open fitting room</Link>
      </section>
    </div>
  </main>;
}

function isIssue(item: Activity) {
  return item.event.endsWith("_failed") ||
    (item.event === "feedback" && (item.garment_match === false || item.appearance_match === false));
}

function answer(value: boolean | null) {
  return value === null ? "unavailable" : value ? "yes" : "no";
}


function legacyGarmentLabel(category: string | null) {
  if (!category) return "Garment not recorded";
  const label = isOutfitType(category) ? outfitTypes[category].label : category;
  return `${label} (category only)`;
}
