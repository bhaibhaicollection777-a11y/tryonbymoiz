import Link from "next/link";
import { Layers2 } from "lucide-react";
import { redirect } from "next/navigation";
import { brand } from "@/lib/brand";
import { getFittingRoomRole } from "@/lib/supabase/server";
import { getSetupStatus } from "@/lib/config";
import { LoginForm } from "@/components/login-form";

import { fittingRoomPath } from "@/lib/fitting-room-link";

export const dynamic = "force-dynamic";

export default async function Login({ searchParams }: { searchParams: Promise<{ brand?: string; garment?: string; next?: string }> }) {
  const { brand: slug, garment, next } = await searchParams;
  const role = await getFittingRoomRole();
  const returnPath = next === "owner" ? "/owner" : next === "retailer" ? "/retailers/access" : fittingRoomPath(slug, garment);
  if (role) redirect(next === "owner" && role !== "owner" ? "/" : returnPath);
  return (
    <main className="standalone-page">
      <Link href="/" className="wordmark">
        <span className="brand-mark">
          <Layers2 size={21} />
        </span>
        {brand.name}
      </Link>
      <section className="login-card">
        <p className="eyebrow">FITTING ROOM ACCESS</p>
        <h1>
          Welcome <em>back.</em>
        </h1>
        <p className="muted">Sign in to test your live fitting room.</p>
        <LoginForm configured={getSetupStatus().auth} returnPath={returnPath} />
        <div className="login-links">
          <Link href="/">Explore the demo</Link>
          <Link href="/setup">Project setup</Link>
        </div>
      </section>
      <p className="standalone-note">
        Use the account provided for your demo.
      </p>
    </main>
  );
}
