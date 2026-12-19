# TalenTO Automatic Job Import Setup

## What this system does
- Runs daily at 09:00 AM IST through GitHub Actions.
- Searches Jooble and Youth4work for India-based fresher, entry-level and internship jobs.
- Imports a maximum of 20 eligible, non-duplicate jobs per run.
- All imported jobs remain pending until admin approval.
- Saves the original application URL and job source.
- Closes expired imported jobs automatically.
- Rotates Indian cities by weekday.

## Required GitHub Actions Secrets
Add these secrets in GitHub Repository Settings → Secrets and variables → Actions:

- SUPABASE_URL
- SUPABASE_SERVICE_ROLE_KEY
- JOOBLE_API_KEY

Never share or commit secret keys.

## Database
The required columns are:
- apply_url
- source_name

The migration has already been applied to the existing Supabase project. Do not create a new database.

## GitHub Workflow
Workflow file:
`.github/workflows/daily-job-import.yml`

Schedule: Daily at 09:00 AM IST.

Manual execution is also supported through GitHub Actions.

## Important
- Maximum 20 jobs per run, not a guaranteed count.
- Jobs require admin approval before publishing.
- Original external Apply URLs are preserved.
- TalenTO's existing internal application flow remains unchanged.
- Never commit `.env`, `node_modules`, or `dist`.
- Do not use Adzuna credentials or the old Adzuna workflow.