import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Building2, HeartHandshake, Mail, MapPin, MessageCircle, Target } from "lucide-react";
import { supabase, isSupabaseConfigured, CONTACT_EMAIL } from "../supabase";
import { setMeta } from "../lib/util";
import { EnquiryForm } from "../components/Forms";
import { waLink } from "../components/Layout";
import { Loading, PageHero } from "../components/ui";

export function About() {
  useEffect(() => setMeta({ title: "About Us | TalenTO Resourcing" }), []);
  return (
    <>
      <PageHero eyebrow="ABOUT US" title={<>Connecting <em>talent</em> with opportunity</>}>
        TalenTO Resourcing is a recruitment and staffing consultancy bringing the right people and the right opportunities together.
      </PageHero>
      <div className="page"><div className="container">
        <div className="hm-grid-3">
          {[[Target, "Our mission", "Make hiring more thoughtful, transparent and effective for candidates and employers."],
            [HeartHandshake, "Our approach", "A candidate-first approach with honest communication at every step."],
            [Building2, "Our reach", "Pan India recruitment and staffing across IT, BPO, finance, healthcare, manufacturing and more."]
          ].map(([I, t, d]) => (<article className="hm-card" key={t}><div className="hm-card-top"><div className="hm-icon-box"><I /></div></div><h3>{t}</h3><p>{d}</p></article>))}
        </div>
        <div className="panel prose narrow" style={{ margin: "36px auto 0" }}>
          <h2 style={{ marginTop: 0 }}>What we do</h2>
          <ul>
            <li>Permanent recruitment and executive search</li>
            <li>Contract, temporary and bulk staffing</li>
            <li>Talent acquisition and HR consulting</li>
            <li>Career support: resume building, ATS optimisation and interview guidance</li>
          </ul>
          <p><Link className="link-btn" to="/jobs">Browse jobs</Link> or <Link className="link-btn" to="/employers">hire talent</Link>.</p>
          <h2>Meet the founder</h2>
          <p><b>Anshul Vishwakarma</b> founded TalenTO Resourcing in Bhopal, Madhya Pradesh. With an MCA and a background in web development and data tools, he built this platform to make hiring simpler and more transparent for freshers, job seekers and growing businesses across India.</p>
        </div>
      </div></div>
    </>
  );
}

export function Contact() {
  useEffect(() => setMeta({ title: "Contact Us | TalenTO Resourcing" }), []);
  return (
    <>
      <PageHero eyebrow="CONTACT US" title={<>Let&rsquo;s talk about <em>what&rsquo;s next</em></>}>
        Tell us what you are looking for. Our team will get back to you.
      </PageHero>
      <div className="page"><div className="container cards-2" style={{ alignItems: "start" }}>
        <div className="panel">
          <h3>Reach us directly</h3>
          <div className="hm-contact-details" style={{ marginTop: 18 }}>
            <div className="hm-contact-line"><span className="hm-contact-icon"><MessageCircle size={20} /></span><div><small>WHATSAPP</small><a href={waLink} target="_blank" rel="noreferrer">+91 8827963874</a></div></div>
            <div className="hm-contact-line"><span className="hm-contact-icon"><MapPin size={20} /></span><div><small>BASED IN</small><b>Bhopal, Madhya Pradesh · Pan India</b></div></div>
            {CONTACT_EMAIL && <div className="hm-contact-line"><span className="hm-contact-icon"><Mail size={20} /></span><div><small>EMAIL</small><a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a></div></div>}
          </div>
        </div>
        <div className="panel"><EnquiryForm /></div>
      </div></div>
    </>
  );
}

export function Faq() {
  const [faqs, setFaqs] = useState(null);
  useEffect(() => {
    setMeta({ title: "FAQ | TalenTO Resourcing" });
    if (!isSupabaseConfigured) { setFaqs([]); return; }
    supabase.from("faqs").select("id,question,answer").eq("is_published", true).order("sort_order").then(({ data }) => setFaqs(data || []));
  }, []);
  return (
    <>
      <PageHero eyebrow="FAQ" title={<>Frequently asked <em>questions</em></>}>Quick answers about jobs, hiring and our services.</PageHero>
      <div className="page"><div className="container narrow">
        {faqs === null ? <Loading /> : faqs.length === 0 ? <p className="muted">No questions published yet.</p> : (
          <div className="hm-faq-list">
            {faqs.map((f) => (
              <details className="hm-faq" key={f.id}>
                <summary><span>{f.question}</span><span className="hm-faq-plus" aria-hidden="true">+</span></summary>
                <p className="pre">{f.answer}</p>
              </details>
            ))}
          </div>
        )}
      </div></div>
    </>
  );
}

const LEGAL = {
  privacy: ["Privacy Policy", [
    ["Information we collect", "Account details (name, email, phone), your resume and profile information, job applications, and messages you send us through forms."],
    ["How we use it", "To run the job portal, let employers review your applications, provide paid career services, respond to enquiries and keep the website secure."],
    ["Who can see your resume", "Your resume is stored privately. It is visible to you, our administrators, and only those employers whose job you applied to."],
    ["Your choices", "You can update or delete your profile and resume at any time from your dashboard, or contact us to delete your account and data."],
    ["Security", "We use industry-standard access controls and encrypted connections. No online service can be guaranteed 100% secure."]
  ]],
  terms: ["Terms & Conditions", [
    ["Using the platform", "You agree to provide accurate information and to use TalenTO Resourcing only for lawful recruitment and job-search purposes."],
    ["Job postings", "Employers must post genuine openings. We may review, edit, reject or remove any posting. We do not charge candidates for applying to jobs."],
    ["No guarantee", "We connect candidates and employers but do not guarantee interviews, offers or hires."],
    ["Paid services", "Career-support services are optional and paid. Prices are shown before ordering. See the Refund & Cancellation policy."],
    ["Account suspension", "We may suspend accounts that violate these terms or misuse the platform."]
  ]],
  refund: ["Refund & Cancellation", [
    ["Applying to jobs", "Applying to jobs is free. No refund is applicable."],
    ["Career services", "If you cancel before work on your service has started, you are eligible for a full refund. Once work has started, refunds are considered case by case."],
    ["How to request", "Contact us on WhatsApp or by email with your order details. Approved refunds are returned to the original payment method within 7 working days."]
  ]]
};

export function Legal({ slug }) {
  const [title, sections] = LEGAL[slug];
  useEffect(() => setMeta({ title: `${title} | TalenTO Resourcing` }), [title]);
  return (
    <>
      <PageHero title={title}>Last updated: {new Date().toLocaleDateString("en-IN", { month: "long", year: "numeric" })}</PageHero>
      <div className="page"><div className="container narrow prose">
        {sections.map(([h, t]) => (<section key={h}><h2>{h}</h2><p>{t}</p></section>))}
        <p>Questions? <Link className="link-btn" to="/contact">Contact us</Link>.</p>
      </div></div>
    </>
  );
}

export function NotFound() {
  return (
    <main className="page"><div className="container empty-state">
      <h2>Page not found</h2><p>The page you are looking for does not exist.</p>
      <Link className="btn navy" to="/">Return home</Link>
    </div></main>
  );
}
