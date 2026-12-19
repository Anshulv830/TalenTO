import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useLocation } from "react-router-dom";
import { ArrowRight, GraduationCap, X } from "lucide-react";
import { supabase, isSupabaseConfigured } from "../supabase";
import { cleanStipend, daysLeft } from "../lib/util";

let cache = null; // one shared request for popup, nav badge and home band
export const loadPrograms = () => {
  if (!isSupabaseConfigured) return Promise.resolve([]);
  if (!cache) {
    cache = supabase.from("internship_programs").select("*").eq("is_active", true)
      .order("sort_order").order("created_at", { ascending: false })
      .then(({ data }) => (data || []).filter((p) => !p.deadline || daysLeft(p.deadline + "T23:59:59") >= 0))
      .catch(() => []);
  }
  return cache;
};

export function useOpenPrograms() {
  const [list, setList] = useState(null);
  useEffect(() => { let on = true; loadPrograms().then((l) => on && setList(l)); return () => { on = false; }; }, []);
  return list;
}

const KEY = "intern_popup_until";
const HIDE_ON = /^\/(internship|login|forgot|reset|dashboard)/;

/** One-time announcement popup. Shows after a short delay, then stays away for a few days. */
export function InternshipPopup() {
  const { pathname } = useLocation();
  const list = useOpenPrograms();
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (!list?.length || HIDE_ON.test(pathname) || show) return;
    let until = 0;
    try { until = Number(localStorage.getItem(KEY) || 0); } catch { /* ignore */ }
    if (Date.now() < until) return;
    const t = setTimeout(() => setShow(true), 3000);
    return () => clearTimeout(t);
  }, [list, pathname, show]);

  const close = (days) => {
    setShow(false);
    try { localStorage.setItem(KEY, String(Date.now() + days * 864e5)); } catch { /* ignore */ }
  };

  useEffect(() => {
    if (!show) return;
    const k = (e) => e.key === "Escape" && close(2);
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [show]);

  if (!show || !list?.length) return null;
  const p = list[0];
  const left = p.deadline ? daysLeft(p.deadline + "T23:59:59") : null;
  return createPortal(
    <div className="promo-backdrop" onMouseDown={(e) => e.target === e.currentTarget && close(2)}>
      <div className="promo" role="dialog" aria-modal="true" aria-label="TalenTO Internship Program">
        <button className="modal-close" aria-label="Close" onClick={() => close(2)}><X size={18} /></button>
        <div className="promo-art" aria-hidden="true">
          <span className="promo-badge">NEW · Applications open</span>
          <GraduationCap size={54} />
        </div>
        <div className="promo-body">
          <h2>TalenTO Internship Program</h2>
          <p>Start your career with real experience. Choose a track and apply in two minutes.</p>
          <div className="promo-chips">
            {list.slice(0, 4).map((x) => <span key={x.id}>{x.title}</span>)}
            {list.length > 4 && <span>+{list.length - 4} more</span>}
          </div>
          <ul className="promo-facts">
            {p.duration && <li>Duration: <b>{p.duration}</b></li>}
            {cleanStipend(p.stipend) && <li>Stipend: <b>{cleanStipend(p.stipend)}</b></li>}
            {left !== null && left <= 14 && <li className="hot">{left <= 1 ? "Last day to apply" : `Closes in ${left} days`}</li>}
          </ul>
          <div className="promo-actions">
            <Link className="btn gold" to="/internship" onClick={() => close(14)}>View and apply <ArrowRight size={16} /></Link>
            <button className="btn outline-navy" onClick={() => close(3)}>Maybe later</button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

/** Slim promotional band for the home page (renders nothing when no program is open). */
export function InternBand() {
  const list = useOpenPrograms();
  if (!list?.length) return null;
  return (
    <section className="intern-band">
      <div className="container intern-band-in">
        <div className="intern-band-icon"><GraduationCap size={26} /></div>
        <div>
          <b>TalenTO Internship Program is open</b>
          <span>{list.length} {list.length === 1 ? "track" : "tracks"} available: {list.slice(0, 3).map((x) => x.title).join(" · ")}</span>
        </div>
        <Link className="btn gold" to="/internship">Apply now <ArrowRight size={16} /></Link>
      </div>
    </section>
  );
}

/** Small "NEW" dot next to the Internship nav link. */
export function InternNavTag() {
  const list = useOpenPrograms();
  return list?.length ? <i className="nav-new">NEW</i> : null;
}
