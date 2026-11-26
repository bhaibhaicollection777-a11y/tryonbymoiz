"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { catalogImage, type Catalog } from "@/lib/catalog-client";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export function CatalogEditor({ catalog, onSave }: {
  catalog: Catalog | null;
  onSave: (catalog: Catalog) => void;
}) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const link = catalog ? `/?brand=${catalog.slug}` : "";

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") ?? "").trim();
    const slug = String(form.get("slug") ?? "").trim().toLowerCase();
    const logo = form.get("logo");
    if (!name || !/^[a-z0-9][a-z0-9-]{0,49}$/.test(slug)) {
      setMessage("Enter a brand name and a link using lowercase letters, numbers or dashes.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const supabase = createSupabaseBrowserClient();
      const values = { name, slug, published: form.has("published"), logo: catalog?.logo ?? null };
      if (logo instanceof File && logo.size) {
        if (!["image/png","image/jpeg","image/webp"].includes(logo.type) || logo.size > 5_000_000)
          throw new Error("Choose a JPEG, PNG or WebP logo under 5 MB.");
        const url = URL.createObjectURL(logo);
        try { values.logo = await catalogImage(url, 320); }
        finally { URL.revokeObjectURL(url); }
      }
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Sign in to manage your catalog.");
      const { data, error } = await supabase.from("tryon_catalogs")
        .upsert({ ...values, owner_id: user.id }, { onConflict: "owner_id" }).select().single();
      if (error) throw new Error(error.code === "23505" ? "That fitting-room link is taken." : "Could not save your catalog.");
      onSave(data);
      setMessage("Brand settings saved.");
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Could not save your catalog.");
    } finally {
      setBusy(false);
    }
  }

  return <section className="brand-editor">
    <h2>{catalog ? "Manage brand catalog" : "Create your brand catalog"}</h2>
    <form className="form-stack" onSubmit={save}>
      <label className="field-label">Brand name<input name="name" defaultValue={catalog?.name} maxLength={80} required /></label>
      <label className="field-label">Link name<input name="slug" defaultValue={catalog?.slug} maxLength={50} placeholder="my-boutique" required /></label>
      <label className="field-label">Brand logo<input name="logo" type="file" accept="image/jpeg,image/png,image/webp" /></label>
      <label className="consent-label"><input name="published" type="checkbox" defaultChecked={catalog?.published} /> Publish the garment catalog to anyone with the link</label>
      <Button type="submit" disabled={busy}>Save brand settings</Button>
    </form>
    {link && <p><a href={link}>{catalog?.published ? "Open shareable fitting room" : "Preview private fitting room"}</a>{" "}
      {catalog?.published && <Button variant="secondary" onClick={async () => {
        const url = new URL(link, window.location.origin).href;
        try {
          await navigator.clipboard.writeText(url);
          setMessage("Fitting-room link copied.");
        } catch {
          setMessage(url);
        }
      }}>Copy link</Button>}</p>}
    {message && <p role="status" className="session-message">{message}</p>}
  </section>;
}
