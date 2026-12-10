import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BriefcaseBusiness, FileText, Heart, LayoutDashboard, Receipt, Trash2, Upload, UserRound } from "lucide-react";
import { supabase } from "../../supabase";
import { useAuth } from "../../context/Auth";
import { dateLabel, friendlyError, money, openResume, profileStrength, uploadResume } from "../../lib/util";
import { DashShell, Heading, Meter, Stat, Stepper } from "../../components/Dash";
import JobCard from "../../components/JobCard";
import { Alert, Badge, Empty, Loading, Spinner } from "../../components/ui";
import { ask, toast } from "../../components/Toast";

export default function Candidate() {
  const { user, profile } = useAuth();
  const strength = profileStrength(profile);
  const [tab, setTab] = useState("overview");
  const [apps, setApps] = useState(null);
  const [savedJobs, setSavedJobs] = useState(null);
  const [orders, setOrders] = useState(null);

  const load = useCallback(() => {
    supabase.from("applications").select("id,status,created_at,job_id,jobs(id,title,company_name,location)").eq("candidate_id", user.id).order("created_at", { ascending: false }).then(({ data }) => setApps(data || []));
    supabase.from("saved_jobs").select("job_id,jobs(*)").eq("candidate_id", user.id).order("created_at", { ascending: false }).then(({ data }) => setSavedJobs((data || []).filter((r) => r.jobs)));
    supabase.from("service_orders").select("id,amount_inr,status,utr,created_at,services(name)").eq("user_id", user.id).order("created_at", { ascending: false }).then(({ data }) => setOrders(data || []));
  }, [user.id]);
  useEffect(load, [load]);

  const active = (apps || []).filter((a) => ["shortlisted", "interview", "selected"].includes(a.status)).length;
  const items = [
    { key: "overview", label: "Overview", icon: LayoutDashboard },
    { key: "applications", label: "Applications", icon: BriefcaseBusiness, count: apps?.length || 0 },
    { key: "saved", label: "Saved jobs", icon: Heart },
    { key: "profile", label: "Profile & resume", icon: UserRound },
    { key: "orders", label: "My orders", icon: Receipt }
  ];

  return (
    <DashShell items={items} tab={tab} setTab={setTab}>
      {tab === "overview" && (
        <>
          <Heading title="Overview">Track your job search at a glance.</Heading>
          <div className="stat-grid">
            <Stat icon={BriefcaseBusiness} value={apps?.length ?? "–"} label="Applications" />
            <Stat icon={FileText} value={apps ? active : "–"} label="Shortlisted / interviews" />
            <Stat icon={Heart} value={savedJobs?.length ?? "–"} label="Saved jobs" />
            <Stat icon={Receipt} value={orders?.length ?? "–"} label="Service orders" />
          </div>
          <div className="panel"><Meter percent={strength.percent} hint={strength.missing} onFix={() => setTab("profile")} /></div>
          <div className="panel">
            <h3>Recent applications</h3>
            <Applications apps={(apps || []).slice(0, 5)} loading={apps === null} reload={load} compact />
          </div>
          <div className="form-actions">
            <Link className="btn navy" to="/jobs">Find more jobs</Link>
            <Link className="btn outline-navy" to="/services">Career services</Link>
          </div>
        </>
      )}
      {tab === "applications" && (<><Heading title="My applications" /><div className="panel"><Applications apps={apps || []} loading={apps === null} reload={load} /></div></>)}
      {tab === "saved" && (
        <>
          <Heading title="Saved jobs" />
          {savedJobs === null ? <Loading /> : savedJobs.length === 0 ? <div className="panel"><Empty icon={Heart} title="No saved jobs">Tap the heart on any job to save it for later.</Empty></div> : (
            <div className="job-list">
              {savedJobs.map((r) => (
                <JobCard key={r.job_id} job={r.jobs} saved onToggleSave={async (id) => {
                  await supabase.from("saved_jobs").delete().eq("candidate_id", user.id).eq("job_id", id);
                  setSavedJobs((l) => l.filter((x) => x.job_id !== id));
                }} />
              ))}
            </div>
          )}
        </>
      )}
      {tab === "profile" && <Profile />}
      {tab === "orders" && (
        <>
          <Heading title="My orders" action={<Link className="btn navy small" to="/services">Browse services</Link>} />
          <div className="panel">
            {orders === null ? <Loading /> : orders.length === 0 ? <Empty icon={Receipt} title="No orders yet">Career services you order will appear here.</Empty> : (
              orders.map((o) => (
                <div className="row-card" key={o.id}>
                  <div className="cell-title"><b>{o.services?.name || "Service"}</b><span>{dateLabel(o.created_at)} · {money(o.amount_inr)} · UTR {o.utr || "–"}</span></div>
                  <Badge value={o.status} />
                </div>
              ))
            )}
          </div>
        </>
      )}
    </DashShell>
  );
}

