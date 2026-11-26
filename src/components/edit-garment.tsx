"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { updateGarment } from "@/lib/catalog-client";
import type { Garment } from "@/lib/products";

export function EditGarment({ garment, disabled, onSave }: {
  garment: Garment;
  disabled: boolean;
  onSave: (garment: Garment) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  return <details className="shopify-button">
    <summary>Edit saved garment</summary>
    <form className="form-stack" onSubmit={async (event) => {
      event.preventDefault();
      const fields = new FormData(event.currentTarget);
      const name = String(fields.get("name") ?? "").trim();
      const prompt = String(fields.get("prompt") ?? "").trim();
      const file = fields.get("image");
      if (!name || !prompt || disabled || busy) return;
      setBusy(true);
      setMessage("");
      try {
        const changes = await updateGarment(garment.id, name, prompt, file instanceof File ? file : undefined);
        onSave({ ...garment, ...changes });
        setMessage("Garment updated.");
      } catch (error) {
        setMessage(error instanceof Error ? error.message : "Could not update this garment.");
      } finally {
        setBusy(false);
      }
    }}>
      <label className="field-label">Garment name<input name="name" defaultValue={garment.name} required maxLength={80} /></label>
      <label className="field-label">Try-on instructions<textarea name="prompt" defaultValue={garment.prompt} required maxLength={1300} rows={4} /></label>
      <label className="field-label">Replace garment photo<input name="image" type="file" accept="image/jpeg,image/png,image/webp" /></label>
      <Button type="submit" variant="secondary" disabled={disabled || busy}>Save changes</Button>
      {message && <p role="status">{message}</p>}
    </form>
  </details>;
}
