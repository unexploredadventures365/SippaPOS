"use client";

import { useEffect, useState } from "react";
import { supabase } from "./supabaseClient";
import type { Profile, StaffRole } from "./types";

interface AuthState {
  loading: boolean;
  profile: Profile | null;
  error: string | null;
}

/** Loads the current session's profile and enforces one of the required roles. */
export function useStaffAuth(requiredRole: StaffRole | StaffRole[]) {
  const [state, setState] = useState<AuthState>({ loading: true, profile: null, error: null });
  const allowed = Array.isArray(requiredRole) ? requiredRole : [requiredRole];

  useEffect(() => {
    let active = true;

    async function load() {
      const { data: sessionData } = await supabase.auth.getSession();
      const user = sessionData.session?.user;
      if (!user) {
        if (active) setState({ loading: false, profile: null, error: null });
        return;
      }
      const { data: profile, error } = await supabase
        .from("profiles")
        .select("id, full_name, role")
        .eq("id", user.id)
        .single();

      if (!active) return;
      if (error || !profile) {
        setState({ loading: false, profile: null, error: "No staff profile found for this account." });
        return;
      }
      if (!allowed.includes(profile.role)) {
        setState({ loading: false, profile: null, error: `This account is a "${profile.role}" account and can't access this portal.` });
        return;
      }
      setState({ loading: false, profile: profile as Profile, error: null });
    }

    load();
    const { data: sub } = supabase.auth.onAuthStateChange(() => load());
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(allowed)]);

  return state;
}
