"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, LogIn } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";

export function LoginForm({ configured, returnPath }: { configured: boolean; returnPath: string }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    const fields = new FormData(event.currentTarget);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: String(fields.get("email") || "").trim(),
        password: String(fields.get("password") || ""),
      });
      if (error) throw new Error(error.message);
      router.push(returnPath);
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Sign-in failed. Try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="form-stack" onSubmit={submit}>
      <label className="field-label">
        Email address
        <input
          name="email"
          type="email"
          autoComplete="username"
          placeholder="you@yourbrand.com"
          required
          disabled={!configured}
        />
      </label>
      <label className="field-label">
        Password
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          required
          disabled={!configured}
        />
      </label>
      {error && (
        <p className="error-message" role="alert">
          {error}
        </p>
      )}
      {!configured && (
        <p className="session-message">
          Add the Supabase connection in project setup to enable sign-in.
        </p>
      )}
      <Button type="submit" disabled={!configured || busy}>
        {busy ? (
          <LoaderCircle size={18} className="spin" />
        ) : (
          <LogIn size={18} />
        )}
        Sign in
      </Button>
    </form>
  );
}
