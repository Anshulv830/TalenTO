
import { createClient } from "@supabase/supabase-js";
import { loadEnv } from "vite";
import fs from "node:fs";
import path from "node:path";

const env = loadEnv("production", process.cwd(), "VITE_");

const supabaseUrl = env.VITE_SUPABASE_URL;
const supabaseKey = env.VITE_SUPABASE_PUBLISHABLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  throw new Error("Supabase environment variables are missing.");
}

const supabase = createClient(supabaseUrl, supabaseKey);
const BASE_URL = "https://talentoresourcing.in";

async function generateSitemap() {
  const { data: jobs, error } = await supabase
    .from("jobs")
    .select("id, published_at, created_at")
    .eq("status", "published");

  if (error) {
    throw new Error(`Could not fetch published jobs: ${error.message}`);
  }

  const staticUrls = [
    "/", "/jobs", "/internship", "/services",
    "/employers", "/about", "/contact", "/faq"
  ];

  const jobUrls = (jobs || []).map((job) => ({
    url: `/jobs/${job.id}`,
    lastmod: job.published_at || job.created_at
  }));

  const entries = [
    ...staticUrls.map((url) => ({ url, lastmod: null })),
    ...jobUrls
  ];

  const xmlUrls = entries.map(({ url, lastmod }) => `
  <url>
    <loc>${BASE_URL}${url}</loc>
    ${lastmod ? `<lastmod>${new Date(lastmod).toISOString()}</lastmod>` : ""}
  </url>`).join("");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${xmlUrls}
</urlset>`;

  fs.mkdirSync("dist", { recursive: true });
  fs.writeFileSync(path.resolve("dist", "sitemap.xml"), xml.trim() + "\n", "utf8");

  console.log(`Sitemap generated with ${entries.length} URLs.`);
}

generateSitemap().catch((error) => {
  console.error(error);
  process.exit(1);
});
