import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowRight, CheckCircle2, IndianRupee, MessageCircle, Smartphone } from "lucide-react";
import { supabase, isSupabaseConfigured } from "../supabase";
import { useAuth } from "../context/Auth";
import { friendlyError, money, setMeta } from "../lib/util";
import { waLink } from "../components/Layout";
import { Alert, Empty, Loading, Modal, PageHero, Spinner } from "../components/ui";
import EmployerPlans from "../components/EmployerPlans";

export default function Services() {
  const nav = useNavigate();
  const [sp, setSp] = useSearchParams();
  const { user, role } = useAuth();
  const [services, setServices] = useState(null);
  const [settings, setSettings] = useState({});
  const [aud, setAud] = useState("candidate");
  const [sel, setSel] = useState(null);

  useEffect(() => setMeta({ title: "Career Services | TalenTO Resourcing", description: "Resume building, ATS optimisation and career guidance." }), []);

  useEffect(() => {
    if (!isSupabaseConfigured) { setServices([]); return; }
    supabase.from("services").select("*").eq("is_active", true).order("sort_order").then(({ data }) => setServices(data || []));
    supabase.from("settings").select("key,value").then(({ data }) => setSettings(Object.fromEntries((data || []).map((r) => [r.key, r.value]))));
  }, []);

  // open the order dialog when arriving from the home page (?order=<id>)
  useEffect(() => {
    const id = sp.get("order");
    if (!id || !services) return;
    const s = services.find((x) => x.id === id);
    if (s) { setAud(s.audience); if (user) setSel(s); }
  }, [sp, services, user]);

  const list = useMemo(() => (services || []).filter((s) => s.audience === aud), [services, aud]);

  function start(s) {
    if (!user) { nav("/login", { state: { from: `/services?order=${s.id}`, notice: "Please sign in to order a service." } }); return; }
    setSel(s);
  }

  return (
    <>
      <PageHero eyebrow="CAREER SERVICES" title={<>Invest in your <em>next opportunity</em></>}>
        Optional, paid support to strengthen your profile. Job applications always remain free.
      </PageHero>

      <div className="page">
        <div className="container">
          <div className="tabs" style={{ maxWidth: 420, margin: "0 auto 30px" }}>
            <button className={aud === "candidate" ? "active" : ""} onClick={() => setAud("candidate")}>For candidates</button>
            <button className={aud === "employer" ? "active" : ""} onClick={() => setAud("employer")}>For employers</button>
          </div>

          {aud === "employer" && list.length === 0 ? (
            <EmployerPlans />
          ) : services === null ? <Loading /> : list.length === 0 ? (
            <Empty icon={IndianRupee} title="No services listed yet">
              Contact us on WhatsApp and we will help you right away.
            </Empty>
          ) : (
            <div className="hm-grid-3">
              {list.map((s) => (
                <article className="hm-card hm-price" key={s.id}>
                  <span className="hm-price-label">{s.audience.toUpperCase()}</span>
                  <h3>{s.name}</h3>
                  <p>{s.description}</p>
                  <ul className="hm-features">
                    {(s.features || []).map((f, i) => (<li key={i}><CheckCircle2 size={16} /><span>{f}</span></li>))}
                  </ul>
                  <strong className={s.price_inr ? "hm-amount" : "hm-amount hm-amount-text"}>
                    {s.price_inr ? money(s.price_inr) : "Contact for pricing"}
                  </strong>
                  {s.price_inr ? (
                    <button className="btn navy hm-full-btn" onClick={() => start(s)}>Order now <ArrowRight size={16} /></button>
                  ) : (
                    <a className="btn navy hm-full-btn" href={waLink} target="_blank" rel="noreferrer"><MessageCircle size={16} /> Enquire on WhatsApp</a>
                  )}
                </article>
              ))}
            </div>
          )}

          <p className="muted" style={{ textAlign: "center", marginTop: 28, fontSize: 14 }}>
            Need something custom? <a className="link-btn" href={waLink} target="_blank" rel="noreferrer">Chat with us on WhatsApp</a>.
            Read our <Link className="link-btn" to="/refund">refund policy</Link>.
          </p>
        </div>
      </div>

      {sel && <OrderModal service={sel} settings={settings} user={user} role={role} onClose={() => { setSel(null); if (sp.get("order")) { sp.delete("order"); setSp(sp, { replace: true }); } }} />}
    </>
  );
}

