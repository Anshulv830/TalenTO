import React, { useCallback, useEffect, useState } from "react";
import { BriefcaseBusiness, Building2, ClipboardList, LayoutDashboard, Pencil, Plus, Trash2, Users, Download } from "lucide-react";
import { Link } from "react-router-dom";
import { supabase } from "../../supabase";
import { useAuth } from "../../context/Auth";
import { APPLICATION_STATUSES, dateLabel, friendlyError, openResume, downloadCsv } from "../../lib/util";
import { DashShell, Heading, Stat } from "../../components/Dash";
import JobForm from "../../components/JobForm";
import { Alert, Badge, Empty, Loading, Spinner } from "../../components/ui";
import { ask, toast } from "../../components/Toast";

export default function Employer() {
  const { user, profile } = useAuth();
  const [tab, setTab] = useState("overview");
  const [jobs, setJobs] = useState(null);
  const [apps, setApps] = useState(null);
  const [form, setForm] = useState(null); // null | {} (new) | job
  const [flash, setFlash] = useState("");
  const [jobFilter, setJobFilter] = useState("");

  const load = useCallback(() => {
    supabase.from("jobs").select("*").eq("employer_id", user.id).order("created_at", { ascending: false }).then(({ data }) => setJobs(data || []));
    supabase.from("applications")
      .select("id,status,created_at,cover_note,resume_path,job_id,jobs!inner(id,title,employer_id),profiles(full_name,email,phone,city,headline,skills,experience_years)")
      .eq("jobs.employer_id", user.id).order("created_at", { ascending: false })
      .then(({ data }) => setApps(data || []));
  }, [user.id]);
  useEffect(load, [load]);

  const items = [
    { key: "overview", label: "Overview", icon: LayoutDashboard },
    { key: "jobs", label: "My jobs", icon: BriefcaseBusiness, count: 0 },
    { key: "applicants", label: "Applicants", icon: Users, count: (apps || []).filter((a) => a.status === "submitted").length },
    { key: "profile", label: "Company profile", icon: Building2 }
  ];

  async function setStatus(id, status) {
    const { error } = await supabase.from("applications").update({ status }).eq("id", id);
    if (error) toast(friendlyError(error), "error"); else setApps((l) => l.map((a) => (a.id === id ? { ...a, status } : a)));
  }
  async function closeJob(id) {
    const { error } = await supabase.from("jobs").update({ status: "closed" }).eq("id", id);
    if (error) toast(friendlyError(error), "error"); else load();
  }
  async function delJob(id) {
    if (!(await ask("Delete this job and all its applications? This cannot be undone.", "Delete job"))) return;
    const { error } = await supabase.from("jobs").delete().eq("id", id);
    if (error) toast(friendlyError(error), "error"); else load();
  }

  const shown = (apps || []).filter((a) => !jobFilter || a.job_id === jobFilter);
  const newJobBtn = <button className="btn navy" onClick={() => setForm({})}><Plus size={16} /> Post a job</button>;

  return (
    <DashShell items={items} tab={tab} setTab={setTab}>
      {flash && <Alert type="success">{flash}</Alert>}

      {tab === "overview" && (
        <>
          <Heading title="Employer overview" action={newJobBtn}>Manage your openings and applicants.</Heading>
          <div className="stat-grid">
            <Stat icon={BriefcaseBusiness} value={jobs?.length ?? "–"} label="Total jobs" />
            <Stat icon={ClipboardList} value={jobs ? jobs.filter((j) => j.status === "pending").length : "–"} label="Awaiting review" />
            <Stat icon={BriefcaseBusiness} value={jobs ? jobs.filter((j) => j.status === "published").length : "–"} label="Live jobs" />
            <Stat icon={Users} value={apps?.length ?? "–"} label="Applicants" />
          </div>
          <div className="panel">
            <h3>Latest applicants</h3>
            {apps === null ? <Loading /> : apps.length === 0 ? <Empty icon={Users} title="No applicants yet">Applicants appear here once your jobs are live.</Empty> :
              apps.slice(0, 5).map((a) => (
                <div className="row-card" key={a.id}>
                  <div className="cell-title"><b>{a.profiles?.full_name || "Candidate"}</b><span>{a.jobs?.title} · {dateLabel(a.created_at)}</span></div>
                  <Badge value={a.status} />
                </div>
              ))}
          </div>
        </>
      )}

      {tab === "jobs" && (
        <>
          <Heading title="My jobs" action={newJobBtn} />
          {jobs === null ? <Loading /> : jobs.length === 0 ? <div className="panel"><Empty icon={BriefcaseBusiness} title="No jobs posted">Post your first job. It goes live after a quick review.</Empty></div> : (
            <div className="table-wrap"><table className="table">
              <thead><tr><th>Job</th><th>Status</th><th>Posted</th><th>Actions</th></tr></thead>
              <tbody>
                {jobs.map((j) => (
                  <tr key={j.id}>
                    <td><div className="cell-title"><b>{j.status === "published" ? <Link to={`/jobs/${j.id}`}>{j.title}</Link> : j.title}</b><span>{j.location || "India"} · {j.job_type}</span></div></td>
                    <td><Badge value={j.status} /></td>
                    <td>{dateLabel(j.created_at)}</td>
                    <td><div className="actions">
                      <button className="btn outline-navy small" onClick={() => setForm(j)}><Pencil size={13} /> Edit</button>
                      {j.status === "published" && <button className="btn outline-navy small" onClick={() => closeJob(j.id)}>Close</button>}
                      <button className="btn danger small" onClick={() => delJob(j.id)}><Trash2 size={13} /></button>
                    </div></td>
                  </tr>
                ))}
              </tbody>
            </table></div>
          )}
        </>
      )}

      {tab === "applicants" && (
        <>
          <Heading title="Applicants" action={
            <button className="btn outline-navy small" onClick={() => downloadCsv("applicants.csv", shown.map((a) => ({
              Candidate: a.profiles?.full_name, Email: a.profiles?.email, Phone: a.profiles?.phone, Job: a.jobs?.title, Status: a.status, Applied: dateLabel(a.created_at)
            })))}><Download size={14} /> Export CSV</button>
          } />
          <div className="toolbar">
            <select className="input" value={jobFilter} onChange={(e) => setJobFilter(e.target.value)}>
              <option value="">All jobs</option>
              {(jobs || []).map((j) => <option key={j.id} value={j.id}>{j.title}</option>)}
            </select>
          </div>
          {apps === null ? <Loading /> : shown.length === 0 ? <div className="panel"><Empty icon={Users} title="No applicants">No one has applied yet.</Empty></div> : (
            <div className="table-wrap"><table className="table">
              <thead><tr><th>Candidate</th><th>Job</th><th>Contact</th><th>Resume</th><th>Status</th></tr></thead>
              <tbody>
                {shown.map((a) => (
                  <tr key={a.id}>
                    <td><div className="cell-title"><b>{a.profiles?.full_name || "Candidate"}</b><span>{a.profiles?.headline || a.profiles?.city || ""}</span>{a.cover_note && <span title={a.cover_note}>“{a.cover_note.slice(0, 70)}{a.cover_note.length > 70 ? "…" : ""}”</span>}</div></td>
                    <td>{a.jobs?.title}<br /><span className="muted" style={{ fontSize: 12 }}>{dateLabel(a.created_at)}</span></td>
                    <td style={{ fontSize: 13 }}>{a.profiles?.email}<br />{a.profiles?.phone}</td>
                    <td>{a.resume_path ? <button className="btn outline-navy small" onClick={() => openResume(a.resume_path)}>Open</button> : "–"}</td>
                    <td>
                      {a.status === "withdrawn" ? <Badge value="withdrawn" /> : (
                        <select value={a.status} onChange={(e) => setStatus(a.id, e.target.value)} aria-label="Application status">
                          {APPLICATION_STATUSES.filter((s) => s !== "withdrawn").map((s) => <option key={s} value={s}>{s}</option>)}
                        </select>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table></div>
          )}
        </>
      )}

      {tab === "profile" && <CompanyProfile />}

      {form && (
        <JobForm job={form.id ? form : null} user={user} profile={profile} onClose={() => setForm(null)}
          onSaved={(m) => { setForm(null); setFlash(m); load(); setTab("jobs"); setTimeout(() => setFlash(""), 6000); }} />
      )}
    </DashShell>
  );
}

function CompanyProfile() {
  const { user, profile, refreshProfile } = useAuth();
  const [f, setF] = useState({ full_name: profile.full_name || "", phone: profile.phone || "", company_name: profile.company_name || "", company_website: profile.company_website || "" });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const upd = (e) => setF((x) => ({ ...x, [e.target.name]: e.target.value }));
  async function save(e) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    const { error } = await supabase.from("profiles").update({
      full_name: f.full_name.trim(), phone: f.phone.trim() || null, company_name: f.company_name.trim() || null, company_website: f.company_website.trim() || null
    }).eq("id", user.id);
    setBusy(false);
    if (error) setMsg({ type: "error", text: friendlyError(error) }); else { setMsg({ type: "success", text: "Saved." }); refreshProfile(); }
  }
  return (
    <>
      <Heading title="Company profile" />
      <form className="panel" onSubmit={save}>
        <div className="form-row">
          <label className="field">Company name<input required name="company_name" value={f.company_name} onChange={upd} /></label>
          <label className="field">Website<input name="company_website" type="url" value={f.company_website} onChange={upd} placeholder="https://" /></label>
        </div>
        <div className="form-row">
          <label className="field">Contact person<input required name="full_name" value={f.full_name} onChange={upd} /></label>
          <label className="field">Phone<input name="phone" type="tel" value={f.phone} onChange={upd} /></label>
        </div>
        <label className="field">Email<input value={profile.email || ""} disabled /></label>
        <Alert type={msg?.type}>{msg?.text}</Alert>
        <button className="btn navy" disabled={busy}>{busy ? <><Spinner /> Saving…</> : "Save"}</button>
      </form>
    </>
  );
}
