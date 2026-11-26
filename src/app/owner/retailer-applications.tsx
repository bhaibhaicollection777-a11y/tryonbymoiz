import { Button } from "@/components/ui/button";
import { reviewRetailer } from "./actions";

type Application = {
  id: string;
  email: string;
  brand: string;
  sells_online: boolean;
  store_url: string | null;
  use_case: "online" | "in_store" | "both";
  store_count: number | null;
  product_count: number;
  approved_at: string | null;
  rejected_at: string | null;
  claimed_at: string | null;
};

const useLabels = { online: "Online", in_store: "Physical shop", both: "Online and in-store" };

export function RetailerApplications({ applications, failed }: { applications: Application[]; failed: boolean }) {
  return <section className="owner-section" id="retailer-applications">
    <h2>Retailer applications</h2>
    <p className="muted">Approval lets the applicant activate their free trial after they verify their email and sign in.</p>
    {failed ? <p role="alert">Applications could not load.</p> : applications.length ? <>
      {applications.map((app) => <article key={app.id} className="owner-tester">
        <strong>{app.brand}</strong>
        <p>{app.email} · {useLabels[app.use_case]} · {app.product_count} products{app.store_count !== null && ` · ${app.store_count} shops`}</p>
        <p>{app.sells_online ? app.store_url : "Does not currently sell online"}</p>
        <p>{app.claimed_at ? "Trial activated" : app.rejected_at ? "Rejected" : app.approved_at ? "Approved · awaiting activation" : "Pending review"}</p>
        {!app.claimed_at && <form action={reviewRetailer}>
          <input type="hidden" name="application" value={app.id} />
          {!app.approved_at && <Button name="decision" value="approve" type="submit" variant="secondary">Approve trial</Button>}
          {!app.rejected_at && <Button name="decision" value="reject" type="submit" variant="secondary">Reject application</Button>}
        </form>}
      </article>)}
    </> : <p>No applications yet.</p>}
  </section>;
}
