"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { registerRetailer, submitRetailer } from "./actions";

export function ApplicationForm() {
  const [online, setOnline] = useState("");
  const [use, setUse] = useState("");
  const [application, submit, submitting] = useActionState(submitRetailer, {});
  const [registration, register, registering] = useActionState(registerRetailer, {});
  const locations = use === "in_store" || use === "both";

  if (application.email) return <div className="retail-form-card">
    <h3>Application received</h3>
    {registration.registered ? <>
      <p>Check your inbox to verify your email, then sign in to check your trial status.</p>
      <Link className="retail-cta" href="/login?next=retailer">Sign in</Link>
    </> : <>
      <p>Create your account while we review your application.</p>
      <form className="retail-form" action={register}>
        <label>Business email<input name="email" value={application.email} readOnly /></label>
        <label>Password<input name="password" type="password" autoComplete="new-password" minLength={8} maxLength={72} required /></label>
        {registration.error && <p role="alert">{registration.error}</p>}
        <button type="submit" className="retail-cta" disabled={registering}>{registering ? "Creating account…" : "Create account"} <ArrowRight size={18} /></button>
      </form>
      <Link href="/login?next=retailer">Already registered? Sign in</Link>
    </>}
  </div>;

  return <form className="retail-form retail-form-card" action={submit}>
    <div className="retail-field-pair">
      <label>Brand or shop name<input name="brand" autoComplete="organization" minLength={2} maxLength={100} required /></label>
      <label>Business email<input name="email" type="email" autoComplete="email" maxLength={160} required /></label>
    </div>
    <label>Do you already sell online?
      <select name="online" value={online} onChange={(event) => setOnline(event.target.value)} required>
        <option value="" disabled>Select one</option><option value="yes">Yes</option><option value="no">No</option>
      </select>
    </label>
    {online === "yes" && <label>Store or social shop link
      <input name="store" inputMode="url" placeholder="yourbrand.pk or instagram.com/yourbrand" maxLength={500} required />
    </label>}
    <label>Where would you use Try On Studio?
      <select name="use" value={use} onChange={(event) => setUse(event.target.value)} required>
        <option value="" disabled>Select one</option><option value="online">Online store, such as Shopify</option>
        <option value="in_store">Physical shop</option><option value="both">Online and in-store</option>
      </select>
    </label>
    <div className="retail-field-pair">
      {locations && <label>Physical shops you operate<input name="locations" type="number" min={0} max={10000} required /></label>}
      <label>Approximate number of products<input name="products" type="number" min={1} max={1000000} required /></label>
    </div>
    <div className="retail-decoy" aria-hidden="true"><label>Leave blank<input name="contact_website" tabIndex={-1} autoComplete="off" /></label></div>
    {application.error && <p role="alert">{application.error}</p>}
    <button type="submit" className="retail-cta" disabled={submitting}>
      {submitting ? "Saving your application…" : "Apply for free testing"} <ArrowRight size={18} />
    </button>
    <small>We use these details to review your application and contact you about the trial.</small>
  </form>;
}
