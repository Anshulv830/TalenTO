import React, { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Search, SlidersHorizontal, X, BriefcaseBusiness, MapPin } from "lucide-react";
import { supabase, isSupabaseConfigured } from "../supabase";
import { JOB_COLUMNS, JOB_TYPES, WORK_MODES, categoryVariants, cleanCategory, safeTerm, setMeta } from "../lib/util";
import { useSaved } from "../lib/useSaved";
import { SuggestInput } from "../components/Extras";
import JobCard from "../components/JobCard";
import { Alert, Empty, PageHero } from "../components/ui";
import { Skeletons } from "../lib/motion.jsx";

const PAGE = 10;

export default function Jobs() {
  const [sp, setSp] = useSearchParams();
  const p = useMemo(() => Object.fromEntries(sp.entries()), [sp]);
  const page = Math.max(1, Number(p.page) || 1);

  const [jobs, setJobs] = useState(null);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState("");
  const [cats, setCats] = useState([]);
  const [kw, setKw] = useState(p.q || "");
  const [loc, setLoc] = useState(p.loc || "");
  const [open, setOpen] = useState(false);
  const saved = useSaved();
  useEffect(() => setMeta({ title: "Latest Jobs in India | Search & Apply Online | TalenTO Resourcing", description: "Explore the latest job vacancies across India. Search jobs by location, category, salary and work mode, and apply online with TalenTO Resourcing." }), []);
  useEffect(() => { setKw(p.q || ""); setLoc(p.loc || ""); }, [p.q, p.loc]);

  const set = (patch) => {
    const n = new URLSearchParams(sp);
    Object.entries(patch).forEach(([k, v]) => (v ? n.set(k, v) : n.delete(k)));
    if (!("page" in patch)) n.delete("page");
    setSp(n);
  };

  // category facet
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    supabase.from("jobs").select("category").eq("status", "published").limit(1000)
      .then(({ data }) => setCats([...new Set((data || []).map((r) => cleanCategory(r.category)).filter(Boolean))].sort()));
  }, []);

  // results
  useEffect(() => {
    if (!isSupabaseConfigured) { setJobs([]); return; }
    let live = true;
    setJobs(null); setError("");
    let q = supabase.from("jobs").select(JOB_COLUMNS, { count: "exact" })
      .eq("status", "published")
      .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`);
    const k = safeTerm(p.q);
    if (k) q = q.or(["title", "company_name", "location", "category", "short_description"].map((c) => `${c}.ilike.%${k}%`).join(","));
    const l = safeTerm(p.loc);
    if (l) q = q.ilike("location", `%${l}%`);
    if (p.category) q = q.in("category", categoryVariants(p.category));
    if (p.type) q = q.eq("job_type", p.type);
    if (p.mode) q = q.eq("work_mode", p.mode);
    if (p.posted) q = q.gte("published_at", new Date(Date.now() - Number(p.posted) * 864e5).toISOString());
    if (p.minsal) q = q.gte("salary_max", Number(p.minsal));
    q = p.sort === "salary"
      ? q.order("salary_max", { ascending: false, nullsFirst: false })
      : q.order("is_featured", { ascending: false }).order("published_at", { ascending: false, nullsFirst: false });
    q.range((page - 1) * PAGE, page * PAGE - 1).then(({ data, count, error: err }) => {
      if (!live) return;
      if (err) { setError("Could not load jobs. Please try again."); setJobs([]); return; }
      setJobs(data || []); setTotal(count || 0);
    });
    return () => { live = false; };
  }, [p.q, p.loc, p.category, p.type, p.mode, p.posted, p.minsal, p.sort, page]);

  const pages = Math.max(1, Math.ceil(total / PAGE));
  const hasFilter = ["q", "loc", "category", "type", "mode", "posted", "minsal"].some((k) => p[k]);

  return (
    <>
      <PageHero eyebrow="FIND YOUR NEXT ROLE" title={<>Explore <em>opportunities</em></>}>
        Browse openings across industries and apply in a few clicks.
      </PageHero>

      <div className="page">
        <div className="container">
          <form className="form-row" style={{ marginBottom: 6 }} onSubmit={(e) => { e.preventDefault(); set({ q: kw.trim(), loc: loc.trim() }); }}>
            <label className="search-bar">
              <Search size={19} />
              <SuggestInput ariaLabel="Job title, skill or company" placeholder="Job title, skill or company" value={kw} onChange={setKw} onPick={(t) => set({ q: t, loc: loc.trim() })} />
              {kw && <button type="button" aria-label="Clear" onClick={() => { setKw(""); set({ q: "" }); }}><X size={17} /></button>}
            </label>
            <div style={{ display: "flex", gap: 10 }}>
              <label className="search-bar" style={{ flex: 1 }}>
                <MapPin size={19} />
                <input aria-label="Location" placeholder="Location" value={loc} onChange={(e) => setLoc(e.target.value)} />
              </label>
              <button className="btn navy" style={{ minHeight: 54 }}>Search</button>
            </div>
          </form>

          <button className="btn outline-navy filter-toggle" onClick={() => setOpen(!open)}>
            <SlidersHorizontal size={16} /> Filters
          </button>

          <div className="jobs-layout" style={{ marginTop: 22 }}>
            <aside className={"filter-panel" + (open ? " open" : "")}>
              <div className="filter-title">
                <h3><SlidersHorizontal size={17} /> Filters</h3>
                {hasFilter && <button className="link-btn" onClick={() => { setKw(""); setLoc(""); setSp({}); }}>Clear all</button>}
              </div>
              <label className="field">Category
                <select value={p.category || ""} onChange={(e) => set({ category: e.target.value })}>
                  <option value="">All categories</option>
                  {cats.map((c) => <option key={c}>{c}</option>)}
                </select>
              </label>
              <label className="field">Job type
                <select value={p.type || ""} onChange={(e) => set({ type: e.target.value })}>
                  <option value="">All types</option>
                  {JOB_TYPES.map((c) => <option key={c}>{c}</option>)}
                </select>
              </label>
              <label className="field">Work mode
                <select value={p.mode || ""} onChange={(e) => set({ mode: e.target.value })}>
                  <option value="">All modes</option>
                  {WORK_MODES.map((c) => <option key={c}>{c}</option>)}
                </select>
              </label>
              <label className="field">Posted within
                <select value={p.posted || ""} onChange={(e) => set({ posted: e.target.value })}>
                  <option value="">Any time</option><option value="1">Last 24 hours</option><option value="7">Last 7 days</option><option value="30">Last 30 days</option>
                </select>
              </label>
              <label className="field">Minimum salary (per year)
                <select value={p.minsal || ""} onChange={(e) => set({ minsal: e.target.value })}>
                  <option value="">Any</option><option value="300000">₹3 LPA+</option><option value="600000">₹6 LPA+</option><option value="1000000">₹10 LPA+</option><option value="2000000">₹20 LPA+</option>
                </select>
              </label>
            </aside>

            <section aria-live="polite">
              <div className="results-toolbar" style={{ marginTop: 0 }}>
                <span><b>{total}</b> {total === 1 ? "job" : "jobs"} found</span>
                <label>Sort by
                  <select value={p.sort || ""} onChange={(e) => set({ sort: e.target.value })}>
                    <option value="">Latest</option>
                    <option value="salary">Highest salary</option>
                  </select>
                </label>
              </div>

              <Alert type="error">{error}</Alert>
              {jobs === null ? <Skeletons n={4} /> : jobs.length === 0 && !error ? (
                <Empty icon={BriefcaseBusiness} title="No jobs found">
                  Try a different keyword or clear some filters. New roles are published regularly.
                </Empty>
              ) : (
                <div className="job-list">
                  {jobs.map((j) => (
                    <JobCard key={j.id} job={j} saved={saved.ids.has(j.id)} onToggleSave={saved.toggle} />
                  ))}
                </div>
              )}

              {pages > 1 && (
                <nav className="pager" aria-label="Pagination">
                  <button className="btn small outline-navy" disabled={page <= 1} onClick={() => set({ page: String(page - 1) })}>Previous</button>
                  <span>Page {page} of {pages}</span>
                  <button className="btn small outline-navy" disabled={page >= pages} onClick={() => set({ page: String(page + 1) })}>Next</button>
                </nav>
              )}
            </section>
          </div>
        </div>
      </div>
    </>
  );
}
