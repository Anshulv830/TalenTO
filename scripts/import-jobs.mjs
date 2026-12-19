const SUPABASE_URL = process.env.SUPABASE_URL?.replace(/\/$/, "");
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const JOOBLE_KEY = process.env.JOOBLE_API_KEY;
const MAX_DAILY = 20;

if (!SUPABASE_URL || !SUPABASE_KEY) throw new Error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");

const weekday = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" })).getDay();
const cityRotation = {
  0: ["Bhopal", "Indore"],
  1: ["Delhi", "Lucknow"],
  2: ["Mumbai", "Pune"],
  3: ["Bengaluru", "Hyderabad"],
  4: ["Chennai", "Coimbatore"],
  5: ["Kolkata", "Bhubaneswar"],
  6: ["Ahmedabad", "Jaipur"],
};
const cities = cityRotation[weekday] || ["Bhopal", "Indore"];
const terms = ["fresher", "entry level", "internship", "0-1 years"];
const headers = { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`, "Content-Type": "application/json" };

async function supabase(path, options = {}) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { ...options, headers: { ...headers, ...(options.headers || {}) } });
  const body = await res.text();
  if (!res.ok) throw new Error(`Supabase ${res.status}: ${body.slice(0, 500)}`);
  return body ? JSON.parse(body) : null;
}

function asText(v) { return typeof v === "string" ? v.trim() : v == null ? "" : String(v).trim(); }
function safeUrl(v) {
  try { const u = new URL(v); return ["http:", "https:"].includes(u.protocol) ? u.toString() : ""; }
  catch { return ""; }
}

function normalize(raw, source) {
  const title = asText(raw.title || raw.jobTitle || raw.name);
  const company = asText(
    raw.company || raw.company_name || raw.companyName || raw.employer
  );

  const location =
    asText(raw.location || raw.city || raw.jobLocation || raw.region) || "India";

  const applyUrl = safeUrl(
    raw.link || raw.url || raw.applicationLink || raw.apply_url || raw.applyUrl
  );

  // Prefer complete description over short API snippets.
  const rawDescription =
    raw.description ||
    raw.jobDescription ||
    raw.job_description ||
    raw.snippet ||
    raw.summary ||
    raw.short_description;

  const description = asText(rawDescription)
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();

  const experienceRaw = asText(
    raw.experience ||
    raw.experienceYears ||
    raw.seniority ||
    raw.experience_required
  );

//
  const hrName = asText(
    raw.hr_name || raw.hrName ||
    raw.recruiter_name || raw.recruiterName ||
    raw.contact_person || raw.contactPerson
  );

  const contactText = [
    asText(raw.contact),
    asText(raw.contact_details),
    asText(raw.description),
    asText(raw.jobDescription),
    asText(raw.job_description),
    asText(raw.snippet),
  ].join(" ");

  const hrEmail = (
    asText(raw.hr_email || raw.hrEmail || raw.contact_email || raw.contactEmail) ||
    (contactText.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i) || [])[0] ||
    ""
  ).toLowerCase();

  const rawPhone =
    asText(raw.hr_phone || raw.hrPhone || raw.contact_number ||
      raw.contactNumber || raw.mobile || raw.phone) ||
    (contactText.match(/(?:\+91[\s-]?)?[6-9]\d{9}\b/) || [])[0] ||
    "";

  const hrPhone = rawPhone.replace(/[^\d+]/g, "");
//

  const typeRaw = asText(
    raw.type || raw.job_type || raw.employmentType || raw.employment_type
  );

  const evidence =
    `${title} ${description} ${experienceRaw} ${typeRaw}`.toLowerCase();

  const eligible =
    /\bfresher\b|\bentry[ -]?level\b|\b0\s*(?:-|–|to)\s*1\s*(?:year|yr)s?\b|\bno experience\b|\bintern(ship)?\b/.test(evidence);

  // Reject incomplete or unreliable listings.
  if (!title || !company || !applyUrl || !eligible) return null;
  if (description.length < 180) return null;
  if (/\.\.\.$|…$/.test(description)) return null;

  const jobType =
    /intern/.test(`${title} ${typeRaw}`.toLowerCase())
      ? "Internship"
      : /part.?time/.test(typeRaw.toLowerCase())
        ? "Part-time"
        : "Full-time";

  const remote = /remote|work from home|wfh/i.test(
    `${location} ${description}`
  );

  const salary = asText(raw.salary || raw.salaryRange || raw.salary_range);

  const salaryNums = (salary.match(/[\d,]+/g) || [])
    .map(x => Number(x.replace(/,/g, "")))
    .filter(Number.isFinite);

  const shortDescription =
    description.length > 200
      ? `${description.slice(0, 197).trim()}...`
      : description;

  return {
    title: title.slice(0, 160),
    company_name: company.slice(0, 180),
    location: location.slice(0, 180),
    category: "General",
    job_type: jobType,
    work_mode: remote ? "Remote" : "On-site",

    // Never invent experience requirements.
    experience: experienceRaw.slice(0, 100) || "Not specified",

    salary_min: salaryNums[0] || null,
    salary_max: salaryNums.length > 1 ? salaryNums[1] : null,
    salary_hidden: salaryNums.length === 0,

    short_description: shortDescription,
    description: description.slice(0, 12000),

    status: "pending",
    is_featured: false,
    apply_url: applyUrl,
    source_name: source,
    hr_name: hrName.slice(0, 150) || null,
    hr_phone: hrPhone.slice(0, 20) || null,
    hr_email: hrEmail.slice(0, 180) || null,
    expires_at: new Date(Date.now() + 30 * 86400000).toISOString(),
  };
}


async function fetchJooble(city, keyword) {
  if (!JOOBLE_KEY) return [];
const res = await fetch(`https://in.jooble.org/api/${encodeURIComponent(JOOBLE_KEY)}`, {    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ keywords: keyword, location: city, page: "1" }),
  });
  if (!res.ok) { console.warn(`Jooble ${city}/${keyword}: HTTP ${res.status}`); return []; }
  const data = await res.json();
  return (Array.isArray(data.jobs) ? data.jobs : []).map(x => normalize(x, "Jooble")).filter(Boolean);
}

