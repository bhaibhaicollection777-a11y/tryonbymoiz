import { fashionCategories, garmentPrompt, isFashionType, type OutfitType } from "@/lib/pakistani-outfits";

export type Garment = {
  id: string;
  name: string;
  category: "Outerwear" | "Essentials" | "Pakistani wear";
  outfitType?: string;
  color: string;
  image: string;
  prompt: string;
  sample: boolean;
};

export function garmentCategory(garment: Garment) {
  const type = garment.outfitType;
  return type && isFashionType(type)
    ? fashionCategories[type]
    : garment.category;
}

const fashionSamples = [
  { type: "office", name: "Taupe tailored office suit", color: "Taupe",
    details: "Taupe single-button blazer over a cream shell with matching straight-leg trousers." },
  { type: "party", name: "Plum embroidered party suit", color: "Plum",
    details: "Plum embroidered long kurta, straight trousers and a sheer matching dupatta." },
  { type: "top", name: "Dusty blue pleated blouse", color: "Dusty blue",
    details: "Long sleeves, fine front pleats and button cuffs." },
  { type: "dress", name: "Sage floral midi dress", color: "Sage",
    details: "Long sleeves, small floral print, softly belted waist and flowing midi-length skirt." },
] as const;

const pakistaniSamples: { type: OutfitType; name: string; color: string; details: string }[] = [
  { type: "lehenga", name: "Emerald embroidered lehenga", color: "Emerald", details: "Emerald blouse and skirt with gold floral threadwork, long sleeves and a gold edged dupatta." },
  { type: "gharara", name: "Plum gharara", color: "Deep plum", details: "Plum short kameez, embroidered split trousers with a gold band and gathered flare at each knee, and a sheer matching dupatta." },
  { type: "embroidered", name: "Ivory karhai suit", color: "Ivory", details: "Ivory long kameez with floral embroidery, straight trousers, scalloped hem and sheer dupatta." },
  { type: "formal", name: "Navy formal suit", color: "Navy", details: "Navy shalwar kameez with silver floral embroidery, gathered trouser ankles and a silver patterned scarf border." },
  { type: "wedding", name: "Coral wedding anarkali", color: "Coral", details: "Long coral anarkali with fitted bodice, panelled flare, gold hem and matching dupatta." },
  { type: "bridal", name: "Maroon bridal lehenga", color: "Maroon", details: "Maroon blouse and voluminous bridal skirt with dense gold zari, a tiered hem border and red dupatta." },
  { type: "lawn", name: "Teal printed lawn three-piece", color: "Muted teal", details: "Teal block-printed long kurta, narrow pants and light floral dupatta." },
  { type: "coord", name: "Lavender lawn co-ord", color: "Lavender", details: "Keep the lavender two-piece set with white botanical motifs; the reference has no dupatta." },
  { type: "organza", name: "Blue embroidered organza", color: "Powder blue", details: "Powder blue festive suit with a lined long shirt, embroidered cuffs, straight trousers and sheer dupatta." },
  { type: "khaddar", name: "Burgundy khaddar three-piece", color: "Burgundy", details: "Printed burgundy long winter kurta, straight trousers and geometric patterned shawl." },
  { type: "marina", name: "Olive vintage marina suit", color: "Olive", details: "Dark olive winter kurta, straight trousers and a vintage floral shawl with textured edges." },
  { type: "velvet", name: "Wine embroidered velvet formal", color: "Wine", details: "Deep wine velvet long shirt with gold motifs on the cuffs, straight trousers and a sheer gold-bordered dupatta." },
];

export const sampleGarments: Garment[] = [
  ...pakistaniSamples.map(({ type, name, color, details }, index): Garment => ({
    id: type, name, color, outfitType: type, category: "Pakistani wear",
    image: `/garments/pakistani/outfit-${index}.webp`,
    prompt: garmentPrompt(type, details, type === "coord" ? "" : "over one shoulder"),
    sample: true,
  })),
  ...fashionSamples.map(({ type, name, color, details }): Garment => ({
    id: type, name, color, outfitType: type, category: "Essentials",
    image: `/garments/fashion/${type}.webp`,
    prompt: garmentPrompt(type, details, type === "party" ? "over one shoulder" : ""),
    sample: true,
  })),
  {
    id: "bomber",
    name: "The bomber jacket",
    category: "Outerwear",
    color: "Black",
    image: "/garments/decart-bomber.png",
    prompt:
      "Substitute the current top with the black zip-front bomber jacket in the reference image, preserving its fabric, blue chest logo, sleeves and ribbed cuffs.",
    sample: true,
  },
  {
    id: "crewneck",
    name: "The everyday crewneck",
    category: "Essentials",
    color: "Heather grey",
    image: "/garments/decart-crewneck.png",
    prompt:
      "Substitute the current top with the grey crewneck sweatshirt in the reference image, preserving the large blue cross logo and DECART lettering on the front.",
    sample: true,
  },
  {
    id: "hoodie",
    name: "The relaxed hoodie",
    category: "Essentials",
    color: "Midnight navy",
    image: "/garments/decart-hoodie.png",
    prompt:
      "Substitute the current top with the navy pullover hoodie in the reference image, preserving the white chest logo, kangaroo pocket, hood and relaxed shape.",
    sample: true,
  },
  {
    id: "polo",
    name: "The classic polo",
    category: "Essentials",
    color: "Navy blue",
    image: "/garments/decart-polo.png",
    prompt:
      "Substitute the current top with the navy short-sleeve polo shirt in the reference image, preserving its white chest logo, collar and button placket.",
    sample: true,
  },
  {
    id: "rainjacket",
    name: "The rain jacket",
    category: "Outerwear",
    color: "Sunshine yellow",
    image: "/garments/decart-rainjacket.png",
    prompt:
      "Substitute the current top with the yellow hooded rain jacket in the reference image, preserving the grey chest logo, zip front and weatherproof fabric.",
    sample: true,
  },
];
