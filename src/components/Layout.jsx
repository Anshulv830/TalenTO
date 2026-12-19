import { InternNavTag } from "./Internship";
import React, { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import {
  Menu, X, MessageCircle, Mail, MapPin, Home, Search,
  Sparkles, UserRound, Sun, Moon, Linkedin, Instagram
} from "lucide-react";
import { WHATSAPP, CONTACT_EMAIL, isSupabaseConfigured } from "../supabase";
import { useAuth } from "../context/Auth";


export const waLink = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(
  "Hello TalenTO Resourcing, I would like to know more about your services."
)}`;

export function ScrollManager() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      const t = setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: "smooth" }), 80);
      return () => clearTimeout(t);
    }
    window.scrollTo(0, 0);
  }, [pathname, hash]);
  return null;
}

const NAV = [
  ["Home", "/", true],
  ["Find Jobs", "/jobs"],
  ["Internship", "/internship"],
  ["Career Services", "/services"],
  ["For Employers", "/employers"],
  ["About", "/about"],
  ["Contact", "/contact"]
];

export function Header() {
  const [open, setOpen] = useState(false);
  const { session, loading } = useAuth();
  const { pathname } = useLocation();
  useEffect(() => setOpen(false), [pathname]);

  return (
    <header className="header">
      <div className="container nav-wrap">
        <Link to="/" className="brand" aria-label="TalenTO Resourcing home">
          <span className="brand-mark">T</span>
          <span>
            TalenTO <b>Resourcing</b>
            <small>CONNECTING TALENT. EMPOWERING BUSINESSES.</small>
          </span>
        </Link>

        <button className="mobile-menu" onClick={() => setOpen(!open)} aria-label="Toggle menu" aria-expanded={open}>
          {open ? <X /> : <Menu />}
        </button>

        <nav className={open ? "nav open" : "nav"} aria-label="Main">
          {NAV.map(([label, to, end]) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => (isActive ? "active" : "")}>
              {label}{to === "/internship" && <InternNavTag />}
            </NavLink>
          ))}
          <ThemeToggle />
          {!loading && session ? (
            <Link className="nav-cta" to="/dashboard">My Dashboard</Link>
          ) : (
            <>
              <Link className="nav-login" to="/login">Login</Link>
              <Link className="nav-cta" to="/login" state={{ mode: "signup" }}>Register</Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}

const SOCIALS = [
  ["LinkedIn", import.meta.env.VITE_LINKEDIN_URL || "https://www.linkedin.com/company/talento-resourcing/"],
  ["Instagram", import.meta.env.VITE_INSTAGRAM_URL || "https://www.instagram.com/"]
];

export function Footer() {
  return (
    <footer className="footer">
      <div className="container footer-grid">
        <div>
          <div className="brand">
            <span className="brand-mark">T</span>
            <span>
              TalenTO <b>Resourcing</b>
              <small>CONNECTING TALENT. EMPOWERING BUSINESSES.</small>
            </span>
          </div>
          <p>Recruitment and staffing solutions connecting capable people with growing businesses across India.</p>
         <div className="socials">
  {SOCIALS.map(([label, url]) => {
    const Icon = label === "LinkedIn" ? Linkedin : Instagram;

    return (
      <a
        key={label}
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={label}
        className="social-icon"
      >
        <Icon size={19} strokeWidth={2} />
      </a>
    );
  })}
</div>
        </div>
        <div className="footer-col">
          <h4>Explore</h4>
          <Link to="/jobs">Find Jobs</Link>
          <Link to="/internship">Internship Program</Link>
          <Link to="/services">Career Services</Link>
          <Link to="/employers">For Employers</Link>
          <Link to="/about">About Us</Link>
          <Link to="/faq">FAQ</Link>
        </div>
        <div className="footer-col">
          <h4>Get in touch</h4>
          <a href={waLink} target="_blank" rel="noreferrer"><MessageCircle size={15} /> +91 8827963874</a>
          {CONTACT_EMAIL && <a href={`mailto:${CONTACT_EMAIL}`}><Mail size={15} /> {CONTACT_EMAIL}</a>}
          <span style={{ display: "inline-flex", gap: 8, alignItems: "center" }}><MapPin size={15} /> Bhopal, Madhya Pradesh · Pan India</span>
        </div>
        <div className="footer-col">
          <h4>Legal</h4>
          <Link to="/privacy">Privacy Policy</Link>
          <Link to="/terms">Terms &amp; Conditions</Link>
          <Link to="/refund">Refund &amp; Cancellation</Link>
        </div>
      </div>
      <div className="container footer-bottom">
        <span>© {new Date().getFullYear()} TalenTO Resourcing. All rights reserved.</span>
        <span>Recruitment • Staffing • Talent Acquisition</span>
      </div>
    </footer>
  );
}

export function WhatsAppButton() {
  return (
    <a className="wa-float" href={waLink} target="_blank" rel="noreferrer" aria-label="Chat on WhatsApp">
      <MessageCircle size={26} />
    </a>
  );
}

export function ConfigBanner() {
  return isSupabaseConfigured ? null : (
    <div className="config-banner">
      Setup required: add your Supabase URL and key in <b>.env</b> to enable jobs, login and dashboards.
    </div>
  );
}

/** Mobile-only bottom tab bar. Hidden on job pages (they have their own Apply bar). */
export function BottomNav() {
  const { session } = useAuth();
  const { pathname } = useLocation();
  if (/^\/jobs\/.+/.test(pathname)) return null;
  const items = [
    ["Home", "/", Home, true],
    ["Jobs", "/jobs", Search],
    ["Services", "/services", Sparkles],
    [session ? "Account" : "Login", session ? "/dashboard" : "/login", UserRound]
  ];
  return (
    <nav className="bottom-nav" aria-label="Quick navigation">
      {items.map(([label, to, Icon, end]) => (
        <NavLink key={label} to={to} end={end} className={({ isActive }) => (isActive ? "on" : "")}>
          <Icon size={21} /><span>{label}</span>
        </NavLink>
      ))}
    </nav>
  );
}

/** Light / dark switch. Stores the choice; first visit follows the device setting. */
export function ThemeToggle() {
  const [dark, setDark] = useState(() => document.documentElement.dataset.theme === "dark");
  const flip = () => {
    const next = dark ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("theme", next); } catch { /* ignore */ }
    setDark(!dark);
  };
  return (
    <button className="theme-toggle" onClick={flip} aria-label={dark ? "Switch to light mode" : "Switch to dark mode"} title={dark ? "Light mode" : "Dark mode"}>
      {dark ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
}
