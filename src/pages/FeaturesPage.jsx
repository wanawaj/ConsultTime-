import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import FeatureCatalog from "./FeaturesPageBeforeV14.jsx";
import "../styles/consulttime-public-v14.css";
import "../styles/consulttime-features-v18.css";
import "../styles/consulttime-features-v19.css";
import "../styles/consulttime-features-v20.css";
import "../styles/consulttime-features-v21.css";

const HERO_STEPS = [
  { id: "01", label: "Find your faculty", detail: "Discover people and available time", icon: "clock" },
  { id: "02", label: "Send a consultation", detail: "Share your topic and request a slot", icon: "send" },
  { id: "03", label: "Stay in the loop", detail: "Track responses and next steps", icon: "spark" },
];


export function FeatureGlyph({ icon }) {
  const common = {
    viewBox: "0 0 48 48", width: 32, height: 32, fill: "none", stroke: "currentColor",
    strokeWidth: 1.65, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true,
    focusable: "false",
  };
  if (icon === "clock") return (
    <svg {...common}>
      <circle className="ctf18-clock-face" cx="24" cy="24" r="17" />
      <path className="ctf18-clock-hand" d="M24 11V24L33 30" />
      <circle cx="24" cy="24" r="2" fill="currentColor" stroke="none" />
      <path className="ctf18-clock-sparks" d="M40 8L44 4 M4 40l4-4" />
    </svg>
  );
  if (icon === "send") return (
    <svg {...common}>
      <path className="ctf18-send-plane" d="M7 21L42 7L27 42L21 28L7 21ZM21 28L42 7" />
      <path className="ctf18-send-trail" d="M9 34H17 M5 40H14" />
    </svg>
  );
  return (
    <svg {...common}>
      <path className="ctf18-spark-main" d="M24 4L29 19L44 24L29 29L24 44L19 29L4 24L19 19Z" />
      <path className="ctf18-spark-side" d="M39 4V13 M34.5 8.5H43.5" />
    </svg>
  );
}

/** Motion-only counter: replays 00 -> 01 -> ... whenever the section re-enters view. */
export function FeatureSectionIndex({ number }) {
  const ref = useRef(null);
  const [current, setCurrent] = useState(0);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches || !("IntersectionObserver" in window)) {
      setCurrent(number);
      return;
    }
    let inside = false;
    let timers = [];
    const play = () => {
      timers.forEach(clearTimeout);
      timers = [];
      setCurrent(0);
      for (let n = 1; n <= number; n++) {
        timers.push(window.setTimeout(() => setCurrent(n), 240 + n * 250));
      }
    };
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !inside) play();
      inside = entry.isIntersecting;
    }, { threshold: 0.3 });
    observer.observe(element);
    return () => { observer.disconnect(); timers.forEach(clearTimeout); };
  }, [number]);
  return (
    <span ref={ref} className="ctf18-section-count" aria-label={`Section ${number} of 3`}>
      <span className="ctf18-count-window" aria-hidden="true">
        <span className="ctf18-count-leading">0</span>
        <span className="ctf18-count-digit" key={current}>{current}</span>
      </span>
      <span className="ctf18-count-slash" aria-hidden="true">/</span>
      <span aria-hidden="true">03</span>
    </span>
  );
}

function useReplayWhenVisible(ref) {
  const [cycle, setCycle] = useState(0);
  useEffect(() => {
    const element = ref.current;
    if (!element || !("IntersectionObserver" in window)) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) return;
    let showing = false;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !showing) setCycle((value) => value + 1);
      showing = entry.isIntersecting;
    }, { threshold: 0.3 });
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return [cycle, () => setCycle((value) => value + 1)];
}

export default function FeaturesPage() {
  const { user } = useAuth();
  const destination = user ? "/portal" : "/login";
  const panelRef = useRef(null);
  const [heroCycle, replayHero] = useReplayWhenVisible(panelRef);

  // Older project snapshots do not set the public-route class in App.jsx.
  // Scope the cinematic theme to /features without rewriting App or dashboard routes.
  useEffect(() => {
    const shell = document.querySelector(".site-shell");
    shell?.classList.add("ctg-features-route");
    return () => shell?.classList.remove("ctg-features-route");
  }, []);


  return (
    <div className="ctg-v14-features-page ctf18-features ctf19-features ctf20-features" id="ctf18-top">
      <section className="ctg-v14-feature-hero ctf18-hero" aria-labelledby="ctg-v14-features-heading">
        <span className="ctg-v14-feature-watermark" aria-hidden="true">CONNECT</span>
        <div className="ctg-v14-feature-layout">
          <div className="ctg-v14-feature-copy ctf18-hero-copy">
            <h1 id="ctg-v14-features-heading">
              <span>Everything</span>
              <span className="ctg-v14-feature-shine">connected.</span>
              <span>In one place.</span>
            </h1>
            <p>Explore the tools that make campus consultations easier to schedule, manage, and follow—one clear step at a time.</p>
            <div className="ctg-v14-feature-actions">
              <a className="ctg-v14-feature-btn" href="#feature-catalog"><span>Explore features</span><i aria-hidden="true">↗</i></a>
              <Link className="ctg-v14-feature-btn" to={destination}>
                <span>{user ? "Open your workspace" : "Sign in to ConsultTime"}</span><i aria-hidden="true">→</i>
              </Link>
            </div>
          </div>
          <div ref={panelRef} className="ctg-v14-feature-panel ctf18-hero-panel" onMouseEnter={replayHero}>
            <div className="ctg-v14-feature-panel-top"><span><b className="ctg-v14-feature-dot" /> CONSULTATION FLOW</span><span>01 — 03</span></div>
            <h2>Less arranging.<br /><strong>More connecting.</strong></h2>
            <div className="ctg-v14-feature-steps ctf18-hero-steps" key={heroCycle}>
              {HERO_STEPS.map((step, index) => (
                <div className="ctg-v14-feature-step ctf18-hero-step" key={step.id} style={{ "--ctg-v14-order": index }}>
                  <span className="ctg-v14-feature-step-icon"><FeatureGlyph icon={step.icon} /></span>
                  <div><strong>{step.label}</strong><small>{step.detail}</small></div>
                  <span className="ctg-v14-feature-step-num ctf18-hero-step-count">{step.id}</span>
                </div>
              ))}
            </div>
            <div className="ctg-v14-feature-panel-bottom"><b className="ctg-v14-feature-dot" /> STUDENT · FACULTY · ADMIN</div>
          </div>
        </div>
        <a className="ctg-v14-feature-scroll" href="#feature-catalog">SCROLL TO EXPLORE <span aria-hidden="true">↓</span></a>
      </section>

      <section className="ctf18-catalog-shell" id="ctg-v14-features-content" aria-label="ConsultTime feature catalog">
        <FeatureCatalog embedded SectionCounter={FeatureSectionIndex} />
      </section>
    </div>
  );
}
