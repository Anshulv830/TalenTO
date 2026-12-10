# Going live: talentoresourcing.in

You do NOT need paid hosting. The website is a static frontend (free to host) and Supabase is the backend (free plan is enough to start).

## 1. Supabase (backend)
1. supabase.com > New project. Save the database password.
2. SQL Editor > paste all of `supabase/schema.sql` > Run. (Safe to run again.)
3. Project Settings > API: copy the **Project URL** and the **anon / publishable key**.
4. Authentication > URL Configuration:
   - Site URL: `https://talentoresourcing.in`
   - Redirect URLs: add `https://talentoresourcing.in/**` and `https://www.talentoresourcing.in/**`
5. **Emails (important):** Supabase's built-in mail sender allows only a few emails per hour. For real users, set a custom SMTP: Authentication > Emails > SMTP Settings (Resend, Brevo or Gmail SMTP all have free plans). Until then you can switch off "Confirm email" under Authentication > Providers > Email, so signups work without email.
6. Make yourself admin: register on the live site first, then in SQL Editor run
   `update public.profiles set role='admin' where email='YOUR_EMAIL';`
7. Admin panel > Payment settings: enter your UPI ID and name.

## 2. Frontend hosting (free): pick ONE
**Cloudflare Pages / Netlify / Vercel** all work. Steps (same idea everywhere):
1. Upload this folder to a GitHub repository.
2. Create a new project from that repo. Build command: `npm run build`. Output folder: `dist`.
3. Add environment variables:
   - `VITE_SUPABASE_URL` = your Project URL
   - `VITE_SUPABASE_PUBLISHABLE_KEY` = your anon/publishable key
   - `VITE_WHATSAPP_NUMBER` = 91XXXXXXXXXX
   - `VITE_CONTACT_EMAIL` = your email
4. Deploy. You get a temporary address like `yourproject.pages.dev`. Test it first.
5. Single-page routing is already handled by `public/_redirects` (Netlify and Cloudflare Pages). On Vercel add a `vercel.json` with `{"rewrites":[{"source":"/(.*)","destination":"/index.html"}]}`.

## 3. Connect your domain
In the hosting dashboard: Custom domains > add `talentoresourcing.in` (and `www.talentoresourcing.in`). It shows the DNS records to create. Add them where you bought the domain (registrar DNS panel):
- Easiest: change the domain's **nameservers** to Cloudflare (free) and add the domain to Cloudflare Pages, which sets everything up.
- Otherwise: add the A/CNAME records the host shows. HTTPS certificate is automatic. DNS can take from a few minutes up to 24 hours.

## 4. After going live, test once
Register as candidate > apply to a job with a resume > register as employer > post a job > approve it from admin > place a test service order. Also check password reset email.

## Free plan limits to know
- Supabase free projects pause after about 7 days with no activity (the site then errors until you press "Restore" in the dashboard). Visit it weekly, or upgrade to Pro (about $25/month) when you have real traffic.
- 500 MB database, 1 GB file storage (resumes) on the free plan.

## Optional
- Application emails: see README ("Application emails").
- Social links: set `VITE_LINKEDIN_URL`, `VITE_INSTAGRAM_URL`, etc.
