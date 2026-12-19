import React from "react";
import { ArrowRight, CheckCircle2, MessageCircle } from "lucide-react";
import { WHATSAPP } from "../supabase";

const wa = (plan) =>
  `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(
    `Hello TalenTO Resourcing, I am an employer interested in the ${plan} plan. Please share the next steps.`
  )}`;

export const EMPLOYER_PLANS = [
  {
    name: "Job Posting",
    price: "₹999",
    blurb: "Post one job for 30 days and receive applications directly in your employer account.",
    features: ["1 job post, live for 30 days", "Applications in your dashboard", "You screen and interview"],
  },
  {
    name: "Featured Job + Shortlist",
    price: "₹2,999",
    blurb: "Your job featured for 30 days, plus screened candidate profiles matched to your requirement.",
    features: ["Featured job post, 30 days", "10–15 screened profiles", "WhatsApp job sharing"],
  },
  {
    name: "Success Placement",
    price: "1 month's salary",
    blurb: "End-to-end hiring support. You pay only after the candidate joins — 8.33% of annual CTC, minimum ₹15,000.",
    features: ["Sourcing, screening & interview coordination", "Pay only on joining", "60-day replacement guarantee"],
  },
  {
    name: "Bulk Hiring",
    price: "₹12,000 / hire",
    blurb: "Flat per-hire pricing for 5 or more fresher and entry-level hires — retail, BPO, sales and back-office.",
    features: ["5+ hires", "Structured volume screening", "Single point of contact"],
  },
];

/** Employer pricing cards with WhatsApp enquiry. Used on /employers and /services. */
export default function EmployerPlans() {
  return (
    <div className="hm-grid-3 employer-plans">
      {EMPLOYER_PLANS.map((p) => (
        <article className="hm-card hm-price" key={p.name}>
          <span className="hm-price-label">FOR EMPLOYERS</span>
          <h3>{p.name}</h3>
          <p>{p.blurb}</p>
          <ul className="hm-features">
            {p.features.map((f) => (
              <li key={f}><CheckCircle2 size={16} /><span>{f}</span></li>
            ))}
          </ul>
          <strong className="hm-amount">{p.price}</strong>
          <a className="btn navy hm-full-btn" href={wa(p.name)} target="_blank" rel="noreferrer">
            <MessageCircle size={16} /> Enquire on WhatsApp <ArrowRight size={16} />
          </a>
        </article>
      ))}
      <p className="muted employer-plans-note">
        Candidates are never charged for applying to jobs. GST extra, if applicable.
      </p>
    </div>
  );
}
