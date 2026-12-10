import React, { useCallback, useEffect, useMemo, useState } from "react";
import { BriefcaseBusiness, FileText, LayoutDashboard, Mail, Pencil, Plus, Receipt, Settings, Star, Trash2, Users, Layers, Download, GraduationCap } from "lucide-react";
import { Link } from "react-router-dom";
import { supabase } from "../../supabase";
import { useAuth } from "../../context/Auth";
import { APPLICATION_STATUSES, dateLabel, friendlyError, money, openResume, downloadCsv } from "../../lib/util";
import { DashShell, Heading, MiniBars, Stat } from "../../components/Dash";
import JobForm from "../../components/JobForm";
import { Alert, Badge, Empty, Loading, Modal, Spinner } from "../../components/ui";
import { ask, toast } from "../../components/Toast";

const count = async (table, build) => {
  let q = supabase.from(table).select("*", { count: "exact", head: true });
  if (build) q = build(q);
  const { count: c } = await q;
  return c ?? 0;
};

export default function Admin() {
  const [tab, setTab] = useState("overview");
  const [badges, setBadges] = useState({});

  const refreshBadges = useCallback(async () => {
    const [jobs, enq, ord, intern] = await Promise.all([
      count("jobs", (q) => q.eq("status", "pending")),
      count("enquiries", (q) => q.eq("status", "new")),
      count("service_orders", (q) => q.eq("status", "pending")),
      count("internship_applications", (q) => q.eq("status", "new"))
    ]);
    setBadges({ jobs, enq, ord, intern });
  }, []);
  useEffect(() => { refreshBadges(); }, [refreshBadges, tab]);

  const items = [
    { key: "overview", label: "Overview", icon: LayoutDashboard },
    { key: "jobs", label: "Jobs", icon: BriefcaseBusiness, count: badges.jobs },
    { key: "applications", label: "Applications", icon: FileText },
    { key: "users", label: "Users", icon: Users },
    { key: "internships", label: "Internships", icon: GraduationCap, count: badges.intern },
    { key: "enquiries", label: "Enquiries", icon: Mail, count: badges.enq },
    { key: "orders", label: "Orders", icon: Receipt, count: badges.ord },
    { key: "content", label: "Website content", icon: Layers },
    { key: "settings", label: "Payment settings", icon: Settings }
  ];

  return (
    <DashShell items={items} tab={tab} setTab={setTab}>
      {tab === "overview" && <Overview go={setTab} />}
      {tab === "jobs" && <Jobs />}
      {tab === "applications" && <Applications />}
      {tab === "users" && <UsersTab />}
      {tab === "internships" && <Internships />}
      {tab === "enquiries" && <Enquiries />}
      {tab === "orders" && <Orders />}
      {tab === "content" && <Content />}
      {tab === "settings" && <PaySettings />}
    </DashShell>
  );
}

function Overview({ go }) {
  const [s, setS] = useState(null);
  const [daily, setDaily] = useState(null);
  useEffect(() => {
    const since = new Date(Date.now() - 13 * 864e5); since.setHours(0, 0, 0, 0);
    supabase.from("applications").select("created_at").gte("created_at", since.toISOString()).limit(5000).then(({ data }) => {
      const days = Array.from({ length: 14 }, (_, i) => { const d = new Date(since); d.setDate(d.getDate() + i); return d; });
      setDaily(days.map((d) => ({
        label: d.toLocaleDateString("en-IN", { day: "numeric", month: "short" }).replace(" ", "\u00a0"),
        value: (data || []).filter((r) => new Date(r.created_at).toDateString() === d.toDateString()).length
      })));
    });
    Promise.all([
      count("profiles"), count("profiles", (q) => q.eq("role", "candidate")), count("profiles", (q) => q.eq("role", "employer")),
      count("jobs", (q) => q.eq("status", "published")), count("jobs", (q) => q.eq("status", "pending")),
      count("applications"), count("enquiries", (q) => q.eq("status", "new")), count("service_orders", (q) => q.eq("status", "pending"))
    ]).then(([users, cands, emps, live, pend, apps, enq, ord]) => setS({ users, cands, emps, live, pend, apps, enq, ord }));
  }, []);
  return (
    <>
      <Heading title="Admin overview">Everything happening on the platform.</Heading>
      <div className="stat-grid">
        <Stat icon={Users} value={s?.users ?? "–"} label="Total users" />
        <Stat icon={Users} value={s?.cands ?? "–"} label="Candidates" />
        <Stat icon={Users} value={s?.emps ?? "–"} label="Employers" />
        <Stat icon={BriefcaseBusiness} value={s?.live ?? "–"} label="Live jobs" />
        <Stat icon={FileText} value={s?.apps ?? "–"} label="Applications" />
      </div>
      <div className="panel">
        <h3>Applications · last 14 days</h3>
        {daily ? <MiniBars data={daily} /> : <Loading />}
      </div>
      <div className="panel">
        <h3>Needs your attention</h3>
        {[["jobs", "Jobs awaiting approval", s?.pend], ["enquiries", "New enquiries", s?.enq], ["orders", "Payments to verify", s?.ord]].map(([k, l, n]) => (
          <div className="row-card" key={k}><span>{l}</span><button className="btn outline-navy small" onClick={() => go(k)}>{n ?? "…"} · Open</button></div>
        ))}
      </div>
    </>
  );
}

