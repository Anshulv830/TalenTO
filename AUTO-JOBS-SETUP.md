# TalenTO automatic job import patch

## What this patch does
- Runs daily at 09:00 India Standard Time through GitHub Actions; also supports manual runs.
- Checks Jooble and Youth4work for India-based fresher, entry-level and internship listings.
- Imports at most 20 eligible, non-duplicate jobs per run as `pending` (admin approval remains required).
- Saves the original apply URL and source name. External job detail pages open the original application website; TalenTO's existing internal application flow remains unchanged.
- Closes expired externally imported jobs.
- Rotates the city pair by weekday.

## Files to copy into the existing repository
Copy the folders/files in this patch into the root of the existing `TalenTO` repository, keeping the same paths. Do not replace the whole project with this patch.

## Database step
Run `supabase/migrations/20261220_external_job_sources.sql` in Supabase SQL Editor. It uses `IF NOT EXISTS`, so it is safe if the two columns were already added.

## GitHub secrets required
The repository must have these Actions secrets:
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `JOOBLE_API_KEY`

Never put the service-role key or Jooble key in frontend code or commit them to Git.

## Important
The import limit is a maximum, not a guarantee: fewer than 20 jobs may be imported if the sources return fewer eligible listings. All imports remain pending until an admin approves them. Review source terms and job accuracy before publishing.
