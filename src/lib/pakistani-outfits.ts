export const fashionCategories = {
  office: "Office wear",
  party: "Party wear",
  top: "Tops",
  dress: "Fashion dresses",
} as const;

export function isFashionType(type: string): type is keyof typeof fashionCategories {
  return Object.hasOwn(fashionCategories, type);
}

export function showsDupatta(type: string) {
  return isOutfitType(type) && (type === "party" || !isFashionType(type));
}

export const outfitTypes = {
  office: { label: "Office wear", shape: "the tailored fit, lapels, button placement and trouser cut shown in the reference" },
  party: { label: "Party wear", shape: "the party outfit's silhouette, decorative details, layers and hem length" },
  top: { label: "Top", shape: "the reference neckline, sleeves, collar, cuffs and hem" },
  dress: { label: "Fashion dress", shape: "the dress's neckline, waistline, skirt shape and hem length" },
  lawn: { label: "Lawn suit", shape: "the lightweight kurta, matching trousers and the exact placement of the printed motifs" },
  coord: { label: "Two-piece co-ord", shape: "the matching top and trousers, keeping the same print and separate hems" },
  organza: { label: "Embroidered organza", shape: "the lined top, sheer organza layers, embroidered cuffs and separate trousers" },
  khaddar: { label: "Winter khaddar", shape: "the heavier kurta, straight trousers and woven or printed winter shawl" },
  marina: { label: "Winter marina", shape: "the winter kurta, straight trousers, and distinct shawl pattern and border" },
  velvet: { label: "Velvet formal", shape: "the velvet color, light-catching pile, long shirt and embroidered cuffs" },
  lehenga: { label: "Lehenga", shape: "the blouse and full flared skirt, including its waistband, pleats and hem border" },
  gharara: { label: "Gharara", shape: "the kameez and two separate trouser legs, keeping the gathered knee seam and lower-leg flare visible" },
  sharara: { label: "Sharara", shape: "the kameez and two separate wide trouser legs, preserving the continuous wide cut" },
  embroidered: { label: "Karhai / embroidered", shape: "the reference silhouette and exact embroidery placement at the neckline, cuffs and borders" },
  formal: { label: "Formal", shape: "the reference kameez length, coordinated bottom and fabric layering" },
  wedding: { label: "Wedding", shape: "the complete wedding outfit, including its reference layers, silhouette and decorated borders" },
  bridal: { label: "Bridal", shape: "the complete bridal ensemble, including the top and bottom silhouettes, zari or beadwork placement and heavy hem border" },
  shalwar: { label: "Shalwar kameez", shape: "the long kameez with separate trousers, preserving neckline, side openings and trouser shape" },
  anarkali: { label: "Anarkali / pishwas", shape: "the fitted bodice and continuous long flared silhouette, preserving panel lines and hem border" },
} as const;

export type OutfitType = keyof typeof outfitTypes;

export function isOutfitType(value: string): value is OutfitType {
  return Object.hasOwn(outfitTypes, value);
}

export function garmentPrompt(type: string, description: string, dupatta: string) {
  if (!isOutfitType(type)) {
    return `Substitute the current top with the garment in the reference image. Preserve its design, colors, pattern, neckline and sleeves. ${description}`;
  }
  if (type === "top") {
    return `Substitute the current top with the reference top. Preserve ${outfitTypes.top.shape}, color, fabric and pattern. Keep the original trousers or skirt, face, hair, pose and background. ${description}`;
  }
  const drape = !showsDupatta(type) ? "" : dupatta ? `Keep the reference dupatta draped ${dupatta}, preserving its transparency and borders.` :
    "Keep the reference dupatta and its drape if shown.";
  return `Substitute the current outfit with the ${outfitTypes[type].label} shown in the reference. Preserve ${outfitTypes[type].shape}. Keep the reference colors, motifs, fabric and closures. ${drape} Keep the person's face, hair, pose and background consistent. ${description}`;
}