function useList(table, select, order = "created_at") {
  const [rows, setRows] = useState(null);
  const [err, setErr] = useState("");
  const reload = useCallback(() => {
    supabase.from(table).select(select).order(order, { ascending: false }).limit(500).then(({ data, error }) => {
      if (error) setErr(friendlyError(error));
      setRows(data || []);
    });
  }, [table, select, order]);
  useEffect(reload, [reload]);
  return { rows, err, reload, setRows };
}

function Jobs() {
  const { user, profile } = useAuth();
  const { rows, err, reload } = useList("jobs", "*");
  const [status, setStatus] = useState("");
  const [form, setForm] = useState(null);
  const [q, setQ] = useState("");
  const list = useMemo(() => (rows || []).filter((j) => (!status || j.status === status) && (!q || (j.title + " " + (j.company_name || "")).toLowerCase().includes(q.toLowerCase()))), [rows, status, q]);

  const patch = async (id, p) => { const { error } = await supabase.from("jobs").update(p).eq("id", id); if (error) toast(friendlyError(error), "error"); else reload(); };
  const del = async (id) => { if (!(await ask("Delete this job permanently?", "Delete job"))) return; const { error } = await supabase.from("jobs").delete().eq("id", id); if (error) toast(friendlyError(error), "error"); else reload(); };

  return (
    <>
      <Heading title="Jobs" action={<button className="btn navy" onClick={() => setForm({})}><Plus size={16} /> Add job</button>} />
      <Alert type="error">{err}</Alert>
      <div className="toolbar">
        <input className="input" placeholder="Search title or company" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="input" style={{ flex: "0 1 180px" }} value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          {["pending", "published", "draft", "closed", "rejected"].map((s) => <option key={s}>{s}</option>)}
        </select>
      </div>
      {rows === null ? <Loading /> : list.length === 0 ? <div className="panel"><Empty icon={BriefcaseBusiness} title="No jobs" /></div> : (
        <div className="table-wrap"><table className="table">
          <thead><tr><th>Job</th><th>Status</th><th>Posted</th><th>Actions</th></tr></thead>
          <tbody>
            {list.map((j) => (
              <tr key={j.id}>
                <td><div className="cell-title"><b>{j.status === "published" ? <Link to={`/jobs/${j.id}`}>{j.title}</Link> : j.title}</b><span>{j.company_name || "–"} · {j.location || "India"}{j.is_featured ? " · ★ featured" : ""}</span></div></td>
                <td><Badge value={j.status} /></td>
                <td>{dateLabel(j.created_at)}</td>
                <td><div className="actions">
                  {j.status === "pending" && <>
                    <button className="btn ok small" onClick={() => patch(j.id, { status: "published" })}>Approve</button>
                    <button className="btn danger small" onClick={() => patch(j.id, { status: "rejected" })}>Reject</button>
                  </>}
                  {j.status === "published" && <>
                    <button className="btn outline-navy small" title="Toggle featured" onClick={() => patch(j.id, { is_featured: !j.is_featured })}><Star size={13} fill={j.is_featured ? "currentColor" : "none"} /></button>
                    <button className="btn outline-navy small" onClick={() => patch(j.id, { status: "closed" })}>Close</button>
                  </>}
                  <button className="btn outline-navy small" onClick={() => setForm(j)}><Pencil size={13} /></button>
                  <button className="btn danger small" onClick={() => del(j.id)}><Trash2 size={13} /></button>
                </div></td>
              </tr>
            ))}
          </tbody>
        </table></div>
      )}
      {form && <JobForm job={form.id ? form : null} user={user} profile={profile} isAdmin onClose={() => setForm(null)} onSaved={() => { setForm(null); reload(); }} />}
    </>
  );
}

