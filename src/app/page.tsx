import { TryonStudio } from "@/components/tryon-studio";
import { sampleGarments } from "@/lib/products";
import { brand } from "@/lib/brand";

export const dynamic = "force-dynamic";

export default function Home() {
  return <TryonStudio garments={sampleGarments} brandName={brand.name} />;
}
