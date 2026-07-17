"use client";

import { FormEvent, ReactNode, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { useStaffAuth } from "@/lib/useStaffAuth";
import type { StaffRole } from "@/lib/types";

export default function StaffGate({
  role,
  portalName,
  accent,
  children,
}: {
  role: StaffRole | StaffRole[];
  portalName: string;
  accent: "coffee" | "sage";
  children: (opts: { fullName: string; signOut: () => void }) => ReactNode;
}) {
  const { loading, profile, error } = useStaffAuth(role);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFormError(null);
    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
    if (signInError) setFormError(signInError.message);
    setSubmitting(false);
  }

  async function signOut() {
    await supabase.auth.signOut();
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-ink-soft font-body">
        Loading {portalName}…
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <div className="w-full max-w-sm bg-paper-card border border-line rounded-2xl p-8 shadow-sm">
          <h1 className="font-display text-2xl font-semibold text-coffee-dark mb-1">
            {portalName}
          </h1>
          <p className="text-sm text-ink-soft mb-6">Sign in with your staff account.</p>
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-medium uppercase tracking-wide text-ink-soft mb-1">
                Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-line bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber"
              />
            </div>
            <div>
              <label className="block text-xs font-medium uppercase tracking-wide text-ink-soft mb-1">
                Password
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-lg border border-line bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber"
              />
            </div>
            {(formError || error) && (
              <p className="text-sm text-rust">{formError || error}</p>
            )}
            <button
              type="submit"
              disabled={submitting}
              className={`w-full rounded-lg py-2.5 text-sm font-semibold text-white transition ${
                accent === "coffee" ? "bg-coffee hover:bg-coffee-dark" : "bg-sage hover:bg-sage-dark"
              } disabled:opacity-60`}
            >
              {submitting ? "Signing in…" : "Sign in"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return <>{children({ fullName: profile.full_name, signOut })}</>;
}