async function fetchYouth4work(city, keyword) {
  const res = await fetch("https://mcp.youth4work.com/api/v1/public/tools/search_jobs", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query: `${keyword} ${city}`, type: keyword === "internship" ? "internship" : "full-time", page: 1 }),
  });
  if (!res.ok) { console.warn(`Youth4work ${city}/${keyword}: HTTP ${res.status}`); return []; }
  const data = await res.json();
  const rows = Array.isArray(data) ? data : data.jobs || data.results || data.data || [];
  return rows.map(x => normalize(x, "Youth4work")).filter(Boolean);
}

function fingerprint(j) {
  return `${String(j.title || "").toLowerCase()}|${String(j.company_name || "").toLowerCase()}|${String(j.location || "").toLowerCase()}`;
}
// Close expired external listings before importing today's new results.
const today = new Date().toISOString();
const expired = await fetch(`${SUPABASE_URL}/rest/v1/jobs?source_name=not.is.null&expires_at=lt.${encodeURIComponent(today)}&status=in.(pending,published)&select=id`, {
  method: "PATCH", headers: { ...headers, Prefer: "return=minimal" }, body: JSON.stringify({ status: "closed" }),
});
if (!expired.ok) throw new Error(`Could not close expired imported jobs: ${expired.status} ${await expired.text()}`);

const candidates = [];
for (const city of cities) {
  for (const term of terms) {
    if (candidates.length >= MAX_DAILY * 3) break;
    const results = await Promise.allSettled([fetchJooble(city, term), fetchYouth4work(city, term)]);
    for (const result of results) if (result.status === "fulfilled") candidates.push(...result.value);
  }
}

const existing = await supabase("jobs?select=title,company_name,location,apply_url&limit=10000") || [];
const knownUrls = new Set(existing.map(x => x.apply_url).filter(Boolean).map(x => x.toLowerCase()));
const knownFingerprints = new Set(existing.map(fingerprint));
const fresh = [];
for (const job of candidates) {
  const url = job.apply_url.toLowerCase();
  const fp = fingerprint(job);
  if (knownUrls.has(url) || knownFingerprints.has(fp)) continue;
  knownUrls.add(url); knownFingerprints.add(fp); fresh.push(job);
  if (fresh.length >= MAX_DAILY) break;
}

if (fresh.length) {
  const inserted = await supabase("jobs", { method: "POST", headers: { Prefer: "return=representation" }, body: JSON.stringify(fresh) });
  console.log(`Imported ${inserted.length} jobs as pending approval. Cities: ${cities.join(", ")}.`);
} else {
  console.log(`No new eligible jobs today. Cities checked: ${cities.join(", ")}.`);
}
console.log(`Daily maximum: ${MAX_DAILY}; candidate results checked: ${candidates.length}.`);