function OrderModal({ service, settings, user, onClose }) {
  const [utr, setUtr] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const [done, setDone] = useState(false);
  const [qr, setQr] = useState("");
  const upi = (settings.upi_id || "").trim();
  const payLink = upi ? `upi://pay?pa=${encodeURIComponent(upi)}&pn=${encodeURIComponent(settings.upi_name || "TalenTO Resourcing")}&am=${service.price_inr}&cu=INR&tn=${encodeURIComponent(service.name)}` : "";

  // QR with the exact amount pre-filled, so desktop users can scan with their phone.
  useEffect(() => {
    if (!payLink) return;
    let live = true;
    import("qrcode").then((m) => (m.default || m).toDataURL(payLink, { width: 220, margin: 1 }))
      .then((u) => live && setQr(u)).catch(() => {});
    return () => { live = false; };
  }, [payLink]);

  async function submit(e) {
    e.preventDefault();
    setMsg(null);
    setBusy(true);
    const { error } = await supabase.from("service_orders").insert({
      service_id: service.id, user_id: user.id, utr: utr.trim(), note: note.trim() || null
    });
    setBusy(false);
    if (error) { setMsg({ type: "error", text: friendlyError(error) }); return; }
    setDone(true);
  }

  if (done) return (
    <Modal title="Order received" onClose={onClose}>
      <Alert type="success">Thank you! We will verify your payment and start working on <b>{service.name}</b>. You can follow the status in your dashboard.</Alert>
      <div className="form-actions"><Link className="btn navy" to="/dashboard">Go to dashboard</Link><button className="btn outline-navy" onClick={onClose}>Close</button></div>
    </Modal>
  );

  return (
    <Modal title={`Order: ${service.name}`} onClose={onClose}>
      <p className="muted" style={{ marginTop: 0 }}>Amount payable: <b style={{ color: "var(--navy)", fontSize: 18 }}>{money(service.price_inr)}</b></p>
      {upi ? (
        <div className="upi-box">
          <small className="muted">Pay via any UPI app to</small>
          <div className="upi-id">{upi}</div>
          <p style={{ margin: "6px 0 10px", fontSize: 13 }}>{settings.payment_note}</p>
          {qr && <img className="upi-qr" src={qr} width="180" height="180" alt={`UPI QR for ${money(service.price_inr)}`} />}
          {qr && <p className="muted" style={{ margin: "0 0 10px", fontSize: 12.5 }}>Scan with any UPI app. The amount is filled in automatically.</p>}
          <a className="btn outline-navy small" href={payLink}><Smartphone size={15} /> Open UPI app</a>
        </div>
      ) : (
        <Alert type="info">Online payment details are not set up yet. Please <a className="link-btn" href={waLink} target="_blank" rel="noreferrer">contact us on WhatsApp</a> to complete this order.</Alert>
      )}
      {upi && (
        <form onSubmit={submit}>
          <label className="field">UTR / Transaction ID<input required minLength={6} maxLength={40} value={utr} onChange={(e) => setUtr(e.target.value)} placeholder="e.g. 412345678901" /></label>
          <label className="field">Message (optional)<textarea rows={3} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Anything we should know?" /></label>
          <Alert type={msg?.type}>{msg?.text}</Alert>
          <button className="btn gold full" disabled={busy}>{busy ? <><Spinner /> Submitting…</> : "I have paid, submit order"}</button>
        </form>
      )}
    </Modal>
  );
}
