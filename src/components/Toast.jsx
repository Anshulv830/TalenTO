import React, { useEffect, useState } from "react";
import { CheckCircle2, Info, WifiOff, X, XCircle } from "lucide-react";

/** Fire a toast from anywhere (components, helpers, event handlers). */
export const toast = (message, type = "info") =>
  window.dispatchEvent(new CustomEvent("app-toast", { detail: { message, type, id: Math.random() } }));

/** Styled replacement for window.confirm. Usage: if (!(await ask("Delete this?"))) return; */
export const ask = (message, okLabel = "Yes, continue") =>
  new Promise((resolve) => window.dispatchEvent(new CustomEvent("app-confirm", { detail: { message, okLabel, resolve } })));

const ICON = { success: CheckCircle2, error: XCircle, info: Info };

export function Toaster() {
  const [items, setItems] = useState([]);
  const [dlg, setDlg] = useState(null);
  const [offline, setOffline] = useState(typeof navigator !== "undefined" && navigator.onLine === false);

  useEffect(() => {
    const on = (e) => {
      const t = e.detail;
      setItems((l) => [...l.slice(-3), t]);
      setTimeout(() => setItems((l) => l.filter((x) => x.id !== t.id)), 4500);
    };
    const up = () => setOffline(false), down = () => setOffline(true);
    const conf = (e) => setDlg(e.detail);
    window.addEventListener("app-confirm", conf);
    window.addEventListener("app-toast", on);
    window.addEventListener("online", up);
    window.addEventListener("offline", down);
    return () => { window.removeEventListener("app-toast", on); window.removeEventListener("app-confirm", conf); window.removeEventListener("online", up); window.removeEventListener("offline", down); };
  }, []);

  const close = (v) => { dlg?.resolve(v); setDlg(null); };
  useEffect(() => {
    if (!dlg) return;
    const k = (e) => e.key === "Escape" && close(false);
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [dlg]);

  return (
    <>
      {dlg && (
        <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && close(false)}>
          <div className="modal confirm-box" role="alertdialog" aria-modal="true">
            <h2>Please confirm</h2>
            <p>{dlg.message}</p>
            <div className="confirm-actions">
              <button className="btn outline-navy" onClick={() => close(false)}>Cancel</button>
              <button className="btn navy" autoFocus onClick={() => close(true)}>{dlg.okLabel}</button>
            </div>
          </div>
        </div>
      )}
      {offline && <div className="offline-bar" role="status"><WifiOff size={16} /> You are offline. Some features will not work until you reconnect.</div>}
      <div className="toasts" aria-live="polite">
        {items.map((t) => {
          const I = ICON[t.type] || Info;
          return (
            <div key={t.id} className={"toast " + t.type}>
              <I size={18} /><span>{t.message}</span>
              <button aria-label="Dismiss" onClick={() => setItems((l) => l.filter((x) => x.id !== t.id))}><X size={15} /></button>
            </div>
          );
        })}
      </div>
    </>
  );
}