function Applications() {
  const { rows, err, reload } = useList("applications", "id,status,created_at,resume_path,jobs(title,company_name),profiles(full_name,email,phone)");
  const set = async (id, status) => { const { error } = await supabase.from("applications").update({ status }).eq("id", id); if (error) toast(friendlyError(error), "error"); else reload(); };
  return (
    <>
      <Heading title="Applications" action={<button className="btn outline-navy small" onClick={() => downloadCsv("applications.csv", (rows || []).map((a) => ({ Candidate: a.profiles?.full_name, Email: a.profiles?.email, Phone: a.profiles?.phone, Job: a.jobs?.title, Company: a.jobs?.company_name, Status: a.status, Applied: dateLabel(a.created_at) })))}><Download size={14} /> Export CSV</button>} />
      <Alert type="error">{err}</Alert>
      {rows === null ? <Loading /> : rows.length === 0 ? <div className="panel"><Empty icon={FileText} title="No applications yet" /></div> : (
        <div className="table-wrap"><table className="table">
          <thead><tr><th>Candidate</th><th>Job</th><th>Applied</th><th>Resume</th><th>Status</th></tr></thead>
          <tbody>
            {rows.map((a) => (
              <tr key={a.id}>
                <td><div className="cell-title"><b>{a.profiles?.full_name || "–"}</b><span>{a.profiles?.email} {a.profiles?.phone}</span></div></td>
                <td>{a.jobs?.title}<br /><span className="muted" style={{ fontSize: 12 }}>{a.jobs?.company_name}</span></td>
                <td>{dateLabel(a.created_at)}</td>
                <td>{a.resume_path ? <button className="btn outline-navy small" onClick={() => openResume(a.resume_path)}>Open</button> : "–"}</td>
                <td><select value={a.status} onChange={(e) => set(a.id, e.target.value)}>{APPLICATION_STATUSES.map((s) => <option key={s}>{s}</option>)}</select></td>
              </tr>
            ))}
          </tbody>
        </table></div>
      )}
    </>
  );
}

function UsersTab() {
  const { user } = useAuth();
  const { rows, err, reload } = useList("profiles", "*");
  const [q, setQ] = useState("");
  const [role, setRole] = useState("");
  const list = (rows || []).filter((u) => (!role || u.role === role) && (!q || `${u.full_name} ${u.email} ${u.company_name}`.toLowerCase().includes(q.toLowerCase())));
  const patch = async (id, p) => { const { error } = await supabase.from("profiles").update(p).eq("id", id); if (error) toast(friendlyError(error), "error"); else reload(); };
  return (
    <>
      <Heading title="Users" action={<button className="btn outline-navy small" onClick={() => downloadCsv("users.csv", list.map((u) => ({ Name: u.full_name, Email: u.email, Phone: u.phone, Role: u.role, Company: u.company_name, Active: u.is_active, Joined: dateLabel(u.created_at) })))}><Download size={14} /> Export CSV</button>} />
      <Alert type="error">{err}</Alert>
      <div className="toolbar">
        <input className="input" placeholder="Search name, email or company" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="input" style={{ flex: "0 1 160px" }} value={role} onChange={(e) => setRole(e.target.value)}>
          <option value="">All roles</option><option>candidate</option><option>employer</option><option>admin</option>
        </select>
      </div>
      {rows === null ? <Loading /> : (
        <div className="table-wrap"><table className="table">
          <thead><tr><th>User</th><th>Role</th><th>Joined</th><th>Active</th></tr></thead>
          <tbody>
            {list.map((u) => (
              <tr key={u.id}>
                <td><div className="cell-title"><b>{u.full_name || "–"}{u.company_name ? ` · ${u.company_name}` : ""}</b><span>{u.email} {u.phone}</span></div></td>
                <td>
                  <select value={u.role} disabled={u.id === user.id} onChange={async (e) => { const r = e.target.value; if (await ask(`Change this user's role to ${r}?`, "Change role")) patch(u.id, { role: r }); }}>
                    <option>candidate</option><option>employer</option><option>admin</option>
                  </select>
                </td>
                <td>{dateLabel(u.created_at)}</td>
                <td><button className={"btn small " + (u.is_active ? "ok" : "danger")} disabled={u.id === user.id} onClick={() => patch(u.id, { is_active: !u.is_active })}>{u.is_active ? "Active" : "Blocked"}</button></td>
              </tr>
            ))}
          </tbody>
        </table></div>
      )}
    </>
  );
}

