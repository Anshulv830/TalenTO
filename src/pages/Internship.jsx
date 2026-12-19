import React, { useEffect, useState } from "react";
import { BadgeCheck, CalendarClock, CheckCircle2, GraduationCap, IndianRupee, MapPin, Send, Users } from "lucide-react";
import { supabase, isSupabaseConfigured } from "../supabase";
import { useAuth } from "../context/Auth";
import { PageHero, Loading, Empty, Modal, Alert, Spinner } from "../components/ui";
import { cleanStipend, daysLeft, dateLabel, friendlyError, setMeta } from "../lib/util";
import { toast } from "../components/Toast";

const YEARS = ["1st year", "2nd year", "3rd year", "4th year", "Final year / graduated", "Postgraduate"];

export default function Internship() {
  const [list, setList] = useState(null);
  const [apply, setApply] = useState(null);

  useEffect(() => {
    setMeta({ title: "Internship Program | TalenTO Resourcing", description: "Apply for the TalenTO Internship Program and start your career with real experience." });
    if (!isSupabaseConfigured) { setList([]); return; }
    supabase.from("internship_programs").select("*").eq("is_active", true).order("sort_order").order("created_at", { ascending: false })
      .then(({ data }) => setList(data || []), () => setList([]));
  }, []);

  return (
    <>
      <PageHero eyebrow="Internship Program" title={<>Start your career with <em>TalenTO</em></>}>
        Practical internships run by TalenTO Resourcing. Pick a track, apply in two minutes, and our team will contact you.
      </PageHero>
      <section className="page">
        <div className="container">
          <ol className="intern-steps">
            <li><b>1</b><span>Choose a track and fill the short form</span></li>
            <li><b>2</b><span>Our team reviews your application</span></li>
            <li><b>3</b><span>Shortlisted candidates get a call or email</span></li>
          </ol>

          {list === null ? <Loading /> : list.length === 0 ? (
            <div className="panel"><Empty icon={GraduationCap} title="Applications are not open right now">New internship tracks will be announced here soon. Follow us on WhatsApp for updates.</Empty></div>
          ) : (
            <div className="intern-grid">
              {list.map((p) => <ProgramCard key={p.id} p={p} onApply={() => setApply(p)} />)}
            </div>
          )}
        </div>
      </section>
      {apply && <ApplyModal programs={list} start={apply} onClose={() => setApply(null)} />}
    </>
  );
}

function ProgramCard({ p, onApply }) {
  const left = p.deadline ? daysLeft(p.deadline + "T23:59:59") : null;
  const closed = left !== null && left < 0;
  return (
    <article className="panel intern-card">
      <div className="intern-top">
        {p.domain && <span className="intern-domain">{p.domain}</span>}
        {!closed && left !== null && left <= 7 && <span className="soon">{left <= 1 ? "Closes today" : `Closes in ${left} days`}</span>}
      </div>
      <h3>{p.title}</h3>
      {p.description && <p className="pre muted">{p.description}</p>}
      <ul className="intern-meta">
        {p.duration && <li><CalendarClock size={15} />{p.duration}</li>}
        <li><MapPin size={15} />{p.mode || "Remote"}</li>
        <li><IndianRupee size={15} />{cleanStipend(p.stipend) || "Unpaid / certificate based"}</li>
        {p.seats ? <li><Users size={15} />{p.seats} seats</li> : null}
      </ul>
      {p.perks?.length > 0 && <ul className="intern-perks">{p.perks.map((x) => <li key={x}><BadgeCheck size={15} />{x}</li>)}</ul>}
      {p.eligibility && <p className="intern-elig"><b>Who can apply:</b> {p.eligibility}</p>}
      <div className="intern-foot">
        {p.deadline && <small>Last date: {dateLabel(p.deadline)}</small>}
        <button className="btn gold" disabled={closed} onClick={onApply}>{closed ? "Closed" : <>Apply now <Send size={15} /></>}</button>
      </div>
    </article>
  );
}

