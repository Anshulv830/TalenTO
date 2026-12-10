// Sends emails when a candidate applies to a job.
// Triggered by a Supabase Database Webhook (INSERT on public.applications).
// Secrets needed: RESEND_API_KEY, FROM_EMAIL, WEBHOOK_SECRET (SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided automatically).
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const esc = (s: unknown) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

const shell = (title: string, body: string) => `
<div style="font-family:Arial,sans-serif;background:#f3f5f8;padding:24px">
  <div style="max-width:560px;margin:auto;background:#fff;border-radius:14px;overflow:hidden;border:1px solid #e6ebf1">
    <div style="background:#111827;color:#fff;padding:18px 24px;font-size:18px;font-weight:700">TalenTO <span style="color:#34d399">Resourcing</span></div>
    <div style="padding:24px;color:#1f2937;line-height:1.6">
      <h2 style="margin:0 0 12px;font-size:20px">${title}</h2>${body}
    </div>
    <div style="padding:14px 24px;background:#f8fafc;color:#6b7280;font-size:12px">This is an automated message from TalenTO Resourcing.</div>
  </div>
</div>`;

async function send(to: string, subject: string, html: string) {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${Deno.env.get("RESEND_API_KEY")}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: Deno.env.get("FROM_EMAIL"), to, subject, html }),
  });
  if (!res.ok) console.error("Resend error", res.status, await res.text());
  return res.ok;
}

Deno.serve(async (req) => {
  if (req.headers.get("x-webhook-secret") !== Deno.env.get("WEBHOOK_SECRET")) {
    return new Response("Unauthorized", { status: 401 });
  }
  const payload = await req.json();
  if (payload.type !== "INSERT" || !payload.record) return new Response("ignored");
  const app = payload.record;

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: job } = await db.from("jobs").select("title,company_name,location,employer_id").eq("id", app.job_id).single();
  const { data: cand } = await db.from("profiles").select("full_name,email,phone,city,headline,experience_years").eq("id", app.candidate_id).single();
  if (!job || !cand) return new Response("missing data", { status: 200 });

  const company = job.company_name || "the employer";
  const dashboard = `${Deno.env.get("SITE_URL") ?? ""}/dashboard`;

  // 1) Confirmation to the candidate
  if (cand.email) {
    await send(
      cand.email,
      `Application received: ${job.title}`,
      shell(
        "Your application was submitted",
        `<p>Hi ${esc(cand.full_name || "there")},</p>
         <p>We have received your application for <b>${esc(job.title)}</b> at <b>${esc(company)}</b>${job.location ? ` (${esc(job.location)})` : ""}.</p>
         <p>You can track its progress any time from your dashboard.</p>
         ${dashboard.startsWith("http") ? `<p><a href="${esc(dashboard)}" style="background:#111827;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;display:inline-block">Track application</a></p>` : ""}
         <p style="color:#6b7280;font-size:13px">Good luck!</p>`
      )
    );
  }

  // 2) Notification to the employer
  if (job.employer_id) {
    const { data: emp } = await db.from("profiles").select("email,full_name").eq("id", job.employer_id).single();
    if (emp?.email) {
      await send(
        emp.email,
        `New applicant for ${job.title}`,
        shell(
          "You have a new applicant",
          `<p><b>${esc(cand.full_name || "A candidate")}</b> applied for <b>${esc(job.title)}</b>.</p>
           <p>${esc(cand.headline || "")}${cand.experience_years != null ? ` · ${esc(cand.experience_years)} yrs experience` : ""}${cand.city ? ` · ${esc(cand.city)}` : ""}</p>
           <p>Open your employer dashboard to view the resume and update the status.</p>`
        )
      );
    }
  }
  return new Response("ok");
});
