import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { supabase } from "../supabase";

const Ctx = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadProfile = useCallback(async (user) => {
    if (!supabase || !user) { setProfile(null); return; }
    let data = null;
    // the profile row is created by a DB trigger right after sign-up, so retry briefly
    for (let i = 0; i < 4 && !data; i++) {
      const r = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
      data = r.data;
      if (!data) await new Promise((res) => setTimeout(res, 600));
    }
    setProfile(data || null);
  }, []);

  useEffect(() => {
    if (!supabase) { setLoading(false); return; }
    let alive = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!alive) return;
      setSession(data.session);
      await loadProfile(data.session?.user);
      if (alive) setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      // defer to avoid deadlocks inside the auth callback
      setTimeout(() => loadProfile(s?.user), 0);
    });
    return () => { alive = false; sub.subscription.unsubscribe(); };
  }, [loadProfile]);

  const value = useMemo(() => ({
    session,
    user: session?.user || null,
    profile,
    role: profile?.role || null,
    loading,
    refreshProfile: () => loadProfile(session?.user),
    signOut: async () => { await supabase?.auth.signOut(); setProfile(null); }
  }), [session, profile, loading, loadProfile]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);
