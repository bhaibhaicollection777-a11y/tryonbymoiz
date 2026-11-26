import { TryonStudio } from "@/components/tryon-studio";
import { getCostPerSecond, getSetupStatus } from "@/lib/config";
import { getFittingRoomRole } from "@/lib/supabase/server";

import { isSavedGarmentId } from "@/lib/fitting-room-link";

export const dynamic = "force-dynamic";

export default async function Home({ searchParams }: { searchParams: Promise<{ brand?: string; garment?: string }> }) {
  const { brand, garment } = await searchParams;
  const catalogSlug = typeof brand === "string" && /^[a-z0-9][a-z0-9-]{0,49}$/.test(brand) ? brand : undefined;
  const setup = getSetupStatus();
  const role = setup.auth && setup.owner ? await getFittingRoomRole() : null;
  return (
    <TryonStudio
      setup={setup}
      catalogSlug={catalogSlug}
      garmentId={isSavedGarmentId(garment) ? garment : undefined}
      isOwner={role === "owner"}
      isTester={role === "tester"}
      costPerSecond={getCostPerSecond()}
    />
  );
}