function Enquiries() {
  const { rows, err, reload } = useList("enquiries", "*");
  const set = async (id, status) => { const { error } = await supabase.from("enquiries").update({ status }).eq("id", id); if (error) toast(friendlyError(error), "error"); else reload(); };
  const del = async (id) => { if (!(await ask("Delete this enquiry?", "Delete"))) return; const { error } = await supabase.from("enquiries").delete().eq("id", id); if (error) toast(friendlyError(error), "error"); else reload(); };
  return (
    <>
      <Heading title="Enquiries" action={<button className="btn outline-navy small" onClick={() => downloadCsv("enquiries.csv", (rows || []).map((e) => ({ Name: e.name, Email: e.email, Phone: e.phone, Company: e.company, Type: e.kind, Status: e.status, Message: e.message, Date: dateLabel(e.created_at) })))}><Download size={14} /> Export CSV</button>} />
      <Alert type="error">{err}</Alert>
      {rows === null ? <Loading /> : rows.length === 0 ? <div className="panel"><Empty icon={Mail} title="No enquiries yet" /></div> : (
        rows.map((e) => (
          <div className="panel" key={e.id}>
            <div className="row-card" style={{ borderTop: 0, paddingTop: 0 }}>
              <div className="cell-title"><b>{e.name} {e.kind === "employer" && <Badge value="featured" />}</b><span>{e.email}{e.phone ? ` · ${e.phone}` : ""}{e.company ? ` · ${e.company}` : ""} · {dateLabel(e.created_at)}</span></div>
              <div className="actions" style={{ display: "flex", gap: 8 }}>
                <select value={e.status} onChange={(ev) => set(e.id, ev.target.value)}><option>new</option><option>contacted</option><option>closed</option></select>
                <button className="btn danger small" onClick={() => del(e.id)}><Trash2 size={13} /></button>
              </div>
            </div>
            <p className="pre" style={{ margin: 0 }}>{e.message}</p>
          </div>
        ))
      )}
    </>
  );
}

function Orders() {
  const { rows, err, reload } = useList("service_orders", "*,services(name),profiles(full_name,email,phone)");
  const set = async (id, status) => { const { error } = await supabase.from("service_orders").update({ status }).eq("id", id); if (error) toast(friendlyError(error), "error"); else reload(); };
  return (
    <>
      <Heading title="Service orders" action={<button className="btn outline-navy small" onClick={() => downloadCsv("orders.csv", (rows || []).map((o) => ({ Customer: o.profiles?.full_name, Email: o.profiles?.email, Service: o.services?.name, Amount: o.amount_inr, UTR: o.utr, Status: o.status, Date: dateLabel(o.created_at) })))}><Download size={14} /> Export CSV</button>}>Verify the UTR in your bank/UPI app before marking an order as paid.</Heading>
      <Alert type="error">{err}</Alert>
      {rows === null ? <Loading /> : rows.length === 0 ? <div className="panel"><Empty icon={Receipt} title="No orders yet" /></div> : (
        <div className="table-wrap"><table className="table">
          <thead><tr><th>Customer</th><th>Service</th><th>Amount</th><th>UTR</th><th>Status</th></tr></thead>
          <tbody>
            {rows.map((o) => (
              <tr key={o.id}>
                <td><div className="cell-title"><b>{o.profiles?.full_name || "–"}</b><span>{o.profiles?.email} {o.profiles?.phone}</span></div></td>
                <td>{o.services?.name}<br /><span className="muted" style={{ fontSize: 12 }}>{dateLabel(o.created_at)}</span></td>
                <td>{money(o.amount_inr)}</td>
                <td style={{ fontFamily: "monospace" }} title={o.note || ""}>{o.utr || "–"}</td>
                <td><select value={o.status} onChange={(e) => set(o.id, e.target.value)}>{["pending", "paid", "completed", "rejected"].map((s) => <option key={s}>{s}</option>)}</select></td>
              </tr>
            ))}
          </tbody>
        </table></div>
      )}
    </>
  );
}

