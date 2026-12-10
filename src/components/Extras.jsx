import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { ArrowRight, BriefcaseBusiness, ChevronLeft, ChevronRight, Globe2, GraduationCap, MapPin, X } from "lucide-react";
import { supabase, isSupabaseConfigured } from "../supabase";
import { safeTerm, salaryLabel, dateLabel } from "../lib/util";

/** Search input with live job-title suggestions. Must sit inside a position:relative wrapper. */
export function SuggestInput({ value, onChange, onPick, placeholder, ariaLabel }) {
  const [list, setList] = useState([]);
  const [open, setOpen] = useState(false);
  const [cur, setCur] = useState(-1);
  const skip = useRef(false);

  useEffect(() => {
    const term = safeTerm(value || "");
    if (skip.current) { skip.current = false; return; }
    if (!isSupabaseConfigured || term.length < 2) { setList([]); return; }
    const t = setTimeout(() => {
      supabase.from("jobs").select("title").eq("status", "published").ilike("title", `%${term}%`).limit(20)
        .then(({ data }) => {
          const uniq = [...new Set((data || []).map((r) => r.title))].slice(0, 6);
          setList(uniq); setCur(-1);
        });
    }, 250);
    return () => clearTimeout(t);
  }, [value]);

  const pick = (t) => { skip.current = true; onChange(t); setOpen(false); onPick?.(t); };

  return (
    <>
      <input
        aria-label={ariaLabel} placeholder={placeholder} value={value} autoComplete="off"
        role="combobox" aria-expanded={open && list.length > 0} aria-autocomplete="list"
        onChange={(e) => { onChange(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        onKeyDown={(e) => {
          if (!open || !list.length) return;
          if (e.key === "ArrowDown") { e.preventDefault(); setCur((c) => (c + 1) % list.length); }
          else if (e.key === "ArrowUp") { e.preventDefault(); setCur((c) => (c <= 0 ? list.length - 1 : c - 1)); }
          else if (e.key === "Enter" && cur >= 0) { e.preventDefault(); pick(list[cur]); }
          else if (e.key === "Escape") setOpen(false);
        }}
      />
      {open && list.length > 0 && (
        <ul className="suggest" role="listbox">
          {list.map((t, i) => (
            <li key={t} role="option" aria-selected={i === cur} className={i === cur ? "on" : ""}
                onMouseDown={(e) => { e.preventDefault(); pick(t); }}>{t}</li>
          ))}
        </ul>
      )}
    </>
  );
}

/** Auto-sliding testimonials. items = [{id, quote, author_name, author_role}] */
export function TestimonialSlider({ items }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const n = items.length;
  useEffect(() => {
    if (n < 2 || paused) return;
    const t = setInterval(() => setI((x) => (x + 1) % n), 6000);
    return () => clearInterval(t);
  }, [n, paused]);
  if (!n) return null;
  const go = (d) => setI((x) => (x + d + n) % n);
  const t = items[i % n];
  return (
    <div className="tslider" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      <figure key={t.id} className="tslide">
        <div className="hm-quote-mark" aria-hidden="true">“</div>
        <blockquote>{t.quote}</blockquote>
        <figcaption className="hm-author">
          <span className="hm-avatar">{(t.author_name || "T").charAt(0).toUpperCase()}</span>
          <div><b>{t.author_name}</b>{t.author_role && <span>{t.author_role}</span>}</div>
        </figcaption>
      </figure>
      {n > 1 && (
        <div className="tcontrols">
          <button aria-label="Previous" onClick={() => go(-1)}><ChevronLeft size={18} /></button>
          <div className="tdots">{items.map((x, k) => <i key={x.id} className={k === i ? "on" : ""} onClick={() => setI(k)} />)}</div>
          <button aria-label="Next" onClick={() => go(1)}><ChevronRight size={18} /></button>
        </div>
      )}
    </div>
  );
}

/** Slide-in quick view for a job (opened from JobCard). */
export function JobDrawer({ job: j, onClose }) {
  useEffect(() => {
    const k = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", k); document.body.style.overflow = prev; };
  }, [onClose]);
  const company = j.company_name || "Confidential Employer";
  return createPortal(
    <div className="drawer-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside className="drawer" role="dialog" aria-modal="true" aria-label={j.title}>
        <button className="modal-close" aria-label="Close" onClick={onClose}><X size={18} /></button>
        <div className="drawer-head">
          <div className="company-avatar" aria-hidden="true">{company.slice(0, 1).toUpperCase()}</div>
          <div><h2>{j.title}</h2><span className="muted">{company}</span></div>
        </div>
        <div className="job-tags">
          <span><MapPin size={14} />{j.location || "India"}</span>
          <span><BriefcaseBusiness size={14} />{j.job_type || "Full-time"}</span>
          <span><Globe2 size={14} />{j.work_mode || "On-site"}</span>
          {j.experience && <span><GraduationCap size={14} />{j.experience}</span>}
        </div>
        <div className="drawer-facts"><b>{salaryLabel(j)}</b><small>Posted {dateLabel(j.published_at || j.created_at)}</small></div>
        <h3>About the role</h3>
        <p className="pre">{j.description || j.short_description || "Details will be shared during the hiring process."}</p>
        <div className="drawer-actions">
          <Link className="btn gold" to={`/jobs/${j.id}#apply`} onClick={onClose}>Apply now <ArrowRight size={16} /></Link>
          <Link className="btn outline-navy" to={`/jobs/${j.id}`} onClick={onClose}>Full page</Link>
        </div>
      </aside>
    </div>,
    document.body
  );
}
