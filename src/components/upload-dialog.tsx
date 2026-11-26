"use client";
import { useState } from "react";
import { ImagePlus, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { garmentPrompt, outfitTypes, isOutfitType, isFashionType, showsDupatta } from "@/lib/pakistani-outfits";
import type { Garment } from "@/lib/products";

export function UploadDialog({
  open,
  onOpenChange,
  onAdd,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAdd: (garment: Garment) => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [type, setType] = useState("Essentials");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!file) return setError("Choose a garment image first.");
    if (
      !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
      file.size > 10 * 1024 * 1024
    ) {
      return setError("Choose a JPEG, PNG or WebP image under 10 MB.");
    }
    const fields = new FormData(event.currentTarget);
    const name = String(fields.get("name") || "").trim();
    const description = String(fields.get("description") || "").trim();
    if (!name) return setError("Give the garment a name.");
    setBusy(true);
    let imageUrl = "";
    try {
      imageUrl = URL.createObjectURL(file);
      const image = new Image();
      image.src = imageUrl;
      await image.decode();
      if (image.naturalWidth < 256 || image.naturalHeight < 256) {
        throw new Error(
          "Use an image at least 256 pixels wide and high. 512 pixels or more works best.",
        );
      }
      onAdd({
        id: crypto.randomUUID(),
        name,
        category:
          type === "Outerwear" ? "Outerwear" : isOutfitType(type) && !isFashionType(type) ? "Pakistani wear" : "Essentials",
        outfitType: isOutfitType(type) ? type : undefined,
        color: "Your garment",
        image: imageUrl,
        sample: false,
        prompt: garmentPrompt(type, description, String(fields.get("dupatta") || "")),
      });
      setFile(null);
      onOpenChange(false);
    } catch (err) {
      if (imageUrl) URL.revokeObjectURL(imageUrl);
      setError(
        err instanceof Error ? err.message : "This image could not be opened.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <div className="dialog-heading-icon">
          <ImagePlus size={24} />
        </div>
        <DialogTitle className="dialog-title">
          Bring your own piece.
        </DialogTitle>
        <DialogDescription className="muted">
          Use a front-facing photo on a plain background. For layered outfits, show every piece in one image.
        </DialogDescription>
        <form onSubmit={submit} className="form-stack">
          <label className="file-drop">
            <ImagePlus size={26} />
            <strong>{file ? file.name : "Choose a garment image"}</strong>
            <span>JPEG, PNG or WebP · up to 10 MB</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(event) => setFile(event.target.files?.[0] || null)}
              aria-label="Garment image"
            />
          </label>
          <label className="field-label">
            Garment name
            <input
              name="name"
              placeholder="Blue cotton overshirt"
              maxLength={80}
              required
            />
          </label>
          <label className="field-label">
            Category
            <select name="category" value={type} onChange={(event) => setType(event.target.value)}>
              <option>Essentials</option>
              <option>Outerwear</option>
              {Object.entries(outfitTypes).map(([id, outfit]) => <option key={id} value={id}>{outfit.label}</option>)}
            </select>
          </label>
          {showsDupatta(type) && <label className="field-label">
            Dupatta placement
            <select name="dupatta">
              <option value="">As pictured</option>
              <option value="over one shoulder">Over one shoulder</option>
              <option value="across both shoulders">Across both shoulders</option>
              <option value="over the head">Over the head</option>
            </select>
          </label>}
          <label className="field-label">
            Design details (optional)
            <textarea
              name="description"
              placeholder={isOutfitType(type) ? "Maroon velvet, gold zari at the hem, side zip…" : "Blue cotton, long sleeves, button front…"}
              maxLength={500}
              rows={3}
            />
          </label>
          {error && (
            <p className="error-message" role="alert">
              {error}
            </p>
          )}
          <p className="form-note">
            The upload stays available in this tab while it is open. Starting AI
            try-on sends the selected image and camera video to the AI provider.
          </p>
          <Button type="submit" disabled={busy}>
            {busy && <LoaderCircle size={18} className="spin" />}Add to fitting
            room
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
