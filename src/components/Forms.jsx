import React, { useState } from "react";
import { ArrowRight } from "lucide-react";
import { supabase } from "../supabase";
import { friendlyError } from "../lib/util";
import { Alert, Spinner } from "./ui";

/** Contact / hiring enquiry form. kind = "general" | "employer" */
export function EnquiryForm({ kind = "general", compact = false }) {
  const empty = { name: "", email: "", phone: "", company: "", message: "" };
  const [form, setForm] = useState(empty);
  const [trap, setTrap] = useState("");
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState(null);

  const update = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    setRes(null);
    if (trap) { setRes({ type: "success", text: "Thank you. Your enquiry has been submitted." }); return; }
    if (!supabase) { setRes({ type: "error", text: "The website is not connected yet. Please contact us on WhatsApp." }); return; }
    setBusy(true);
    const { error } = await supabase.from("enquiries").insert({
      kind,
      name: form.name.trim(),
      email: form.email.trim(),
      phone: form.phone.trim() || null,
      company: form.company.trim() || null,
      message: form.message.trim()
    });
    setBusy(false);
    if (error) { setRes({ type: "error", text: friendlyError(error) }); return; }
    setForm(empty);
    setRes({ type: "success", text: "Thank you! Your enquiry has been submitted. Our team will get back to you shortly." });
  }

  return (
    <form className="form-card" onSubmit={submit}>
      <h3>{kind === "employer" ? "Share your hiring requirement" : "Send an enquiry"}</h3>
      <div className="form-row">
        <label className="field">Your name
          <input required minLength={2} maxLength={120} name="name" value={form.name} onChange={update} autoComplete="name" />
        </label>
        <label className="field">Email
          <input required type="email" name="email" value={form.email} onChange={update} autoComplete="email" />
        </label>
      </div>
      <div className="form-row">
        <label className="field">Phone number
          <input name="phone" type="tel" value={form.phone} onChange={update} autoComplete="tel" />
        </label>
        {kind === "employer" && (
          <label className="field">Company name
            <input name="company" maxLength={160} value={form.company} onChange={update} autoComplete="organization" />
          </label>
        )}
      </div>
      <label className="field">{kind === "employer" ? "What roles are you hiring for?" : "How can we help?"}
        <textarea required rows={compact ? 3 : 4} minLength={5} maxLength={3000} name="message" value={form.message} onChange={update} />
      </label>
      <input className="hp" tabIndex={-1} autoComplete="off" aria-hidden="true" name="website" value={trap} onChange={(e) => setTrap(e.target.value)} />
      <Alert type={res?.type}>{res?.text}</Alert>
      <button className="btn navy" disabled={busy}>
        {busy ? <><Spinner /> Submitting…</> : <>Submit Enquiry <ArrowRight size={16} /></>}
      </button>
    </form>
  );
}

export const ContactForm = EnquiryForm;
