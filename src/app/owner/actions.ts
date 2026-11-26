"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createSupabaseServerClient, getOwner } from "@/lib/supabase/server";

export async function updateTester(fields: FormData) {
  if (!(await getOwner())) redirect("/login?next=owner");
  const sessionLimit = Number(fields.get("limit"));
  const accessDays = fields.get("operation") === "pause" ? 0 : Number(fields.get("days"));
  if (!Number.isInteger(sessionLimit) || sessionLimit < 1 || sessionLimit > 30 ||
      !Number.isInteger(accessDays) || accessDays < 0 || accessDays > 90) {
    redirect("/owner?result=invalid");
  }
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase!.rpc("tryon_owner_update_tester", {
    tester_id: String(fields.get("tester") ?? ""),
    session_limit: sessionLimit,
    access_days: accessDays,
  });
  revalidatePath("/owner");
  redirect(error ? "/owner?result=error" : "/owner?result=access");
}

export async function resolveIssue(fields: FormData) {
  if (!(await getOwner())) redirect("/login?next=owner");
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase!.rpc("tryon_owner_resolve_issue", {
    event_id: String(fields.get("event") ?? ""),
    resolved: fields.get("resolved") === "true",
  });
  revalidatePath("/owner");
  redirect(error ? "/owner?result=error" : "/owner?result=issue");
}

export async function reviewRetailer(fields: FormData) {
  if (!(await getOwner())) redirect("/login?next=owner");
  const supabase = await createSupabaseServerClient();
  const decision = fields.get("decision");
  if (decision !== "approve" && decision !== "reject") redirect("/owner?result=error#retailer-applications");
  const { error } = await supabase!.rpc("tryon_owner_review_retailer", {
    application_id: String(fields.get("application") ?? ""),
    approve: decision === "approve",
  });
  revalidatePath("/owner");
  redirect(`/owner?result=${error ? "error" : decision === "approve" ? "approved" : "rejected"}#retailer-applications`);
}
