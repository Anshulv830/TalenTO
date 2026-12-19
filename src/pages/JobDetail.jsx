import React, { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, MessageCircle, Timer, BriefcaseBusiness, CheckCircle2, Clock3, Globe2, GraduationCap, Heart, MapPin, Share2, Upload } from "lucide-react";
import { supabase, isSupabaseConfigured } from "../supabase";
import { useAuth } from "../context/Auth";
import { useSaved } from "../lib/useSaved";
import { daysLeft, dateLabel, friendlyError, jobStructuredData, JOB_COLUMNS, openResume, salaryLabel, setMeta, uploadResume, validateResume } from "../lib/util";
import { Alert, Empty, Loading, Spinner } from "../components/ui";
import { toast } from "../components/Toast";
import JobCard from "../components/JobCard";

export default function JobDetail() {
  const { id } = useParams();
  const { hash } = useLocation();
  const { user, role, profile, refreshProfile } = useAuth();
  const saved = useSaved();

  const [job, setJob] = useState(undefined);
  const [applied, setApplied] = useState(null); // null = unknown, false = no, object = existing
  const [note, setNote] = useState("");
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const [similar, setSimilar] = useState([]);

  useEffect(() => {
    if (!isSupabaseConfigured) { setJob(null); return; }
    supabase.from("jobs").select("*").eq("id", id).maybeSingle().then(({ data }) => {
      setJob(data || null);
      if (data) setMeta({ title: `${data.title} | TalenTO Resourcing`, description: data.short_description || `${data.title} at ${data.company_name || "TalenTO"}` });
    });
  }, [id]);

  useEffect(() => {
    if (!job || job.status !== "published") return;
    return jobStructuredData(job);
  }, [job]);

  useEffect(() => {
    if (!job?.category) { setSimilar([]); return; }
    supabase.from("jobs").select(JOB_COLUMNS).eq("status", "published").eq("category", job.category).neq("id", job.id)
      .order("published_at", { ascending: false, nullsFirst: false }).limit(3).then(({ data }) => setSimilar(data || []));
  }, [job]);

  const checkApplied = useCallback(async () => {
    if (!user || role !== "candidate") { setApplied(false); return; }
    const { data } = await supabase.from("applications").select("id,status,created_at").eq("job_id", id).eq("candidate_id", user.id).maybeSingle();
    setApplied(data || false);
  }, [user, role, id]);
  useEffect(() => { checkApplied(); }, [checkApplied]);

  useEffect(() => {
    if (hash === "#apply" && job) setTimeout(() => document.getElementById("apply")?.scrollIntoView({ behavior: "smooth" }), 120);
  }, [hash, job]);

  async function apply(e) {
    e.preventDefault();
    setMsg(null);
    let resumePath = profile?.resume_path || null;
    if (file) {
      const bad = validateResume(file);
      if (bad) { setMsg({ type: "error", text: bad }); return; }
    }
    if (!file && !resumePath) { setMsg({ type: "error", text: "Please upload your resume to apply." }); return; }
    setBusy(true);
    if (file) {
      const up = await uploadResume(user.id, file);
      if (up.error) { setBusy(false); setMsg({ type: "error", text: up.error }); return; }
      resumePath = up.path;
      refreshProfile();
    }
    const { error } = await supabase.from("applications").insert({
      job_id: id, candidate_id: user.id, cover_note: note.trim() || null, resume_path: resumePath
    });
    setBusy(false);
    if (error) { setMsg({ type: "error", text: friendlyError(error) }); return; }
    setMsg({ type: "success", text: "Application submitted successfully. You can track it from your dashboard." });
    setFile(null); setNote("");
    checkApplied();
  }

  const share = async () => {
    const url = window.location.href;
    try { if (navigator.share) await navigator.share({ title: job.title, url }); else { await navigator.clipboard.writeText(url); toast("Link copied to clipboard.", "success"); } } catch { /* cancelled */ }
  };

  if (job === undefined) return <div className="page"><Loading text="Loading job…" /></div>;
  if (!job) return (
    <div className="page"><div className="container">
      <Empty icon={BriefcaseBusiness} title="Job not found">This job may have been closed or removed.</Empty>
      <p style={{ textAlign: "center" }}><Link className="btn navy" to="/jobs">Browse all jobs</Link></p>
    </div></div>
  );

  const company = job.company_name || "Confidential Employer";
  const left = daysLeft(job.expires_at);
  const closed = job.status !== "published" || (job.expires_at && new Date(job.expires_at) < new Date());

  return (
    <div className="page">
      <div className="container">
        <Link to="/jobs" className="text-link" style={{ marginTop: 0, marginBottom: 18 }}><ArrowLeft size={16} /> Back to jobs</Link>

        <div className="detail-layout">
          <div>
            <div className="panel">
              <div className="detail-head">
                <div className="company-avatar" aria-hidden="true">{company.slice(0, 1).toUpperCase()}</div>
                <div>
                  <h1>{job.title}</h1>
                  <span className="muted">{company}</span>
                </div>
              </div>
              <div className="job-tags">
                <span><MapPin size={14} />{job.location || "India"}</span>
                <span><BriefcaseBusiness size={14} />{job.job_type || "Full-time"}</span>
                <span><Globe2 size={14} />{job.work_mode || "On-site"}</span>
                {job.experience && <span><GraduationCap size={14} />{job.experience}</span>}
                <span><Clock3 size={14} />Posted {dateLabel(job.published_at || job.created_at)}</span>
                {!closed && left !== null && left <= 7 && <span className="soon"><Timer size={14} />{left <= 1 ? "Closes today" : `Closes in ${left} days`}</span>}
              </div>
              <div className="form-actions">
                {role === "candidate" && (
                  <button className="btn outline-navy small" onClick={() => saved.toggle(job.id)}>
                    <Heart size={15} fill={saved.ids.has(job.id) ? "currentColor" : "none"} /> {saved.ids.has(job.id) ? "Saved" : "Save job"}
                  </button>
                )}
                <button className="btn outline-navy small" onClick={share}><Share2 size={15} /> Share</button>
                <a className="btn outline-navy small" target="_blank" rel="noopener noreferrer"
                   href={`https://wa.me/?text=${encodeURIComponent(`${job.title} at ${company} - ${window.location.href}`)}`}>
                  <MessageCircle size={15} /> WhatsApp
                </a>
              </div>
            </div>

            <div className="panel">
              <h2>Job description</h2>
              <p className="pre">{job.description || job.short_description || "Details will be shared during the hiring process."}</p>
            </div>
          </div>

          <aside className="detail-aside">
            <div className="panel">
              <h3>Job overview</h3>
              <ul className="facts">
                <li><span>Salary</span><b>{salaryLabel(job)}</b></li>
                <li><span>Job type</span><b>{job.job_type || "Full-time"}</b></li>
                <li><span>Work mode</span><b>{job.work_mode || "On-site"}</b></li>
                <li><span>Category</span><b>{job.category || "General"}</b></li>
                {job.experience && <li><span>Experience</span><b>{job.experience}</b></li>}
              </ul>
            </div>

            {(job.hr_name || job.hr_phone || job.hr_email) && (
              <div className="panel">
                <h3>HR Contact Details</h3>

                {job.hr_name && (
                  <p><b>HR Name:</b> {job.hr_name}</p>
                )}

                {job.hr_phone && (
                  <p>
                    <b>Mobile:</b>{" "}
                    <a href={`tel:${job.hr_phone}`}>{job.hr_phone}</a>
                  </p>
                )}

                {job.hr_email && (
                  <p>
                    <b>Email:</b>{" "}
                    <a href={`mailto:${job.hr_email}`}>{job.hr_email}</a>
                  </p>
                )}
              </div>
            )}

            <div className="panel" id="apply">
              <h3>Apply for this job</h3>
              {closed ? (
                <Alert type="info">This job is no longer accepting applications.</Alert>
              ) : job.apply_url ? (
                <>
                  <p>This job is listed by {job.source_name || company}. Continue to the original job website to apply.</p>
                  <a className="btn gold full" href={job.apply_url} target="_blank" rel="noopener noreferrer">Apply on original website <ArrowRight size={16} /></a>
                  {job.source_name && <p className="muted" style={{ fontSize: 12, marginTop: 10 }}>Job source: {job.source_name}</p>}
                </>
              ) : !user ? (
                <>
                  <p>Create a free candidate account or sign in to apply.</p>
                  <Link className="btn navy full" to="/login" state={{ from: `/jobs/${id}#apply`, notice: "Please sign in to apply." }}>Sign in to apply</Link>
                </>
              ) : role !== "candidate" ? (
                <Alert type="info">Only candidate accounts can apply for jobs.</Alert>
              ) : applied ? (
                <div className="apply-done">
                  <svg viewBox="0 0 52 52" width="64" height="64" aria-hidden="true"><circle cx="26" cy="26" r="24" /><path d="M15 27l8 8 15-17" /></svg>
                  <h4>{applied.status === "withdrawn" ? "Application withdrawn" : "Application submitted"}</h4>
                  <p>Applied on {dateLabel(applied.created_at)}. Status: <b style={{ textTransform: "capitalize" }}>{applied.status}</b></p>
                  <Link className="text-link" to="/dashboard">Track in dashboard <ArrowRight size={15} /></Link>
                </div>
              ) : (
                <form onSubmit={apply}>
                  {profile?.resume_path && !file && (
                    <p className="muted" style={{ fontSize: 13 }}>
                      Using your saved resume: <button type="button" className="link-btn" onClick={() => openResume(profile.resume_path)}>{profile.resume_name || "view"}</button>
                    </p>
                  )}
                  <label className="field">{profile?.resume_path ? "Upload a different resume (optional)" : "Resume (PDF, DOC, DOCX, max 5 MB)"}
                    <input type="file" accept=".pdf,.doc,.docx" onChange={(e) => setFile(e.target.files?.[0] || null)} />
                  </label>
                  <label className="field">Cover note (optional)
                    <textarea rows={4} maxLength={3000} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Tell the employer why you are a good fit" />
                  </label>
                  <Alert type={msg?.type}>{msg?.text}</Alert>
                  <button className="btn gold full" disabled={busy}>{busy ? <><Spinner /> Submitting…</> : <><Upload size={16} /> Submit application</>}</button>
                </form>
              )}
              {applied && msg?.type === "success" && null}
            </div>
          </aside>
        </div>

       {!closed && role !== "employer" && role !== "admin" && (job.apply_url || !applied) && (
          <div className="apply-bar">
            <div><b>{job.title}</b><small>{salaryLabel(job)}</small></div>
            {job.apply_url ? <a className="btn gold" href={job.apply_url} target="_blank" rel="noopener noreferrer">Apply on original website</a> : <button className="btn gold" onClick={() => document.getElementById("apply")?.scrollIntoView({ behavior: "smooth", block: "start" })}>{user ? "Apply now" : "Sign in to apply"}</button>}
          </div>
        )}

        {similar.length > 0 && (
          <section className="similar">
            <h2>Similar jobs</h2>
            <div className="job-list">
              {similar.map((j) => <JobCard key={j.id} job={j} saved={saved.ids.has(j.id)} onToggleSave={saved.toggle} />)}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
