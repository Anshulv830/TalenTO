import React, { useEffect, useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { KeyRound, LogIn, MailCheck } from "lucide-react";
import { supabase, isSupabaseConfigured } from "../supabase";
import { useAuth } from "../context/Auth";
import { friendlyError, setMeta } from "../lib/util";
import { Alert, Spinner } from "../components/ui";

export function Login() {
  const nav = useNavigate();
  const loc = useLocation();
  const { session, loading } = useAuth();
  const [mode, setMode] = useState(loc.state?.mode === "signup" ? "signup" : "signin");
  const [role, setRole] = useState(loc.state?.role === "employer" ? "employer" : "candidate");
  const [f, setF] = useState({ full_name: "", phone: "", company_name: "", email: "", password: "" });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(loc.state?.notice ? { type: "info", text: loc.state.notice } : null);
  const [done, setDone] = useState(false);

  useEffect(() => setMeta({ title: "Login / Register | TalenTO Resourcing" }), []);
  const upd = (e) => setF((x) => ({ ...x, [e.target.name]: e.target.value }));
  const dest = loc.state?.from || "/dashboard";

  if (!loading && session) return <Navigate to={dest} replace />;

  async function submit(e) {
    e.preventDefault();
    setMsg(null);
    if (!isSupabaseConfigured) { setMsg({ type: "error", text: "The website is not connected to its database yet." }); return; }
    setBusy(true);
    if (mode === "signin") {
      const { error } = await supabase.auth.signInWithPassword({ email: f.email.trim(), password: f.password });
      setBusy(false);
      if (error) { setMsg({ type: "error", text: error.message === "Invalid login credentials" ? "Incorrect email or password." : friendlyError(error) }); return; }
      nav(dest, { replace: true });
    } else {
      if (f.password.length < 8) { setBusy(false); setMsg({ type: "error", text: "Password must be at least 8 characters." }); return; }
      const { data, error } = await supabase.auth.signUp({
        email: f.email.trim(),
        password: f.password,
        options: {
          emailRedirectTo: window.location.origin + "/dashboard",
          data: { role, full_name: f.full_name.trim(), phone: f.phone.trim(), company_name: role === "employer" ? f.company_name.trim() : "" }
        }
      });
      setBusy(false);
      if (error) { setMsg({ type: "error", text: friendlyError(error) }); return; }
      if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        setMsg({ type: "error", text: "This email is already registered. Please sign in or reset your password." }); return;
      }
      if (data.session) nav(dest, { replace: true });
      else setDone(true);
    }
  }

  if (done) return (
    <main className="auth-page"><div className="auth-card" style={{ textAlign: "center" }}>
      <div className="auth-icon" style={{ margin: "0 auto 14px" }}><MailCheck /></div>
      <h1>Check your email</h1>
      <p>We sent a confirmation link to <b>{f.email}</b>. Click it to activate your account, then sign in.</p>
      <button className="btn navy" style={{ marginTop: 18 }} onClick={() => { setDone(false); setMode("signin"); }}>Back to sign in</button>
    </div></main>
  );

  return (
    <main className="auth-page">
      <div className="auth-card">
        <div className="auth-icon"><LogIn /></div>
        <h1>{mode === "signin" ? "Welcome back" : "Create your account"}</h1>
        <p>{mode === "signin" ? "Sign in to continue to your dashboard." : "Free for candidates and employers."}</p>

        <div className="tabs" role="tablist">
          <button role="tab" aria-selected={mode === "signin"} className={mode === "signin" ? "active" : ""} onClick={() => { setMode("signin"); setMsg(null); }}>Sign in</button>
          <button role="tab" aria-selected={mode === "signup"} className={mode === "signup" ? "active" : ""} onClick={() => { setMode("signup"); setMsg(null); }}>Register</button>
        </div>

        <form onSubmit={submit}>
          {mode === "signup" && (
            <>
              <div className="tabs" style={{ margin: "0 0 16px" }}>
                <button type="button" className={role === "candidate" ? "active" : ""} onClick={() => setRole("candidate")}>I am a candidate</button>
                <button type="button" className={role === "employer" ? "active" : ""} onClick={() => setRole("employer")}>I am an employer</button>
              </div>
              <label className="field">Full name<input required minLength={2} maxLength={120} name="full_name" value={f.full_name} onChange={upd} autoComplete="name" /></label>
              {role === "employer" && <label className="field">Company name<input required maxLength={160} name="company_name" value={f.company_name} onChange={upd} autoComplete="organization" /></label>}
              <label className="field">Phone<input name="phone" type="tel" value={f.phone} onChange={upd} autoComplete="tel" /></label>
            </>
          )}
          <label className="field">Email<input required type="email" name="email" value={f.email} onChange={upd} autoComplete="email" /></label>
          <label className="field">Password<input required type="password" name="password" minLength={mode === "signup" ? 8 : 1} value={f.password} onChange={upd} autoComplete={mode === "signin" ? "current-password" : "new-password"} />
            {mode === "signup" && <small>At least 8 characters.</small>}
          </label>
          <Alert type={msg?.type}>{msg?.text}</Alert>
          <button className="btn navy full" disabled={busy}>{busy ? <><Spinner /> Please wait…</> : mode === "signin" ? "Sign in" : "Create account"}</button>
        </form>

        <div className="auth-foot">
          {mode === "signin" ? <Link to="/forgot" className="link-btn">Forgot password?</Link> : <span>By registering you accept our <Link to="/terms" className="link-btn">Terms</Link>.</span>}
        </div>
      </div>
    </main>
  );
}

export function Forgot() {
  const [email, setEmail] = useState("");
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    if (!isSupabaseConfigured) return;
    setBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin + "/reset" });
    setBusy(false);
    setMsg(error ? { type: "error", text: friendlyError(error) } : { type: "success", text: "If that email has an account, a reset link is on its way." });
  }
  return (
    <main className="auth-page"><div className="auth-card">
      <div className="auth-icon"><KeyRound /></div>
      <h1>Reset password</h1>
      <p>Enter your email and we will send you a reset link.</p>
      <form onSubmit={submit} style={{ marginTop: 18 }}>
        <label className="field">Email<input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></label>
        <Alert type={msg?.type}>{msg?.text}</Alert>
        <button className="btn navy full" disabled={busy}>{busy ? <><Spinner /> Sending…</> : "Send reset link"}</button>
      </form>
      <div className="auth-foot"><Link to="/login" className="link-btn">Back to sign in</Link></div>
    </div></main>
  );
}

export function Reset() {
  const nav = useNavigate();
  const { session, loading } = useAuth();
  const [pw, setPw] = useState("");
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    if (pw.length < 8) { setMsg({ type: "error", text: "Password must be at least 8 characters." }); return; }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) { setMsg({ type: "error", text: friendlyError(error) }); return; }
    setMsg({ type: "success", text: "Password updated. Redirecting…" });
    setTimeout(() => nav("/dashboard"), 1200);
  }
  return (
    <main className="auth-page"><div className="auth-card">
      <div className="auth-icon"><KeyRound /></div>
      <h1>Choose a new password</h1>
      {!loading && !session ? (
        <Alert type="error">This reset link is invalid or has expired. <Link className="link-btn" to="/forgot">Request a new one</Link>.</Alert>
      ) : (
        <form onSubmit={submit} style={{ marginTop: 18 }}>
          <label className="field">New password<input required type="password" minLength={8} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" /></label>
          <Alert type={msg?.type}>{msg?.text}</Alert>
          <button className="btn navy full" disabled={busy}>{busy ? <><Spinner /> Saving…</> : "Update password"}</button>
        </form>
      )}
    </div></main>
  );
}
