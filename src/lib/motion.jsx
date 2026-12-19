import React, { useEffect, useRef, useState } from "react";

export const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/* Elements that animate in when they scroll into view (added automatically, no markup needed) */
const REVEAL = [
  ".hm-heading", ".hm-about-copy", ".hm-about-art", ".hm-contact-copy", ".hm-contact-form",
  ".hm-cta-inner", ".hm-search-panel", ".hm-stats-grid", ".page-hero .container",
  ".panel", ".dash-heading", ".detail-head", ".auth-card", ".hm-process-footer", ".hm-center", ".reveal"
].join(",");
/* Containers whose children rise in one after another */
const STAGGER = ".hm-grid-3,.hm-industry-grid,.hm-faq-list,.job-list,.stat-grid,.cards-2,.hm-stats-grid,.hm-contact-details,.hm-points,.chip-row";

/** Call once. Adds scroll-reveal, card spotlight, header shadow and scroll progress. */
export function initMotion() {
  if (typeof window === "undefined" || prefersReducedMotion()) return () => {};
  const root = document.documentElement;
  root.classList.add("anim");

  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); }
    });
  }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });

  const seen = new WeakSet();
  const scan = (node) => {
    if (!(node instanceof Element)) return;
    const list = [node, ...node.querySelectorAll(`${REVEAL},${STAGGER}`)];
    list.forEach((el) => {
      if (seen.has(el)) return;
      if (el.matches(STAGGER)) { seen.add(el); el.classList.add("stagger"); io.observe(el); }
      else if (el.matches(REVEAL)) { seen.add(el); el.classList.add("reveal"); io.observe(el); }
    });
  };
  scan(document.body);
  const mo = new MutationObserver((muts) => muts.forEach((m) => m.addedNodes.forEach(scan)));
  mo.observe(document.body, { childList: true, subtree: true });
  // safety net: never leave content hidden
  const safety = setTimeout(() => document.querySelectorAll(".reveal,.stagger").forEach((el) => el.classList.add("is-in")), 2500);

  // spotlight that follows the cursor on cards
  const onMove = (e) => {
    const c = e.target.closest?.(".hm-card,.job-card,.stat,.hm-industry,.panel");
    if (!c) return;
    const r = c.getBoundingClientRect();
    c.style.setProperty("--mx", `${e.clientX - r.left}px`);
    c.style.setProperty("--my", `${e.clientY - r.top}px`);
  };
  document.addEventListener("mousemove", onMove, { passive: true });

  // scroll progress + header state + back-to-top
  let raf = 0;
  const onScroll = () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      const h = root.scrollHeight - root.clientHeight;
      root.style.setProperty("--scroll", h > 0 ? String(window.scrollY / h) : "0");
      root.classList.toggle("scrolled", window.scrollY > 24);
      root.classList.toggle("show-top", window.scrollY > 700);
    });
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  return () => { io.disconnect(); mo.disconnect(); clearTimeout(safety); document.removeEventListener("mousemove", onMove); window.removeEventListener("scroll", onScroll); };
}

/** Counts up to `to` when scrolled into view. */
export function CountUp({ to, prefix = "", suffix = "", duration = 1400 }) {
  const ref = useRef(null);
  const [val, setVal] = useState(prefersReducedMotion() ? to : 0);
  useEffect(() => {
    if (prefersReducedMotion() || typeof to !== "number") { setVal(to); return; }
    const el = ref.current;
    let raf = 0;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const t0 = performance.now();
      const tick = (t) => {
        const p = Math.min(1, (t - t0) / duration);
        setVal(Math.round(to * (1 - Math.pow(1 - p, 3))));
        if (p < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }, { threshold: 0.4 });
    io.observe(el);
    // Safety net: never leave a stat stuck at 0 if the observer misses it.
    const fallback = setTimeout(() => setVal(to), 2600);
    return () => { io.disconnect(); cancelAnimationFrame(raf); clearTimeout(fallback); };
  }, [to, duration]);
  return <span ref={ref}>{prefix}{typeof val === "number" ? val.toLocaleString("en-IN") : val}{suffix}</span>;
}

/** Cycles through words with a slide/fade; the widest word reserves the space (no layout jump). */
export function RotatingWords({ words, interval = 2600 }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (prefersReducedMotion()) return;
    const t = setInterval(() => setI((n) => (n + 1) % words.length), interval);
    return () => clearInterval(t);
  }, [words.length, interval]);
  return (
    <span className="rot" aria-label={words[0]}>
      {words.map((w, k) => (
        <span key={w} aria-hidden={k !== i} className={"rot-word" + (k === i ? " on" : k === (i - 1 + words.length) % words.length ? " out" : "")}>{w}</span>
      ))}
    </span>
  );
}

/** 3D tilt that follows the pointer. Wrap any block. */
export function Tilt({ children, className = "", max = 9 }) {
  const ref = useRef(null);
  const move = (e) => {
    if (prefersReducedMotion()) return;
    const r = ref.current.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    ref.current.style.setProperty("--ry", `${x * max}deg`);
    ref.current.style.setProperty("--rx", `${-y * max}deg`);
  };
  const leave = () => { ref.current.style.setProperty("--ry", "0deg"); ref.current.style.setProperty("--rx", "0deg"); };
  return <div ref={ref} className={"tilt " + className} onMouseMove={move} onMouseLeave={leave}>{children}</div>;
}

export function BackToTop() {
  return (
    <button className="to-top" aria-label="Back to top" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="m5 15 7-7 7 7" /></svg>
    </button>
  );
}

export function ScrollProgress() { return <div className="scroll-progress" aria-hidden="true" />; }

export function Skeletons({ n = 3 }) {
  return (
    <div className="job-list" aria-busy="true" aria-label="Loading">
      {Array.from({ length: n }).map((_, i) => (
        <div className="job-card skel-card" key={i}>
          <div className="skel-row"><div className="skel skel-av" /><div style={{ flex: 1 }}><div className="skel skel-line w60" /><div className="skel skel-line w30" /></div></div>
          <div className="skel skel-line" /><div className="skel skel-line w80" />
          <div className="skel-row"><div className="skel skel-pill" /><div className="skel skel-pill" /><div className="skel skel-pill" /></div>
        </div>
      ))}
    </div>
  );
}
