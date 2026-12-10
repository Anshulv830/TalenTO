import { useCallback, useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { supabase } from "../supabase";
import { useAuth } from "../context/Auth";
import { toast } from "../components/Toast";

/** Saved jobs for the signed-in candidate. */
export function useSaved() {
  const { user, role } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const [ids, setIds] = useState(new Set());

  useEffect(() => {
    if (!supabase || !user || role !== "candidate") { setIds(new Set()); return; }
    supabase.from("saved_jobs").select("job_id").eq("candidate_id", user.id)
      .then(({ data }) => setIds(new Set((data || []).map((r) => r.job_id))));
  }, [user, role]);

  const toggle = useCallback(async (jobId) => {
    if (!user) { nav("/login", { state: { from: loc.pathname + loc.search, notice: "Please sign in to save jobs." } }); return; }
    if (role !== "candidate") { toast("Only candidate accounts can save jobs.", "info"); return; }
    const had = ids.has(jobId);
    const next = new Set(ids);
    had ? next.delete(jobId) : next.add(jobId);
    setIds(next);
    const { error } = had
      ? await supabase.from("saved_jobs").delete().eq("candidate_id", user.id).eq("job_id", jobId)
      : await supabase.from("saved_jobs").insert({ candidate_id: user.id, job_id: jobId });
    if (error) setIds(ids); // roll back
  }, [user, role, ids, nav, loc]);

  return { ids, toggle };
}
