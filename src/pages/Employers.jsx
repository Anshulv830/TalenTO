import React, { useEffect } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BadgeCheck, ClipboardList, FileCheck2, Rocket, ShieldCheck, Users } from "lucide-react";
import { useAuth } from "../context/Auth";
import { setMeta } from "../lib/util";
import { EnquiryForm } from "../components/Forms";
import { PageHero } from "../components/ui";
import EmployerPlans from "../components/EmployerPlans";

const BENEFITS = [
  [Users, "Qualified candidates", "Reach active job seekers across India and industries."],
  [ShieldCheck, "Reviewed postings", "Every job is reviewed before it goes live, keeping listings genuine."],
  [ClipboardList, "Simple hiring dashboard", "Post jobs, view applicants and update their status in one place."],
  [FileCheck2, "Secure resume access", "Open resumes of your applicants safely, only for your own jobs."],
  [BadgeCheck, "Recruitment support", "Our team can source, screen and shortlist candidates for you."],
  [Rocket, "Faster hiring", "Cut the time between requirement and joining."]
];

export default function Employers() {
  const { role, session } = useAuth();
  useEffect(() => setMeta({ title: "For Employers | TalenTO Resourcing", description: "Hire the right talent with TalenTO Resourcing." }), []);

  return (
    <>
      <PageHero eyebrow="FOR EMPLOYERS" title={<>Hire <em>better, faster</em></>}>
        Post openings yourself or let our recruitment team find the right people for your business.
      </PageHero>

      <div className="page">
        <div className="container">
          <div className="hm-grid-3">
            {BENEFITS.map(([Icon, t, d]) => (
              <article className="hm-card" key={t}>
                <div className="hm-card-top"><div className="hm-icon-box"><Icon /></div></div>
                <h3>{t}</h3><p>{d}</p>
              </article>
            ))}
          </div>

          <h2 style={{ fontSize: 30, letterSpacing: "-.03em", margin: "56px 0 8px", textAlign: "center" }}>Hiring plans &amp; pricing</h2>
          <p className="muted" style={{ textAlign: "center", margin: "0 auto 30px", maxWidth: 620, lineHeight: 1.8 }}>
            Hire faster, pay only on joining. Start with a single job post, or let our team screen and shortlist for you.
          </p>
          <EmployerPlans />

          <div className="cards-2" style={{ marginTop: 48, alignItems: "start" }}>
            <div>
              <h2 style={{ fontSize: 30, letterSpacing: "-.03em", margin: "0 0 12px" }}>Start hiring today</h2>
              <p className="muted" style={{ lineHeight: 1.8 }}>
                Create a free employer account to post jobs and manage applicants, or send us your requirement and we will take care of the rest.
              </p>
              <div className="form-actions" style={{ marginTop: 18 }}>
                {session && role === "employer" ? (
                  <Link className="btn navy" to="/dashboard">Open employer dashboard <ArrowRight size={16} /></Link>
                ) : (
                  <Link className="btn navy" to="/login" state={{ mode: "signup", role: "employer" }}>Register as employer <ArrowRight size={16} /></Link>
                )}
                <Link className="btn outline-navy" to="/services">Our services</Link>
              </div>
            </div>
            <div className="panel"><EnquiryForm kind="employer" /></div>
          </div>
        </div>
      </div>
    </>
  );
}