/* ---------- generic CRUD for FAQs, testimonials, services ---------- */
const SECTIONS = {
  internship_programs: { label: "Internship programs", order: "sort_order", asc: true, title: (r) => r.title, sub: (r) => `${r.duration || ""} ${r.stipend ? "· " + r.stipend : ""} ${r.deadline ? "· last date " + r.deadline : ""}`,
    fields: [["title", "Program title", "text"], ["domain", "Domain / department", "opt"], ["duration", "Duration (e.g. 2 months)", "opt"], ["mode", "Mode", "select", ["Remote", "On-site", "Hybrid"]], ["stipend", "Stipend (leave empty = unpaid / certificate)", "opt"], ["seats", "Seats", "number"], ["description", "Description", "textarea"], ["eligibility", "Who can apply", "opt"], ["perks", "Benefits (one per line)", "lines"], ["deadline", "Last date to apply", "date"], ["sort_order", "Order", "number"], ["is_active", "Open for applications", "check"]],
    blank: { title: "", domain: "", duration: "", mode: "Remote", stipend: "", seats: "", description: "", eligibility: "", perks: [], deadline: "", sort_order: 0, is_active: true } },
  faqs: { label: "FAQs", order: "sort_order", asc: true, title: (r) => r.question, sub: (r) => r.answer,
    fields: [["question", "Question", "text"], ["answer", "Answer", "textarea"], ["sort_order", "Order", "number"], ["is_published", "Published", "check"]], blank: { question: "", answer: "", sort_order: 0, is_published: true } },
  testimonials: { label: "Testimonials", order: "sort_order", asc: true, title: (r) => r.author_name, sub: (r) => r.quote,
    fields: [["quote", "Quote", "textarea"], ["author_name", "Name", "text"], ["author_role", "Role / company", "text"], ["sort_order", "Order", "number"], ["is_published", "Published", "check"]], blank: { quote: "", author_name: "", author_role: "", sort_order: 0, is_published: true } },
  services: { label: "Career services", order: "sort_order", asc: true, title: (r) => `${r.name} · ${r.price_inr ? money(r.price_inr) : "Contact"}`, sub: (r) => `${r.audience} · ${r.description || ""}`,
    fields: [["name", "Name", "text"], ["audience", "For", "select", ["candidate", "employer"]], ["description", "Description", "textarea"], ["features", "Features (one per line)", "lines"], ["price_inr", "Price (₹)", "number"], ["sort_order", "Order", "number"], ["is_active", "Active", "check"]], blank: { name: "", audience: "candidate", description: "", features: [], price_inr: "", sort_order: 0, is_active: true } }
};

function Internships() {
  const [sub, setSub] = useState("apps");
  return (
    <>
      <Heading title="Internship program">Create tracks (visible to everyone) and review applications. Only admins can post internships.</Heading>
      <div className="tabs" style={{ maxWidth: 380 }}>
        <button className={sub === "apps" ? "active" : ""} onClick={() => setSub("apps")}>Applications</button>
        <button className={sub === "programs" ? "active" : ""} onClick={() => setSub("programs")}>Programs</button>
      </div>
      {sub === "apps" ? <InternApps /> : <Crud key="ip" table="internship_programs" cfg={SECTIONS.internship_programs} />}
    </>
  );
}

