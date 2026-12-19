
import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  BriefcaseBusiness,
  CheckCircle2,
  Clock3,
  Globe2,
  MapPin,
  MessageCircle,
  Mail,
  Search,
  ShieldCheck,
  Target,
  TrendingUp,
  Users,
  Sparkles,
  Building2,
  Zap,
  ChevronRight,
  Cpu,
  Landmark,
  Headset,
  HeartPulse,
  Factory,
  Truck,
  Megaphone,
  ConciergeBell,
  ShoppingBag,
  GraduationCap,
  Wrench,
  Settings
} from "lucide-react";

import { supabase, isSupabaseConfigured, CONTACT_EMAIL } from "../supabase";

import { cleanCategory, setMeta, JOB_COLUMNS } from "../lib/util";
import { useSaved } from "../lib/useSaved";
import JobCard from "../components/JobCard";
import { ContactForm } from "../components/Forms";
import { CountUp, RotatingWords, Skeletons, Tilt } from "../lib/motion.jsx";
import { waLink } from "../components/Layout";
import { SuggestInput, TestimonialSlider } from "../components/Extras";
import { InternBand } from "../components/Internship";

const INDUSTRIES = [
  { name: "Information Technology", q: "Technology", icon: Cpu },
  { name: "Banking & Finance", q: "Banking", icon: Landmark },
  { name: "BPO & Customer Support", q: "BPO", icon: Headset },
  { name: "Healthcare", q: "Healthcare", icon: HeartPulse },
  { name: "Manufacturing", q: "Manufacturing", icon: Factory },
  { name: "Logistics & Supply Chain", q: "Logistics", icon: Truck },
  { name: "Sales & Marketing", q: "Sales", icon: Megaphone },
  { name: "Hospitality", q: "Hospitality", icon: ConciergeBell },
  { name: "Retail & E-commerce", q: "Retail", icon: ShoppingBag },
  { name: "Education", q: "Education", icon: GraduationCap },
  { name: "Engineering", q: "Engineering", icon: Wrench },
  { name: "Operations", q: "Operations", icon: Settings }
];

const SERVICES = [
  {
    title: "Permanent Recruitment",
    description: "Find professionals who can grow with your organisation.",
    icon: <Users />
  },
  {
    title: "Contract & Temporary Staffing",
    description: "Scale teams with flexible workforce solutions.",
    icon: <Clock3 />
  },
  {
    title: "Bulk & Volume Hiring",
    description: "Structured hiring support for high-volume requirements.",
    icon: <Target />
  },
  {
    title: "Executive Search",
    description: "Identify experienced leaders and specialist talent.",
    icon: <BriefcaseBusiness />
  },
  {
    title: "Talent Acquisition",
    description: "Build a consistent pipeline of qualified candidates.",
    icon: <TrendingUp />
  },
  {
    title: "HR Consulting",
    description: "Practical support for recruitment planning and processes.",
    icon: <ShieldCheck />
  }
];

const CAREER = [
  ["ATS Resume Writing", "Professional resume structure and presentation", "₹499"],
  ["Resume Review & Feedback", "Improve clarity, relevance and ATS readability", "₹199"],
  ["Interview Preparation", "Practical preparation for your next career step", "₹699"]
];

const STEPS = [
  {
    number: "01",
    title: "Create your profile",
    description: "Register and build your professional candidate profile.",
    icon: <Users />
  },
  {
    number: "02",
    title: "Discover opportunities",
    description: "Explore relevant openings and apply for suitable roles.",
    icon: <Search />
  },
  {
    number: "03",
    title: "Move forward",
    description: "Track your applications and prepare for interviews.",
    icon: <TrendingUp />
  }
];


