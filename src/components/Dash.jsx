import React from "react";
import { LogOut } from "lucide-react";
import { useAuth } from "../context/Auth";

/** Sidebar + content frame shared by all dashboards. */
export function DashShell({ items, tab, setTab, children }) {
  const { profile, signOut } = useAuth();
  const name = profile?.full_name || profile?.email || "Account";
  return (
    <div className="dash-page">
      <div className="container dash-shell">
        <aside className="dash-side">
          <div className="dash-user">
            <div className="avatar" aria-hidden="true">{name.charAt(0).toUpperCase()}</div>
            <b>{name}</b>
            <span>{profile?.role}</span>
          </div>
          <nav className="dash-nav" aria-label="Dashboard">
            {items.map(({ key, label, icon: Icon, count }) => (
              <button key={key} className={tab === key ? "selected" : ""} onClick={() => setTab(key)} aria-current={tab === key ? "page" : undefined}>
                <Icon size={17} /> {label}
                {count > 0 && <span className="count">{count}</span>}
              </button>
            ))}
            <button className="logout" onClick={signOut}><LogOut size={17} /> Sign out</button>
          </nav>
        </aside>
        <section className="dash-content tab-enter" key={tab}>{children}</section>
      </div>
    </div>
  );
}

export const Stat = ({ icon: Icon, value, label }) => (
  <div className="stat"><Icon size={20} /><b>{value}</b><span>{label}</span></div>
);

export const Heading = ({ title, children, action }) => (
  <div className="dash-heading">
    <div><h1>{title}</h1>{children && <p>{children}</p>}</div>
    {action}
  </div>
);

/** Tiny dependency-free bar chart. data = [{label, value}] */
export function MiniBars({ data, height = 120 }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="bars" style={{ height }} role="img" aria-label="Bar chart">
      {data.map((d, i) => (
        <div className="bar-col" key={i} title={`${d.label}: ${d.value}`}>
          <span className="bar-val">{d.value || ""}</span>
          <i style={{ height: `${Math.max(3, (d.value / max) * 100)}%`, animationDelay: `${i * 40}ms` }} />
          <small>{d.label}</small>
        </div>
      ))}
    </div>
  );
}

const STEPS = ["submitted", "reviewed", "shortlisted", "interview", "selected"];
/** Progress tracker for an application. */
export function Stepper({ status }) {
  if (status === "rejected" || status === "withdrawn") return null;
  const at = Math.max(0, STEPS.indexOf(status));
  return (
    <ol className="stepper" aria-label="Application progress">
      {STEPS.map((s, i) => (
        <li key={s} className={i < at ? "done" : i === at ? "now" : ""}><b>{i < at ? "✓" : i + 1}</b><span>{s}</span></li>
      ))}
    </ol>
  );
}

export function Meter({ percent, hint, onFix }) {
  return (
    <div className="meter">
      <div className="meter-top"><b>Profile strength</b><span>{percent}%</span></div>
      <div className="meter-track"><i style={{ width: percent + "%" }} /></div>
      {percent < 100 && hint && <p>Add {hint} to stand out. <button className="link-btn" onClick={onFix}>Complete profile</button></p>}
      {percent === 100 && <p>Great! Your profile is complete.</p>}
    </div>
  );
}
