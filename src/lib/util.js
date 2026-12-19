import { supabase } from "../supabase";
import { toast } from "../components/Toast";

export const money = (v) =>
  (v || v === 0) && v !== "" ? `₹${Number(v).toLocaleString("en-IN")}` : "Not disclosed";

export const salaryLabel = (j) =>
  j.salary_hidden || (!j.salary_min && !j.salary_max)
    ? "Salary not disclosed"
    : `${money(j.salary_min || j.salary_max)}${
        j.salary_min && j.salary_max ? " – " + money(j.salary_max) : j.salary_min ? "+" : ""
      }`;

export const dateLabel = (v) =>
  v ? new Date(v).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "Recently";

export const clean = (v) => String(v ?? "").trim();

/** Fix known data-entry typos in category names coming from the database. */
export const cleanCategory = (v) =>
  clean(v).replace(/\bfainance\b/gi, "Finance").replace(/\s+/g, " ");

/** Raw database spellings that should match a cleaned category when filtering. */
export const categoryVariants = (v) => {
  const c = cleanCategory(v);
  const alt = c.replace(/\bfinance\b/gi, "Fainance");
  return alt === c ? [c] : [c, alt];
};

/** Tidy employer names entered inconsistently (e.g. "DMART!", "lancesoft"). */
export const cleanCompany = (v) => {
  const known = { dmart: "DMart", lancesoft: "LanceSoft", hdfc: "HDFC Bank" };
  const c = clean(v).replace(/[!]+$/g, "").trim();
  return known[c.toLowerCase()] || c;
};

/** Hide internal placeholder text in stipend fields. */
export const cleanStipend = (v) => {
  const c = clean(v);
  return /leave empty|placeholder|tbd|n\/?a/i.test(c) ? "" : c;
};