function InternApps() {
  const { rows, err, reload } = useList("internship_applications", "*,internship_programs(title)");
  const [q, setQ] = useState("");
  const set = async (id, status) => { const { error } = await supabase.from("internship_applications").update({ status }).eq("id", id); if (error) toast(friendlyError(error), "error"); else reload(); };
  const del = async (id) => { if (!(await ask("Delete this application?", "Delete"))) return; const { error } = await supabase.from("internship_applications").delete().eq("id", id); if (error) toast(friendlyError(error), "error"); else reload(); };
  const shown = (rows || []).filter((r) => !q || `${r.full_name} ${r.email} ${r.college} ${r.internship_programs?.title}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <div className="toolbar">
        <input className="input" placeholder="Search name, email, college" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="btn outline-navy small" onClick={() => downloadCsv("internship-applications.csv", shown.map((r) => ({ Name: r.full_name, Email: r.email, Phone: r.phone, College: r.college, Course: r.course, Year: r.year_of_study, City: r.city, Program: r.internship_programs?.title, Status: r.status, Resume: r.resume_link, Why: r.why, Applied: dateLabel(r.created_at) })))}><Download size={14} /> Export CSV</button>
      </div>
      <Alert type="error">{err}</Alert>
      {rows === null ? <Loading /> : shown.length === 0 ? <div className="panel"><Empty icon={GraduationCap} title="No applications yet" /></div> : (
        shown.map((r) => (
          <div className="panel" key={r.id}>
            <div className="row-card" style={{ borderTop: 0, paddingTop: 0 }}>
              <div className="cell-title"><b>{r.full_name}</b><span>{r.email} · {r.phone}</span><span>{r.college}{r.course ? ` · ${r.course}` : ""}{r.year_of_study ? ` · ${r.year_of_study}` : ""}{r.city ? ` · ${r.city}` : ""}</span></div>
              <div className="actions" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <Badge value={r.status} />
                <select value={r.status} onChange={(e) => set(r.id, e.target.value)}>{["new", "shortlisted", "selected", "rejected"].map((s) => <option key={s}>{s}</option>)}</select>
                <button className="btn danger small" onClick={() => del(r.id)}><Trash2 size={13} /></button>
              </div>
            </div>
            <p className="muted" style={{ margin: "0 0 6px", fontSize: 13 }}>{r.internship_programs?.title} · applied {dateLabel(r.created_at)}</p>
            {r.why && <p className="pre" style={{ margin: "0 0 6px" }}>{r.why}</p>}
            {r.resume_link && <a className="text-link" href={r.resume_link} target="_blank" rel="noopener noreferrer">Open resume link</a>}
          </div>
        ))
      )}
    </>
  );
}

function Content() {
  const [sec, setSec] = useState("faqs");
  return (
    <>
      <Heading title="Website content">Edit what visitors see on the website.</Heading>
      <div className="tabs" style={{ maxWidth: 460 }}>
        {Object.entries(SECTIONS).filter(([k]) => k !== "internship_programs").map(([k, s]) => <button key={k} className={sec === k ? "active" : ""} onClick={() => setSec(k)}>{s.label}</button>)}
      </div>
      <Crud key={sec} table={sec} cfg={SECTIONS[sec]} />
    </>
  );
}

function Crud({ table, cfg }) {
  const [rows, setRows] = useState(null);
  const [edit, setEdit] = useState(null);
  const reload = useCallback(() => {
    supabase.from(table).select("*").order(cfg.order, { ascending: cfg.asc }).then(({ data }) => setRows(data || []));
  }, [table, cfg]);
  useEffect(reload, [reload]);
  const del = async (id) => { if (!(await ask("Delete this item?", "Delete"))) return; const { error } = await supabase.from(table).delete().eq("id", id); if (error) toast(friendlyError(error), "error"); else reload(); };

  return (
    <>
      <div className="toolbar"><button className="btn navy small" onClick={() => setEdit({ ...cfg.blank })}><Plus size={15} /> Add</button></div>
      {rows === null ? <Loading /> : rows.length === 0 ? <div className="panel"><Empty title="Nothing here yet" /></div> : (
        <div className="panel">
          {rows.map((r) => (
            <div className="row-card" key={r.id}>
              <div className="cell-title" style={{ minWidth: 0, flex: 1 }}><b>{cfg.title(r)}</b><span>{String(cfg.sub(r) || "").slice(0, 120)}</span></div>
              <div className="actions" style={{ display: "flex", gap: 8 }}>
                {"is_published" in r && <Badge value={r.is_published ? "published" : "draft"} />}
                {"is_active" in r && <Badge value={r.is_active ? "published" : "draft"} />}
                <button className="btn outline-navy small" onClick={() => setEdit(r)}><Pencil size={13} /></button>
                <button className="btn danger small" onClick={() => del(r.id)}><Trash2 size={13} /></button>
              </div>
            </div>
          ))}
        </div>
      )}
      {edit && <CrudForm table={table} cfg={cfg} item={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload(); }} />}
    </>
  );
}

function CrudForm({ table, cfg, item, onClose, onSaved }) {
  const [f, setF] = useState(Object.fromEntries(Object.entries(item).map(([k, v]) => [k, Array.isArray(v) ? v.join("\n") : v])));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const upd = (n, v) => setF((x) => ({ ...x, [n]: v }));
  async function submit(e) {
    e.preventDefault();
    setBusy(true); setErr("");
    const row = {};
    cfg.fields.forEach(([n, , t]) => {
      let v = f[n];
      if (t === "number") v = v === "" || v == null ? (["price_inr", "seats"].includes(n) ? null : 0) : Number(v);
      if (t === "date" || t === "opt") v = v === "" || v === undefined ? null : v;
      if (t === "lines") v = String(v || "").split("\n").map((s) => s.trim()).filter(Boolean);
      row[n] = v;
    });
    const { error } = item.id ? await supabase.from(table).update(row).eq("id", item.id) : await supabase.from(table).insert(row);
    setBusy(false);
    if (error) setErr(friendlyError(error)); else onSaved();
  }
  return (
    <Modal title={item.id ? "Edit" : "Add"} onClose={onClose}>
      <form onSubmit={submit}>
        {cfg.fields.map(([n, label, t, opts]) => t === "check" ? (
          <label className="check" key={n}><input type="checkbox" checked={!!f[n]} onChange={(e) => upd(n, e.target.checked)} /> {label}</label>
        ) : (
          <label className="field" key={n}>{label}
            {t === "textarea" || t === "lines" ? <textarea rows={t === "lines" ? 4 : 5} required={t === "textarea"} value={f[n] ?? ""} onChange={(e) => upd(n, e.target.value)} />
              : t === "select" ? <select value={f[n]} onChange={(e) => upd(n, e.target.value)}>{opts.map((o) => <option key={o}>{o}</option>)}</select>
              : <input type={t === "opt" ? "text" : t} required={t === "text"} value={f[n] ?? ""} onChange={(e) => upd(n, e.target.value)} />}
          </label>
        ))}
        <Alert type="error">{err}</Alert>
        <div className="form-actions"><button className="btn navy" disabled={busy}>{busy ? <Spinner /> : "Save"}</button><button type="button" className="btn outline-navy" onClick={onClose}>Cancel</button></div>
      </form>
    </Modal>
  );
}

function PaySettings() {
  const [f, setF] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  useEffect(() => { supabase.from("settings").select("key,value").then(({ data }) => setF({ upi_id: "", upi_name: "", payment_note: "", ...Object.fromEntries((data || []).map((r) => [r.key, r.value])) })); }, []);
  async function save(e) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    const { error } = await supabase.from("settings").upsert(["upi_id", "upi_name", "payment_note"].map((key) => ({ key, value: (f[key] || "").trim() })));
    setBusy(false);
    setMsg(error ? { type: "error", text: friendlyError(error) } : { type: "success", text: "Settings saved." });
  }
  if (!f) return <Loading />;
  return (
    <>
      <Heading title="Payment settings">Customers will see these details when ordering a paid service.</Heading>
      <form className="panel" onSubmit={save} style={{ maxWidth: 560 }}>
        <label className="field">UPI ID<input value={f.upi_id} onChange={(e) => setF({ ...f, upi_id: e.target.value })} placeholder="name@bank" /><small>Leave empty to hide online payment and send customers to WhatsApp.</small></label>
        <label className="field">Payee name<input value={f.upi_name} onChange={(e) => setF({ ...f, upi_name: e.target.value })} /></label>
        <label className="field">Instruction shown to customers<textarea rows={3} value={f.payment_note} onChange={(e) => setF({ ...f, payment_note: e.target.value })} /></label>
        <Alert type={msg?.type}>{msg?.text}</Alert>
        <button className="btn navy" disabled={busy}>{busy ? <Spinner /> : "Save settings"}</button>
      </form>
    </>
  );
}
