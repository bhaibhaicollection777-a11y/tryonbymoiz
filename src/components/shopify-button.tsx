"use client";

import { useState } from "react";
import { fittingRoomPath } from "@/lib/fitting-room-link";
import { Button } from "@/components/ui/button";

export function ShopifyButton({ slug, garmentId }: { slug: string; garmentId: string }) {
  const [message, setMessage] = useState("");
  const path = fittingRoomPath(slug, garmentId);
  const appOrigin = (process.env.NEXT_PUBLIC_APP_URL || "https://YOUR_APP_DOMAIN").replace(/\/+$/, "");
  const snippet = `{% assign tryon_id = product.metafields.custom.tryon_garment_id.value %}
{% if tryon_id != blank %}
  <a class="button" href="${appOrigin}/?brand=${slug}&amp;garment={{ tryon_id | url_encode }}" target="_blank" rel="noopener">Try it on</a>
{% endif %}`;

  return <details className="shopify-button">
    <summary>Shopify product button</summary>
    <p>Create a single-line text product metafield called custom.tryon_garment_id. Paste this garment ID into that field on the matching product. Add the code once in a Custom Liquid block on the product template.</p>
    <label className="field-label">Garment ID<input readOnly value={garmentId} /></label>
    <label className="field-label">Button code<textarea readOnly rows={5} value={snippet} /></label>
    <div className="setup-actions">
      <Button type="button" variant="secondary" onClick={async () => {
        try {
          await navigator.clipboard.writeText(snippet);
          setMessage("Button code copied.");
        } catch {
          setMessage("Select the code and copy it manually.");
        }
      }}>Copy Shopify button</Button>
      <a href={path} target="_blank" rel="noopener">Preview product link</a>
    </div>
    {message && <p role="status">{message}</p>}
    <p className="muted">Live camera testing uses an approved Try On Studio account.</p>
  </details>;
}
