import React, { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BriefcaseBusiness, Eye, GraduationCap, Globe2, Heart, MapPin } from "lucide-react";
import { cleanCompany, dateLabel, salaryLabel } from "../lib/util";
import { JobDrawer } from "./Extras";

export default function JobCard({ job: j, saved, onToggleSave }) {
  const company = cleanCompany(j.company_name) || "Confidential Employer";
  const [peek, setPeek] = useState(false);
  return (
    <article className="job-card">
      {peek && <JobDrawer job={j} onClose={() => setPeek(false)} />}
      <div className="job-card-top">
        <div className="company-avatar" aria-hidden="true">{company.slice(0, 1).toUpperCase()}</div>
        <div className="job-card-main">
          {j.is_featured && <span className="badge featured">Featured</span>}
          <h3><Link to={`/jobs/${j.id}`}>{j.title}</Link></h3>
          <p>{company}</p>
        </div>
        {onToggleSave && (
          <button
            className={"save-btn" + (saved ? " on" : "")}
            title={saved ? "Remove from saved jobs" : "Save job"}
            aria-label={saved ? "Remove from saved jobs" : "Save job"}
            aria-pressed={!!saved}
            onClick={() => onToggleSave(j.id)}
          >
            <Heart size={19} fill={saved ? "currentColor" : "none"} />
          </button>
        )}
      </div>

      <p className="job-desc">
        {j.short_description || (j.description || "").slice(0, 160) || "Explore this opportunity and review the full job details."}
      </p>

      <div className="job-tags">
        <span><MapPin size={14} />{j.location || "India"}</span>
        <span><BriefcaseBusiness size={14} />{j.job_type || "Full-time"}</span>
        <span><Globe2 size={14} />{j.work_mode || "On-site"}</span>
        {j.experience && <span><GraduationCap size={14} />{j.experience}</span>}
      </div>

      <div className="job-card-bottom">
        <div className="job-money"><b>{salaryLabel(j)}</b><small className="posted">Posted {dateLabel(j.published_at || j.created_at)}</small></div>
        <div>
          <button type="button" className="btn small outline-navy" onClick={() => setPeek(true)}><Eye size={14} /> Quick view</button>
          <Link className="btn small navy" to={`/jobs/${j.id}#apply`}>Apply Now <ArrowRight size={14} /></Link>
        </div>
      </div>
    </article>
  );
}