function ApplyModal({ programs, start, onClose }) {
  const { user, profile } = useAuth();
  const [f, setF] = useState({
    program_id: start.id, full_name: profile?.full_name || "", email: user?.email || "", phone: profile?.phone || "",
    college: "", course: "", year_of_study: YEARS[0], city: profile?.city || "", why: "", resume_link: "", hp: ""
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState(false);
  const upd = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const open = programs.filter((p) => !p.deadline || daysLeft(p.deadline + "T23:59:59") >= 0);

  async function submit(e) {
    e.preventDefault();
    if (f.hp) { setDone(true); return; } // bot trap
    setErr("");
    if (f.resume_link && !/^https?:\/\//i.test(f.resume_link.trim())) { setErr("Resume link must start with http:// or https://"); return; }
    setBusy(true);
    const { hp, ...row } = f;
    Object.keys(row).forEach((k) => { if (typeof row[k] === "string") row[k] = row[k].trim() || null; });
    const { error } = await supabase.from("internship_applications").insert(row);
    setBusy(false);
    if (error) {
      setErr(error.code === "23505" ? "You have already applied to this program with this email." : friendlyError(error));
      return;
    }
    setDone(true);
    toast("Application submitted", "success");
  }

  if (done) {
    return (
      <Modal title="Application submitted" onClose={onClose}>
        <div className="apply-done">
          <svg viewBox="0 0 52 52" width="64" height="64" aria-hidden="true"><circle cx="26" cy="26" r="24" /><path d="M15 27l8 8 15-17" /></svg>
          <h4>Thank you, {f.full_name.split(" ")[0] || "applicant"}!</h4>
          <p>We have received your application. The TalenTO team will contact you on {f.email || "your email"} or phone if you are shortlisted.</p>
          <button className="btn navy" onClick={onClose}>Close</button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal title="Apply for internship" onClose={onClose}>
      <form onSubmit={submit} className="intern-form">
        <label className="field">Program
          <select value={f.program_id} onChange={upd("program_id")}>{open.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</select>
        </label>
        <div className="form-row">
          <label className="field">Full name<input required minLength={2} maxLength={120} value={f.full_name} onChange={upd("full_name")} autoComplete="name" /></label>
          <label className="field">Email<input required type="email" value={f.email} onChange={upd("email")} autoComplete="email" /></label>
          <label className="field">Phone / WhatsApp<input required type="tel" minLength={8} maxLength={20} value={f.phone} onChange={upd("phone")} autoComplete="tel" /></label>
          <label className="field">City<input value={f.city} onChange={upd("city")} autoComplete="address-level2" /></label>
          <label className="field">College / university<input required minLength={2} value={f.college} onChange={upd("college")} /></label>
          <label className="field">Course / branch<input value={f.course} onChange={upd("course")} placeholder="e.g. BBA, B.Tech CSE" /></label>
        </div>
        <label className="field">Year of study
          <select value={f.year_of_study} onChange={upd("year_of_study")}>{YEARS.map((y) => <option key={y}>{y}</option>)}</select>
        </label>
        <label className="field">Why do you want this internship? <small>(optional)</small>
          <textarea rows={3} maxLength={2000} value={f.why} onChange={upd("why")} />
        </label>
        <label className="field">Resume link <small>(Google Drive / LinkedIn, optional)</small>
          <input type="url" value={f.resume_link} onChange={upd("resume_link")} placeholder="https://" />
        </label>
        <input className="hp" tabIndex={-1} autoComplete="off" aria-hidden="true" value={f.hp} onChange={upd("hp")} />
        <Alert type="error">{err}</Alert>
        <div className="form-actions"><button className="btn navy" disabled={busy}>{busy ? <><Spinner /> Submitting…</> : "Submit application"}</button><button type="button" className="btn outline-navy" onClick={onClose}>Cancel</button></div>
      </form>
    </Modal>
  );
}