/** Strip characters that would break a PostgREST .or() filter. */
export const safeTerm = (v) =>
  clean(v).replace(/[,()%*\\:"']/g, " ").replace(/\s+/g, " ").trim();

export function setMeta({ title, description, image }) {
  const set = (sel, attr, key, value) => {
    if (!value) return;
    let m = document.querySelector(sel);
    if (!m) { m = document.createElement("meta"); m.setAttribute(attr, key); document.head.appendChild(m); }
    m.setAttribute("content", value);
  };
  if (title) document.title = title;
  set('meta[name="description"]', "name", "description", description);
  set('meta[property="og:title"]', "property", "og:title", title);
  set('meta[property="og:description"]', "property", "og:description", description);
  set('meta[property="og:image"]', "property", "og:image", image);
  set('meta[property="og:url"]', "property", "og:url", window.location.href);
}

/** Injects schema.org JobPosting JSON-LD so Google can show the job in search. Returns a cleanup. */

/** Injects schema.org JobPosting JSON-LD so Google can show the job in search. Returns a cleanup. */
export function jobStructuredData(job) {
  const map = {
    "Full-time": "FULL_TIME",
    "Part-time": "PART_TIME",
    Contract: "CONTRACTOR",
    Internship: "INTERN",
    Temporary: "TEMPORARY"
  };

  const isRemote = job.work_mode === "Remote";

  const data = {
    "@context": "https://schema.org/",
    "@type": "JobPosting",
    title: job.title,
    description: (job.description || job.short_description || job.title).replace(/\n/g, "<br/>"),
    datePosted: (job.published_at || job.created_at || "").slice(0, 10),
    employmentType: map[job.job_type] || "FULL_TIME",
    hiringOrganization: {
      "@type": "Organization",
      name: job.company_name || "TalenTO Resourcing"
    }
  };

  if (isRemote) {
    data.jobLocationType = "TELECOMMUTE";
    data.applicantLocationRequirements = {
      "@type": "Country",
      name: "India"
    };
  } else {
    data.jobLocation = {
      "@type": "Place",
      address: {
        "@type": "PostalAddress",
        addressLocality: job.location || "India",
        addressCountry: "IN"
      }
    };
  }

  if (job.expires_at) data.validThrough = job.expires_at;

  if (!job.salary_hidden && (job.salary_min || job.salary_max)) {
    data.baseSalary = {
      "@type": "MonetaryAmount",
      currency: "INR",
      value: {
        "@type": "QuantitativeValue",
        minValue: job.salary_min || job.salary_max,
        maxValue: job.salary_max || job.salary_min,
        unitText: "YEAR"
      }
    };
  }

  const el = document.createElement("script");
  el.type = "application/ld+json";
  el.text = JSON.stringify(data);
  document.head.appendChild(el);

  return () => el.remove();
}


/** Download rows (array of objects) as a CSV file that opens correctly in Excel. */
export function downloadCsv(filename, rows) {
  if (!rows.length) { toast("Nothing to export yet.", "info"); return; }
  const cols = Object.keys(rows[0]);
  const esc = (v) => { let t = String(v ?? ""); if (/^[=+\-@\t\r]/.test(t)) t = "'" + t; return `"${t.replace(/"/g, '""')}"`; };
  const csv = [cols.join(","), ...rows.map((r) => cols.map((c) => esc(r[c])).join(","))].join("\r\n");
  const url = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: filename });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Profile strength 0-100 + the first missing item. */
export function profileStrength(p) {
  const checks = [
    ["full_name", "your name"], ["phone", "a phone number"], ["city", "your city"],
    ["headline", "a professional headline"], ["skills", "your skills"], ["experience_years", "your experience"], ["resume_path", "your resume"]
  ];
  const done = checks.filter(([k]) => p?.[k] !== null && p?.[k] !== undefined && p?.[k] !== "").length;
  const missing = checks.find(([k]) => p?.[k] === null || p?.[k] === undefined || p?.[k] === "");
  return { percent: Math.round((done / checks.length) * 100), missing: missing?.[1] };
}

export const daysLeft = (iso) => (iso ? Math.ceil((new Date(iso) - Date.now()) / 864e5) : null);

export const APPLICATION_STATUSES = ["submitted", "reviewed", "shortlisted", "interview", "selected", "rejected", "withdrawn"];
export const JOB_TYPES = ["Full-time", "Part-time", "Contract", "Internship", "Temporary"];
export const WORK_MODES = ["On-site", "Hybrid", "Remote"];

const RESUME_TYPES = {
  "application/pdf": "pdf",
  "application/msword": "doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx"
};

export function validateResume(file) {
  if (!file) return "Please choose a file.";
  if (!RESUME_TYPES[file.type]) return "Resume must be a PDF, DOC or DOCX file.";
  if (file.size > 5 * 1024 * 1024) return "Resume must be 5 MB or smaller.";
  return "";
}

/** Uploads a resume to the private bucket and stores its path on the profile. */
export async function uploadResume(userId, file) {
  const problem = validateResume(file);
  if (problem) return { error: problem };
  const path = `${userId}/${crypto.randomUUID()}.${RESUME_TYPES[file.type]}`;
  const up = await supabase.storage.from("resumes").upload(path, file, { contentType: file.type });
  if (up.error) return { error: up.error.message };
  const { error } = await supabase.from("profiles").update({ resume_path: path, resume_name: file.name.slice(0, 200) }).eq("id", userId);
  if (error) return { error: error.message };
  return { path, name: file.name };
}

/** Opens a private resume through a short-lived signed link. */
export async function openResume(path) {
  const { data, error } = await supabase.storage.from("resumes").createSignedUrl(path, 120);
  if (error || !data?.signedUrl) { toast("Could not open this resume.", "error"); return; }
  window.open(data.signedUrl, "_blank", "noopener");
}

export const JOB_COLUMNS =
  "id,title,company_name,location,category,job_type,work_mode,experience,short_description,description,salary_min,salary_max,salary_hidden,is_featured,created_at,published_at,apply_url,source_name,hr_name,hr_phone,hr_email";
export const friendlyError = (e) => {
  const m = e?.message || String(e || "");
  if (/duplicate key/i.test(m)) return "This record already exists.";
  if (/row-level security/i.test(m)) return "You do not have permission to do that.";
  if (/Failed to fetch|NetworkError/i.test(m)) return "Network problem. Please check your connection and try again.";
  return m || "Something went wrong. Please try again.";
};