export default function Home() {
  const nav = useNavigate();

  const [q, setQ] = useState("");
  const [loc, setLoc] = useState("");

  const [jobs, setJobs] = useState(null);
  const [cats, setCats] = useState([]);
  const [plans, setPlans] = useState([]);
  const [tests, setTests] = useState([]);
  const [feat, setFeat] = useState([]);
  const [faqs, setFaqs] = useState([]);
  const [liveCount, setLiveCount] = useState(null);
  const companies = [...new Set([...(feat || []), ...(jobs || [])].map((j) => j.company_name).filter(Boolean))].slice(0, 8);

  const saved = useSaved();

  useEffect(() => {
    setMeta({
      title: "TalenTO Resourcing | Connecting Talent. Empowering Businesses.",
      description:
        "Pan India recruitment and staffing across all industries. Find jobs and hire talent with TalenTO Resourcing."
    });

    if (!isSupabaseConfigured) {
      setJobs([]);
      return;
    }

    supabase
      .from("jobs")
      .select(JOB_COLUMNS)
      .eq("status", "published")
      .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`)
      .order("published_at", {
        ascending: false,
        nullsFirst: false
      })
      .order("created_at", { ascending: false })
      .limit(6)
      .then(({ data }) => setJobs(data || []));

    supabase
      .from("jobs")
      .select("category")
      .eq("status", "published")
      .limit(1000)
      .then(({ data }) =>
        setCats(
          [...new Set((data || []).map((r) => cleanCategory(r.category)).filter(Boolean))]
            .sort()
        )
      );

    supabase
      .from("jobs")
      .select("id", { count: "exact", head: true })
      .eq("status", "published")
      .then(({ count }) => setLiveCount(count ?? 0));

    supabase
      .from("services")
      .select("*")
      .eq("is_active", true)
      .eq("audience", "candidate")
      .order("sort_order")
      .limit(6)
      .then(({ data }) => setPlans(data || []));

    supabase
      .from("jobs")
      .select(JOB_COLUMNS)
      .eq("status", "published")
      .eq("is_featured", true)
      .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`)
      .order("published_at", { ascending: false, nullsFirst: false })
      .limit(4)
      .then(({ data }) => setFeat(data || []));

    supabase
      .from("faqs")
      .select("id,question,answer")
      .eq("is_published", true)
      .order("sort_order")
      .limit(5)
      .then(({ data }) => setFaqs(data || []));

    supabase
      .from("testimonials")
      .select("*")
      .eq("is_published", true)
      .order("sort_order")
      .limit(6)
      .then(({ data }) => setTests(data || []));
  }, []);

  const go = (e) => {
    e.preventDefault();

    const n = new URLSearchParams();

    if (q.trim()) n.set("q", q.trim());
    if (loc.trim()) n.set("loc", loc.trim());

    nav("/jobs" + (n.toString() ? "?" + n : ""));
  };

  return (
    <div className="home">
      {/* HERO */}
      <section className="hm-hero">
        <div className="hm-glow hm-glow-a" />
        <div className="hm-glow hm-glow-b" />
        <div className="hm-particles" aria-hidden="true">
          {Array.from({ length: 16 }).map((_, i) => <i key={i} />)}
        </div>

        <div className="container hm-hero-grid">
          <div className="hm-hero-copy">
            <div className="hm-pill">
              <Sparkles size={15} />
              PAN INDIA RECRUITMENT &amp; STAFFING
            </div>

            <h1>
              Discover your potential.
              <em>
                Shape your <RotatingWords words={["future.", "career.", "growth.", "goals."]} />
              </em>
            </h1>

            <p className="hm-hero-desc">
              Connecting ambitious professionals with meaningful opportunities
              and helping businesses build stronger, future-ready teams.
            </p>

            <div className="hm-hero-actions">
              <Link className="btn gold hm-btn-lg" to="/jobs">
                Explore Opportunities
                <ArrowRight size={17} />
              </Link>
              <Link className="btn outline-light hm-btn-lg" to="/employers">
                Hire Talent
                <ArrowUpRight size={17} />
              </Link>
            </div>

            <div className="hm-hero-proof">
              <span>
                <ShieldCheck size={17} />
                Candidate-first approach
              </span>
              <span>
                <Globe2 size={17} />
                Pan India reach
              </span>
            </div>

            <div className="hm-hero-tags">
              <span>RECRUITMENT</span>
              <i />
              <span>STAFFING</span>
              <i />
              <span>CAREER SUPPORT</span>
            </div>
          </div>

          <div className="hm-hero-visual" aria-hidden="true">
            <div className="hm-orbit hm-orbit-a" />
            <div className="hm-orbit hm-orbit-b" />
            <div className="hm-visual-glow" />

            <Tilt className="hm-tilt">
            <div className="hm-visual-card">
              <div className="hm-visual-top">
                <span className="hm-live-dot" />
                <span>YOUR CAREER JOURNEY</span>
              </div>

              <img className="hm-visual-photo" src="/img/hero-team.svg" alt="" width="480" height="300" loading="eager" />

              <h3>Talent meets opportunity.</h3>
              <p>Bringing people and possibilities together.</p>

            </div>
            </Tilt>

            <div className="hm-float hm-float-top">
              <CheckCircle2 size={18} />
              <span>Meaningful connections</span>
            </div>

            <div className="hm-float hm-float-bottom">
              <BriefcaseBusiness size={18} />
              <span>Careers that move forward</span>
            </div>
          </div>
        </div>
      </section>

      {/* JOB SEARCH */}
      <section className="hm-search-section">
        <div className="container">
          <div className="hm-search-panel">
            <div className="hm-search-heading">
              <span className="hm-eyebrow">FIND YOUR NEXT OPPORTUNITY</span>
              <h2>Where would you like to go next?</h2>
              <p>Search jobs by role, skill or preferred location.</p>
            </div>

            <form className="hm-search-form" onSubmit={go}>
              <label className="hm-input">
                <Search size={19} />
                <SuggestInput ariaLabel="Job title, skill or company" value={q} onChange={setQ} placeholder="Job title, skill or company" />
              </label>

              <label className="hm-input">
                <MapPin size={19} />
                <input
                  aria-label="Location"
                  value={loc}
                  onChange={(e) => setLoc(e.target.value)}
                  placeholder="Preferred location"
                />
              </label>

              <button type="submit" className="btn navy hm-search-btn">
                Search Jobs
                <ArrowRight size={17} />
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* STATS */}
      <section className="hm-stats" aria-label="At a glance">
        <div className="container hm-stats-grid">
          <div className="hm-stat"><b>{liveCount === null ? "–" : <CountUp to={liveCount} />}</b><span>Live job openings</span></div>
          <div className="hm-stat"><b><CountUp to={INDUSTRIES.length} suffix="+" /></b><span>Industries served</span></div>
          <div className="hm-stat"><b><CountUp to={SERVICES.length} /></b><span>Recruitment solutions</span></div>
          <div className="hm-stat"><b>₹<CountUp to={0} /></b><span>Cost to apply for jobs</span></div>
        </div>
      </section>

      {/* TRUST + HIRING NOW */}
      <section className="trust-strip" aria-label="Why TalenTO">
        <div className="container">
          <ul className="trust-badges">
            <li><ShieldCheck size={18} /> Verified employers</li>
            <li><CheckCircle2 size={18} /> Free for candidates</li>
            <li><Globe2 size={18} /> Pan India reach</li>
            <li><Target size={18} /> Secure resume storage</li>
          </ul>
          {companies.length > 0 && (
            <div className="hiring-now">
              <span>Hiring now</span>
              <div className="hiring-list">{companies.map((c) => <b key={c}>{c}</b>)}</div>
            </div>
          )}
        </div>
      </section>

      <InternBand />

      {/* FEATURED JOBS */}
      {feat.length > 0 && (
        <section className="hm-section" id="featured-jobs">
          <div className="container">
            <div className="hm-heading">
              <span className="hm-eyebrow">
                <Sparkles size={14} />
                FEATURED OPPORTUNITIES
              </span>
              <h2>
                Opportunities worth <em>exploring.</em>
              </h2>
              <p>Explore selected openings from our recruitment network.</p>
            </div>

            <div className="job-list hm-job-list">
              {feat.map((j) => (
                <JobCard
                  key={j.id}
                  job={j}
                  saved={saved.ids.has(j.id)}
                  onToggleSave={saved.toggle}
                />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* LATEST JOBS */}
      <section
        className={"hm-section" + (feat.length > 0 ? " hm-soft" : "")}
        id="latest-jobs"
      >
        <div className="container">
          <div className="hm-heading">
            <span className="hm-eyebrow">
              <Zap size={14} />
              LATEST OPENINGS
            </span>
            <h2>
              Find your next <em>opportunity.</em>
            </h2>
            <p>
              Discover newly published roles and take the next step in your
              professional journey.
            </p>
          </div>

          {jobs === null ? (
            <Skeletons n={2} />
          ) : jobs.length === 0 ? (
            <div className="empty-state hm-empty">
              <BriefcaseBusiness size={34} />
              <h3>No current openings</h3>
              <p>New roles are published regularly. Please check back soon.</p>
            </div>
          ) : (
            <div className="job-list hm-job-list">
              {jobs.map((j) => (
                <JobCard
                  key={j.id}
                  job={j}
                  saved={saved.ids.has(j.id)}
                  onToggleSave={saved.toggle}
                />
              ))}
            </div>
          )}

          <div className="hm-center">
            <Link className="text-link" to="/jobs">
              Explore all opportunities
              <ArrowRight size={17} />
            </Link>
          </div>

          {cats.length > 0 && (
            <div className="chip-row hm-chips">
              {cats.map((c) => (
                <Link
                  key={c}
                  className="chip"
                  to={`/jobs?category=${encodeURIComponent(c)}`}
                >
                  {c}
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ABOUT */}
      <section className="hm-section" id="about">
        <div className="container hm-about-grid">
          <div className="hm-about-copy">
            <span className="hm-eyebrow">
              <Building2 size={14} />
              WHO WE ARE
            </span>

            <h2>
              Better opportunities. <em>Stronger possibilities.</em>
            </h2>

            <p className="hm-lead">
              TalenTO Resourcing is a recruitment and staffing consultancy
              focused on bringing the right people and the right opportunities
              together.
            </p>

            <p>
              From individual career moves to business-wide hiring needs, we
              aim to make recruitment more thoughtful, transparent and
              effective.
            </p>

            <ul className="hm-points">
              <li>
                <CheckCircle2 size={18} />
                Recruitment and staffing solutions
              </li>
              <li>
                <CheckCircle2 size={18} />
                Opportunities across multiple industries
              </li>
              <li>
                <CheckCircle2 size={18} />
                Candidate and employer focused approach
              </li>
            </ul>

            <Link className="text-link" to="/jobs">
              Explore opportunities
              <ArrowRight size={17} />
            </Link>
          </div>

          <div className="hm-about-art" aria-hidden="true">
            <div className="hm-about-orb" />

            <div className="hm-about-circle">
              <Users size={56} />
              <b>
                Talent
                <br />
                first.
              </b>
            </div>

            <div className="hm-about-note">
              <span className="hm-note-icon">
                <Sparkles size={19} />
              </span>
              <div>
                <b>Our purpose</b>
                <span>Better connections. Stronger teams. Brighter careers.</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SERVICES */}
      <section className="hm-section hm-soft" id="services">
        <div className="container">
          <div className="hm-heading">
            <span className="hm-eyebrow">
              <BriefcaseBusiness size={14} />
              WHAT WE DO
            </span>
            <h2>
              Recruitment solutions built around <em>your goals.</em>
            </h2>
            <p>
              Flexible talent solutions for organisations at every stage of
              growth.
            </p>
          </div>

          <div className="hm-grid-3">
            {SERVICES.map((service, index) => (
              <article className="hm-card hm-service" key={service.title}>
                <div className="hm-card-top">
                  <div className="hm-icon-box">{service.icon}</div>
                  <span className="hm-num">0{index + 1}</span>
                </div>

                <h3>{service.title}</h3>
                <p>{service.description}</p>

                <div className="hm-card-bottom">
                  <span>Professional solutions</span>
                  <ArrowUpRight size={17} />
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="hm-section" id="how-it-works">
        <div className="container">
          <div className="hm-heading">
            <span className="hm-eyebrow">
              <Target size={14} />
              HOW IT WORKS
            </span>
            <h2>
              Your journey. <em>Three simple steps.</em>
            </h2>
            <p>
              Start with a profile, discover opportunities and move towards
              your career goals.
            </p>
          </div>

          <div className="hm-grid-3">
            {STEPS.map((step) => (
              <article className="hm-card hm-step" key={step.number}>
                <div className="hm-card-top">
                  <span className="hm-step-num">{step.number}</span>
                  <div className="hm-icon-box">{step.icon}</div>
                </div>

                <h3>{step.title}</h3>
                <p>{step.description}</p>
              </article>
            ))}
          </div>

          <div className="hm-process-footer">
            <p>Ready to get started?</p>
            <Link className="text-link" to="/login" state={{ mode: "signup" }}>
              Create your account
              <ArrowRight size={17} />
            </Link>
          </div>

        </div>
      </section>

      {/* INDUSTRIES */}
      <section className="hm-section hm-soft" id="industries">
        <div className="container">
          <div className="hm-heading">
            <span className="hm-eyebrow">
              <Globe2 size={14} />
              INDUSTRIES WE SERVE
            </span>
            <h2>
              Talent across <em>every sector.</em>
            </h2>
            <p>
              Recruitment support across a broad range of industries and job
              families.
            </p>
          </div>

          <div className="hm-marquee" aria-hidden="true">
            <div className="hm-marquee-track">
              {[...INDUSTRIES, ...INDUSTRIES].map(({ name, icon: Icon }, i) => (
                <span key={i}><Icon size={16} />{name}</span>
              ))}
            </div>
          </div>

          <div className="hm-industry-grid">
            {INDUSTRIES.map(({ name, q: kw, icon: Icon }) => (
              <Link
                className="hm-industry"
                key={name}
                to={`/jobs?q=${encodeURIComponent(kw)}`}
              >
                <span className="hm-industry-icon">
                  <Icon size={19} />
                </span>
                <span className="hm-industry-name">{name}</span>
                <ArrowUpRight size={16} />
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* PRICING / CAREER SUPPORT */}
      <section className="hm-section" id="pricing">
        <div className="container">
          <div className="hm-heading">
            <span className="hm-eyebrow">
              <Sparkles size={14} />
              CAREER SUPPORT
            </span>
            <h2>
              Invest in your <em>next opportunity.</em>
            </h2>
            <p>
              Optional career-support services. Job applications remain
              separate from these paid services.
            </p>
          </div>

          <div className="hm-grid-3">
            {plans.length > 0
              ? plans.map((p) => (
                  <article className="hm-card hm-price" key={p.id}>
                    <span className="hm-price-label">
                      {(p.audience || "").toUpperCase()}
                    </span>

                    <h3>{p.name}</h3>
                    <p>{p.description}</p>

                    <ul className="hm-features">
                      {(p.features || []).map((f, i) => (
                        <li key={i}>
                          <CheckCircle2 size={16} />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>

                    <strong className={p.price_inr ? "hm-amount" : "hm-amount hm-amount-text"}>
                      {p.price_inr
                        ? `₹${Number(p.price_inr).toLocaleString("en-IN")}`
                        : "Contact for pricing"}
                    </strong>

                    <Link
                      className="btn navy hm-full-btn"
                      to={`/services?order=${p.id}`}
                    >
                      Get Started
                      <ArrowRight size={16} />
                    </Link>
                  </article>
                ))
              : CAREER.map(([a, b, price]) => (
                  <article className="hm-card hm-price" key={a}>
                    <span className="hm-price-label">CAREER SERVICES</span>

                    <h3>{a}</h3>
                    <p>{b}</p>

                    <strong className="hm-amount">{price}</strong>

                    <Link className="btn navy hm-full-btn" to="/services">
                      Learn More
                      <ArrowRight size={16} />
                    </Link>
                  </article>
                ))}
          </div>
        </div>
      </section>

      {/* TESTIMONIALS */}
      {tests.length > 0 && (
        <section className="hm-section hm-soft">
          <div className="container">
            <div className="hm-heading">
              <span className="hm-eyebrow">
                <MessageCircle size={14} />
                TESTIMONIALS
              </span>
              <h2>
                What people <em>say.</em>
              </h2>
            </div>

            <TestimonialSlider items={tests} />
          </div>
        </section>
      )}

      {/* FAQ */}
      {faqs.length > 0 && (
        <section
          className={"hm-section" + (tests.length > 0 ? "" : " hm-soft")}
          id="faq"
        >
          <div className="container hm-faq-container">
            <div className="hm-heading">
              <span className="hm-eyebrow">
                <MessageCircle size={14} />
                FREQUENTLY ASKED QUESTIONS
              </span>
              <h2>
                Common <em>questions.</em>
              </h2>
              <p>
                Find answers to some of the common questions about our
                services and opportunities.
              </p>
            </div>

            <div className="hm-faq-list">
              {faqs.map((f) => (
                <details className="hm-faq" key={f.id}>
                  <summary>
                    <span>{f.question}</span>
                    <span className="hm-faq-plus" aria-hidden="true">+</span>
                  </summary>
                  <p className="pre">{f.answer}</p>
                </details>
              ))}
            </div>

            <div className="hm-center">
              <Link className="text-link" to="/faq">
                Explore all FAQs
                <ArrowRight size={17} />
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* CTA */}
      <section className="hm-cta">
        <div className="hm-cta-glow" />

        <div className="container hm-cta-inner">
          <div className="hm-cta-copy">
            <span className="hm-eyebrow hm-eyebrow-light">
              <Sparkles size={14} />
              READY FOR THE NEXT STEP?
            </span>
            <h2>Let’s make the right connection.</h2>
            <p>
              Whether you are hiring or exploring opportunities, start a
              conversation with TalenTO Resourcing.
            </p>
          </div>

          <div className="hm-cta-buttons">
            <Link className="btn gold hm-btn-lg" to="/login" state={{ mode: "signup" }}>
              Create candidate profile
              <ArrowRight size={16} />
            </Link>

            <Link className="btn outline-light hm-btn-lg" to="/login" state={{ mode: "signup", role: "employer" }}>
              Register as employer
              <ArrowUpRight size={16} />
            </Link>
          </div>
        </div>
      </section>

      {/* CONTACT */}
      <section className="hm-section" id="contact">
        <div className="container hm-contact-grid">
          <div className="hm-contact-copy">
            <span className="hm-eyebrow">
              <MessageCircle size={14} />
              CONTACT US
            </span>

            <h2>
              Let’s talk about <em>what’s next.</em>
            </h2>

            <p className="hm-lead">
              Tell us what you are looking for. Our team will get back to you.
            </p>

            <div className="hm-contact-details">
              <div className="hm-contact-line">
                <span className="hm-contact-icon">
                  <MessageCircle size={20} />
                </span>
                <div>
                  <small>WHATSAPP</small>
                  <a href={waLink} target="_blank" rel="noreferrer">
                    +91 8827963874
                  </a>
                </div>
              </div>

              <div className="hm-contact-line">
                <span className="hm-contact-icon">
                  <MapPin size={20} />
                </span>
                <div>
                  <small>OUR COVERAGE</small>
                  <b>Pan India, India</b>
                </div>
              </div>

              {CONTACT_EMAIL && (
                <div className="hm-contact-line">
                  <span className="hm-contact-icon">
                    <Mail size={20} />
                  </span>
                  <div>
                    <small>EMAIL</small>
                    <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="hm-contact-form">
            <div className="hm-form-heading">
              <h3>Send us an enquiry</h3>
              <p>Share your requirements with our team.</p>
            </div>

            <ContactForm />
          </div>
        </div>
      </section>
    </div>
  );
}
