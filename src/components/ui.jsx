import React, { Component, useEffect } from "react";
import { Loader2, X } from "lucide-react";

export function Loading({ text = "Loading…" }) {
  return (
    <div className="empty-state" role="status">
      <div className="spinner" aria-hidden="true" />
      <h3>{text}</h3>
    </div>
  );
}

export function Empty({ icon: Icon, title, children }) {
  return (
    <div className="empty-state">
      {Icon && <Icon size={34} />}
      <h3>{title}</h3>
      {children && <p>{children}</p>}
    </div>
  );
}

export const Badge = ({ value }) => <span className={`badge ${value}`}>{String(value).replace(/_/g, " ")}</span>;

export function Alert({ type = "info", children }) {
  if (!children) return null;
  return <div className={`alert ${type}`} role={type === "error" ? "alert" : "status"}>{children}</div>;
}

export function Spinner() {
  return <Loader2 size={16} className="spin" aria-hidden="true" />;
}

export function Modal({ title, onClose, children }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [onClose]);
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title}>
        <button className="modal-close" onClick={onClose} aria-label="Close"><X size={18} /></button>
        <h2>{title}</h2>
        {children}
      </div>
    </div>
  );
}

export function PageHero({ eyebrow, title, children }) {
  return (
    <section className="page-hero">
      <div className="container">
        {eyebrow && <span className="eyebrow-s">{eyebrow}</span>}
        <h1>{title}</h1>
        {children && <p>{children}</p>}
      </div>
    </section>
  );
}

export class ErrorBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(err) { console.error(err); }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="page"><div className="container empty-state">
        <h2>Something went wrong</h2>
        <p>An unexpected error occurred. Please reload the page. If it keeps happening, contact us.</p>
        <button className="btn navy" onClick={() => window.location.reload()}>Reload page</button>
      </div></div>
    );
  }
}
