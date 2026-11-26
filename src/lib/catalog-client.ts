"use client";

import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type { Garment } from "@/lib/products";

export type Catalog = {
  owner_id: string;
  name: string;
  slug: string;
  published: boolean;
  logo: string | null;
};

export async function catalogImage(source: string, edge: number) {
  const image = new Image();
  image.src = source;
  await image.decode();
  const scale = Math.min(1, edge / Math.max(image.naturalWidth, image.naturalHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Your browser could not prepare the image.");
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.82);
}

export async function readCatalog(slug?: string, garmentId?: string) {
  const supabase = createSupabaseBrowserClient();
  const query = supabase.from("tryon_catalogs").select("*");
  if (slug) {
    query.eq("slug", slug);
  } else {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { catalog: null, garments: [] };
    query.eq("owner_id", user.id);
  }
  const { data: catalog, error } = await query.maybeSingle();
  if (error) throw error;
  if (!catalog) return { catalog: null, garments: [] };
  const { data, error: garmentError } = await supabase
    .from("tryon_garments")
    .select("id,name,category,outfit_type,prompt,image")
    .eq("owner_id", catalog.owner_id)
    .order("created_at", { ascending: false })
    .limit(20);
  if (garmentError) throw garmentError;
  const linkedRows = [...data];
  if (garmentId && !linkedRows.some((item) => item.id === garmentId)) {
    const { data: linked, error: linkedError } = await supabase.from("tryon_garments")
      .select("id,name,category,outfit_type,prompt,image")
      .eq("owner_id", catalog.owner_id).eq("id", garmentId).maybeSingle();
    if (linkedError) throw linkedError;
    if (linked) linkedRows.unshift(linked);
  }
  const garments = linkedRows.map(({ outfit_type, ...item }) => ({
    ...item, outfitType: outfit_type ?? undefined, sample: false, color: "Brand garment",
  })) as Garment[];
  return { catalog: catalog as Catalog, garments };
}

export async function storeGarment(garment: Garment) {
  const supabase = createSupabaseBrowserClient();
  const { error } = await supabase.from("tryon_garments").insert({
    id: garment.id, name: garment.name, category: garment.category,
    outfit_type: garment.outfitType, prompt: garment.prompt,
    image: await catalogImage(garment.image, 1024),
  });
  if (error) throw error;
}

export async function updateGarment(id: string, name: string, prompt: string, file?: File) {
  const changes: { name: string; prompt: string; image?: string } = { name, prompt };
  if (file?.size) {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 10 * 1024 * 1024)
      throw new Error("Choose a JPEG, PNG or WebP under 10 MB.");
    const url = URL.createObjectURL(file);
    try { changes.image = await catalogImage(url, 1024); }
    finally { URL.revokeObjectURL(url); }
  }
  const { data, error } = await createSupabaseBrowserClient().from("tryon_garments")
    .update(changes).eq("id", id).select("name,prompt,image").single();
  if (error) throw new Error("Could not update this garment.");
  return data as Pick<Garment, "name" | "prompt" | "image">;
}
