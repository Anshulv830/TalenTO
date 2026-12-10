# TalenTO Resourcing - Website + Backend

React + Vite frontend, Supabase backend (Postgres database, login, private resume storage, row-level security).
No separate server is needed.

## What is included
**Public:** Home, Find Jobs (search + filters), Job detail + Apply, Career Services (paid, UPI), For Employers, About, Contact, FAQ, Privacy / Terms / Refund.

**Candidate dashboard:** applications + status, withdraw, saved jobs, profile, private resume upload, my orders.

**Employer dashboard:** post / edit / close jobs (admin approves before they go live), applicants list, open applicant resumes, change application status, company profile.

**Admin dashboard:** overview, approve / reject / feature jobs, all applications, users (role, block), enquiries, service orders (verify UTR), edit FAQs / testimonials / services, UPI payment settings.

Removed on purpose: ads, banners, sponsored jobs, affiliates, blog, chat, agent/recruiter roles.

## Animations (built in, no extra packages)
Scroll-reveal and staggered cards, rotating hero words, 3D tilt card, floating particles, animated counters, industries marquee,
cursor spotlight on cards, button shine, page and tab transitions, scroll-progress bar, skeleton loaders, animated modals, back-to-top.
All motion lives in `src/lib/motion.jsx` + the "MOTION LAYER" at the end of `src/styles.css`.
It switches itself off for visitors who enable "reduce motion" in their device settings.

## Setup (about 15 minutes)

1. **Create a Supabase project** at supabase.com (free tier is fine).
2. **Create the database:** Supabase -> SQL Editor -> New query -> paste all of `supabase/schema.sql` -> Run.
   (Safe to run again. It also creates the private `resumes` storage bucket and starter FAQs / services.)
3. **Auth settings:** Authentication -> URL Configuration:
   - Site URL: your website address (for testing: `http://localhost:5173`)
   - Redirect URLs: add `http://localhost:5173/**` and your live domain `https://YOURDOMAIN/**`
   - Authentication -> Providers -> Email: keep "Confirm email" ON for production.
4. **Environment file:** copy `.env.example` to `.env` and fill:
   - `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` (Supabase -> Project Settings -> API; use the anon / publishable key ONLY, never the service_role key)
   - `VITE_WHATSAPP_NUMBER`, `VITE_CONTACT_EMAIL`
5. **Run locally:** `npm install` then `npm run dev` and open http://localhost:5173
6. **Make yourself admin:** register on the website, then in the SQL Editor run
   `update public.profiles set role = 'admin' where email = 'YOUR@EMAIL.COM';`
   Log out and in again. You now see the Admin dashboard.
7. **Add your UPI ID:** Admin -> Payment settings. Add your real FAQs, testimonials and services under Website content.
8. **Deploy:** `npm run build` creates `dist/`. Host on Cloudflare Pages / Netlify / Vercel (build command `npm run build`, output `dist`, add the 4 env variables). `public/_redirects` already handles page routing on Cloudflare / Netlify; on Vercel add a rewrite of all paths to `/index.html`.

## How it works / security
- Every table has Row Level Security. The browser can only do what the rules in `schema.sql` allow.
- Nobody can make themselves admin (a database trigger blocks role changes). Only an admin can change roles.
- Employers cannot publish or feature their own jobs; they are saved as "pending" until an admin approves.
- Applicants' resumes are private. Only the candidate, admins and the employer of the job they applied to can open them (short-lived signed links).
- Order amounts are always read from the `services` table by the database, never from the browser.
- Contact form is spam-limited (5 per email per hour) and has a honeypot field.

## Payments (manual UPI)
Customer clicks Order -> sees your UPI ID -> pays in any UPI app -> enters the UTR -> order appears in Admin -> Orders as "pending".
Check the UTR in your bank app, then set the order to "paid" and later "completed".
Automatic gateways (Razorpay etc.) can be added later as a Supabase Edge Function.

## Honest status
The code was syntax-checked, bundled and rendered with mock data in a browser. It has **not** been run against a live Supabase project (no network in the build environment), so do one test pass: register a candidate, register an employer, post a job, approve it as admin, apply, change status, place a test order.

## Project structure
```
supabase/schema.sql      complete database + security rules + storage
src/pages/               public pages
src/pages/dashboard/     candidate, employer, admin dashboards
src/components/          layout, job card, forms, shared UI
src/styles.css           design system
```

## Extra pro features
- Toast notifications, offline banner, error boundary (no more blank screens)
- SEO: Open Graph tags, favicon, web manifest, Google JobPosting structured data on every job
- CSV export (applicants, users, orders, enquiries, applications)
- Admin overview chart (applications in the last 14 days)
- Candidate: application progress tracker and profile-strength meter
- Jobs: "posted within" and minimum-salary filters; job page: similar jobs, WhatsApp share, "closing soon" badge

## Application emails (candidate + employer)
When someone applies, they get a "Application received" email and the employer gets a "New applicant" email.
This is done with a Supabase Edge Function + Resend. It is **not active until you set it up**:

1. Create a free account at resend.com, add and verify your domain (without a verified domain Resend only delivers to your own address), and create an API key.
2. Install the Supabase CLI, then in this folder run:
   ```
   supabase login
   supabase link --project-ref YOUR_PROJECT_REF
   supabase secrets set RESEND_API_KEY=re_xxx FROM_EMAIL="TalenTO <jobs@yourdomain.com>" WEBHOOK_SECRET=choose-a-long-random-string SITE_URL=https://your-site.com
   supabase functions deploy application-email --no-verify-jwt
   ```
3. In Supabase Dashboard > Database > Webhooks > Create: table `applications`, event `Insert`, type "Supabase Edge Functions", pick `application-email`, and add HTTP header `x-webhook-secret` = the same WEBHOOK_SECRET.
4. Test by applying to a job. Logs: Dashboard > Edge Functions > application-email > Logs.

## Theme, mobile bar, images
- **Dark mode**: moon/sun button in the header. First visit follows the device setting; choice is remembered. Dark colours are generated from `src/styles.css` into the block at the bottom ("DARK MODE (generated)"). If you change light colours later, edit the light rules and tell Claude to regenerate, or tweak the dark block by hand.
- **Mobile bottom tab bar**: Home / Jobs / Services / Account (visible under 900px, hidden on job detail pages which have their own Apply bar).
- **Placeholder images**: `public/img/hero-team.svg` is a placeholder illustration. To use a real photo, put it at `public/img/hero-team.jpg` and change the path in `src/pages/Home.jsx` (`hm-visual-photo`).

## TalenTO Internship Program
Internships are posted **only by TalenTO admins** (employers cannot create them) and are visible to everyone at `/internship`.
- Admin panel > **Internships** > **Programs** > Add: title, domain, duration, mode, stipend, seats, description, benefits, last date. Untick "Open for applications" to hide a track.
- Students apply without creating an account (name, email, phone, college, course, year, optional resume link). One application per email per program; closed after the last date.
- Admin panel > Internships > **Applications**: search, change status (new / shortlisted / selected / rejected), export CSV.
- A popup announces the program to visitors 3 seconds after they land (once every few days; not on login/dashboard pages). It appears only while at least one track is open, so closing all tracks turns the popup, the nav "NEW" tag and the home banner off automatically.
- Existing databases: run `supabase/schema.sql` again in the SQL Editor to create the two new tables.
