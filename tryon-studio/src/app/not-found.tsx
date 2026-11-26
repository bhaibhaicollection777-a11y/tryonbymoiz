import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="standalone-page">
      <section className="login-card">
        <h1>
          Let's head <em>back.</em>
        </h1>
        <p className="muted">This page could not be found.</p>
        <Link href="/" className={buttonVariants()}>
          Open fitting room
        </Link>
      </section>
    </main>
  );
}
