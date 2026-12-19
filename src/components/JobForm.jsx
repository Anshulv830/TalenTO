import React, { useState } from "react";
import { supabase } from "../supabase";
import { JOB_TYPES, WORK_MODES, friendlyError } from "../lib/util";
import { Alert, Modal, Spinner } from "./ui";

const toNum = (v) => (v === "" || v == null ? null : Number(v));

/** Create / edit a job. Employers submit for review; admins control status directly. */
export default function JobForm({ job, user, profile, isAdmin, onClose, onSaved }) {
  const [f, setF] = useState({
    title: job?.title || "",
    company_name: job?.company_name ?? profile?.company_name ?? "",
    location: job?.location || "",
    category: job?.category || "",
    job_type: job?.job_type || "Full-time",
    work_mode: job?.work_mode || "On-site",
    experience: job?.experience || "",
    hr_name: job?.hr_name || "",
    hr_phone: job?.hr_phone || "",
    hr_email: job?.hr_email || "",
    salary_min: job?.salary_min ?? "",
    salary_max: job?.salary_max ?? "",
    salary_hidden: !!job?.salary_hidden,
    short_description: job?.short_description || "",
    description: job?.description || "",
    expires_at: job?.expires_at ? job.expires_at.slice(0, 10) : "",
    status: job?.status || (isAdmin ? "published" : "pending"),
    is_featured: !!job?.is_featured
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const upd = (e) => setF((x) => ({ ...x, [e.target.name]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));

  async function submit(e) {
    e.preventDefault();
    setErr("");
    const min = toNum(f.salary_min), max = toNum(f.salary_max);
    if (min != null && max != null && min > max) { setErr("Minimum salary cannot be higher than maximum salary."); return; }
    setBusy(true);
    const row = {
      title: f.title.trim(),
      company_name: f.company_name.trim() || null,
      location: f.location.trim() || null,
      category: f.category.trim() || null,
      job_type: f.job_type,
      work_mode: f.work_mode,
      experience: f.experience.trim() || null,
      hr_name: f.hr_name.trim() || null,
      hr_phone: f.hr_phone.trim() || null,
      hr_email: f.hr_email.trim() || null,
      salary_min: min,
      salary_max: max,
      salary_hidden: f.salary_hidden,
      short_description: f.short_description.trim() || null,
      description: f.description.trim() || null,
      expires_at: f.expires_at ? new Date(f.expires_at + "T23:59:59").toISOString() : null
    };
    if (isAdmin) { row.status = f.status; row.is_featured = f.is_featured; }
    else if (!job) { row.status = "pending"; row.employer_id = user.id; }
    const q = job ? supabase.from("jobs").update(row).eq("id", job.id) : supabase.from("jobs").insert(row);
    const { error } = await q;
    setBusy(false);
    if (error) { setErr(friendlyError(error)); return; }
    onSaved(!job && !isAdmin ? "Job submitted. It will go live after admin review." : "Job saved.");
  }

  return (
    <Modal title={job ? "Edit job" : "Post a new job"} onClose={onClose}>
      <form onSubmit={submit}>
        <label className="field">Job title<input required minLength={3} maxLength={160} name="title" value={f.title} onChange={upd} /></label>
        <div className="form-row">
          <label className="field">Company<input name="company_name" maxLength={160} value={f.company_name} onChange={upd} /></label>
          <label className="field">Location<input name="location" maxLength={120} value={f.location} onChange={upd} placeholder="e.g. Pune" /></label>
        </div>
        <div className="form-row">
          <label className="field">Category<input name="category" maxLength={80} value={f.category} onChange={upd} placeholder="e.g. IT, BPO, Finance" /></label>
          <label className="field">Experience<input name="experience" maxLength={60} value={f.experience} onChange={upd} placeholder="e.g. 2-5 years" /></label>
        </div>

        <div className="form-row">
          <label className="field">HR Name
            <input name="hr_name" maxLength={150} value={f.hr_name} onChange={upd} placeholder="e.g. Rahul Sharma" />
          </label>
          <label className="field">HR Mobile Number
            <input type="tel" name="hr_phone" maxLength={20} value={f.hr_phone} onChange={upd} placeholder="e.g. 9876543210" />
          </label>
        </div>
        <label className="field">HR Email
          <input type="email" name="hr_email" maxLength={180} value={f.hr_email} onChange={upd} placeholder="e.g. hr@company.com" />
        </label>

        <div className="form-row">
          <label className="field">Job type<select name="job_type" value={f.job_type} onChange={upd}>{JOB_TYPES.map((t) => <option key={t}>{t}</option>)}</select></label>
          <label className="field">Work mode<select name="work_mode" value={f.work_mode} onChange={upd}>{WORK_MODES.map((t) => <option key={t}>{t}</option>)}</select></label>
        </div>
        <div className="form-row">
          <label className="field">Salary min (₹ / year)<input type="number" min="0" name="salary_min" value={f.salary_min} onChange={upd} /></label>
          <label className="field">Salary max (₹ / year)<input type="number" min="0" name="salary_max" value={f.salary_max} onChange={upd} /></label>
        </div>
        <label className="check"><input type="checkbox" name="salary_hidden" checked={f.salary_hidden} onChange={upd} /> Do not show salary</label>
        <label className="field">Short summary<input name="short_description" maxLength={220} value={f.short_description} onChange={upd} /></label>
        <label className="field">Full description<textarea required rows={7} name="description" value={f.description} onChange={upd} placeholder="Responsibilities, requirements, benefits…" /></label>
        <label className="field">Apply before (optional)<input type="date" name="expires_at" value={f.expires_at} onChange={upd} /></label>
        {isAdmin && (
          <div className="form-row">
            <label className="field">Status
              <select name="status" value={f.status} onChange={upd}>
                {["draft", "pending", "published", "closed", "rejected"].map((s) => <option key={s}>{s}</option>)}
              </select>
            </label>
            <label className="check" style={{ alignSelf: "end", paddingBottom: 12 }}><input type="checkbox" name="is_featured" checked={f.is_featured} onChange={upd} /> Featured on home page</label>
          </div>
        )}
        {!isAdmin && !job && <Alert type="info">New jobs are reviewed by our team before they appear on the website.</Alert>}
        <Alert type="error">{err}</Alert>
        <div className="form-actions">
          <button className="btn navy" disabled={busy}>{busy ? <><Spinner /> Saving…</> : job ? "Save changes" : "Submit job"}</button>
          <button type="button" className="btn outline-navy" onClick={onClose}>Cancel</button>
        </div>
      </form>
    </Modal>
  );
}