function Applications({ apps, loading, reload, compact }) {
  const [busy, setBusy] = useState("");
  if (loading) return <Loading />;
  if (apps.length === 0) return <Empty icon={BriefcaseBusiness} title="No applications yet">Apply to a job and you can follow its progress here.</Empty>;
  async function withdraw(id) {
    if (!(await ask("Withdraw this application?", "Withdraw"))) return;
    setBusy(id);
    const { error } = await supabase.from("applications").update({ status: "withdrawn" }).eq("id", id);
    setBusy("");
    if (error) toast(friendlyError(error), "error"); else reload();
  }
  return apps.map((a) => (
    <div className="row-card app-row" key={a.id}>
      <div className="cell-title">
        <b>{a.jobs ? <Link to={`/jobs/${a.jobs.id}`}>{a.jobs.title}</Link> : "Job no longer available"}</b>
        <span>{a.jobs?.company_name || "Employer"} · Applied {dateLabel(a.created_at)}</span>
      </div>
      <div className="actions" style={{ display: "flex", gap: 10, alignItems: "center" }}>
        <Badge value={a.status} />
        {!compact && ["submitted", "reviewed"].includes(a.status) && (
          <button className="btn danger small" disabled={busy === a.id} onClick={() => withdraw(a.id)}>Withdraw</button>
        )}
      </div>
      {!compact && <Stepper status={a.status} />}
    </div>
  ));
}

function Profile() {
  const { user, profile, refreshProfile } = useAuth();
  const [f, setF] = useState({
    full_name: profile.full_name || "", phone: profile.phone || "", city: profile.city || "",
    headline: profile.headline || "", skills: profile.skills || "", experience_years: profile.experience_years ?? ""
  });
  const [busy, setBusy] = useState(false);
  const [upBusy, setUpBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const upd = (e) => setF((x) => ({ ...x, [e.target.name]: e.target.value }));

  async function save(e) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    const { error } = await supabase.from("profiles").update({
      full_name: f.full_name.trim(), phone: f.phone.trim() || null, city: f.city.trim() || null,
      headline: f.headline.trim() || null, skills: f.skills.trim() || null,
      experience_years: f.experience_years === "" ? null : Number(f.experience_years)
    }).eq("id", user.id);
    setBusy(false);
    if (error) setMsg({ type: "error", text: friendlyError(error) });
    else { setMsg({ type: "success", text: "Profile saved." }); refreshProfile(); }
  }

  async function upload(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUpBusy(true); setMsg(null);
    const res = await uploadResume(user.id, file);
    setUpBusy(false);
    if (res.error) setMsg({ type: "error", text: res.error });
    else { setMsg({ type: "success", text: "Resume uploaded." }); refreshProfile(); }
  }

  async function removeResume() {
    if (!(await ask("Remove your saved resume?", "Remove"))) return;
    await supabase.storage.from("resumes").remove([profile.resume_path]);
    const { error } = await supabase.from("profiles").update({ resume_path: null, resume_name: null }).eq("id", user.id);
    if (error) { toast(friendlyError(error), "error"); return; }
    toast("Resume removed.", "success");
    refreshProfile();
  }

  return (
    <>
      <Heading title="Profile & resume">Keep your details up to date so employers can reach you.</Heading>
      <div className="panel">
        <h3>Resume</h3>
        {profile.resume_path ? (
          <div className="row-card" style={{ borderTop: 0, paddingTop: 0 }}>
            <div className="cell-title"><b>{profile.resume_name || "Your resume"}</b><span>Stored privately</span></div>
            <div className="actions" style={{ display: "flex", gap: 8 }}>
              <button className="btn outline-navy small" onClick={() => openResume(profile.resume_path)}>View</button>
              <button className="btn danger small" onClick={removeResume}><Trash2 size={14} /> Remove</button>
            </div>
          </div>
        ) : <p>No resume uploaded yet.</p>}
        <label className="btn gold small" style={{ cursor: "pointer" }}>
          {upBusy ? <Spinner /> : <Upload size={15} />} {profile.resume_path ? "Replace resume" : "Upload resume"}
          <input type="file" hidden accept=".pdf,.doc,.docx" onChange={upload} disabled={upBusy} />
        </label>
        <p className="muted" style={{ fontSize: 13, marginTop: 10 }}>PDF, DOC or DOCX, up to 5 MB.</p>
      </div>
      <form className="panel" onSubmit={save}>
        <h3>Personal details</h3>
        <div className="form-row">
          <label className="field">Full name<input required name="full_name" value={f.full_name} onChange={upd} /></label>
          <label className="field">Email<input value={profile.email || ""} disabled /></label>
        </div>
        <div className="form-row">
          <label className="field">Phone<input name="phone" type="tel" value={f.phone} onChange={upd} /></label>
          <label className="field">City<input name="city" value={f.city} onChange={upd} /></label>
        </div>
        <label className="field">Professional headline<input name="headline" maxLength={140} value={f.headline} onChange={upd} placeholder="e.g. Customer support executive with 3 years experience" /></label>
        <div className="form-row">
          <label className="field">Skills<input name="skills" value={f.skills} onChange={upd} placeholder="Comma separated" /></label>
          <label className="field">Experience (years)<input name="experience_years" type="number" min="0" max="60" step="0.5" value={f.experience_years} onChange={upd} /></label>
        </div>
        <Alert type={msg?.type}>{msg?.text}</Alert>
        <button className="btn navy" disabled={busy}>{busy ? <><Spinner /> Saving…</> : "Save profile"}</button>
      </form>
    </>
  );
}
