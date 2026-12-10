import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
// Keep the existing public-navbar layout rules from V14 intact.
import "../styles/consulttime-public-v14.css";
import "../styles/consulttime-about-v15.css";

const FLOW = [
  {
    id: "01",
    title: "Find the right person",
    description: "Discover faculty availability",
    icon: "connect",
  },
  {
    id: "02",
    title: "Request a consultation",
    description: "Choose a convenient schedule",
    icon: "calendar",
  },
  {
    id: "03",
    title: "Stay in the loop",
    description: "Know what happens next",
    icon: "check",
  },
];

const ROLES = [
  {
    id: "student",
    name: "Students",
    number: "01",
    icon: "student",
    label: "STUDENT WORKSPACE",
    title: "Find the right time to connect.",
    description:
      "Explore faculty availability, request consultations, and keep track of upcoming appointments in one organized space.",
    points: ["Discover faculty", "Request a meeting", "Stay on track"],
  },
  {
    id: "faculty",
    name: "Faculty",
    number: "02",
    icon: "clock",
    label: "FACULTY WORKSPACE",
    title: "More time for meaningful conversations.",
    description:
      "Review requests, organize consultation schedules, and help students stay informed every step of the way.",
    points: ["Review requests", "Manage schedules", "Keep students updated"],
  },
  {
    id: "admin",
    name: "Administrators",
    number: "03",
    icon: "chart",
    label: "ADMINISTRATOR WORKSPACE",
    title: "See the bigger picture, clearly.",
    description:
      "Understand consultation activity and appointment statuses through a focused role-specific workspace.",
    points: ["View activity", "Track statuses", "Stay informed"],
  },
];

const PRINCIPLES = [
  {
    number: "01",
    icon: "connect",
    title: "Meaningful connections",
    description:
      "Make it simpler for students and faculty to start the conversations that matter.",
  },
  {
    number: "02",
    icon: "clock",
    title: "Time well spent",
    description:
      "Reduce unnecessary back-and-forth with a more organized consultation process.",
  },
  {
    number: "03",
    icon: "check",
    title: "Clarity at each step",
    description:
      "Keep requests, scheduling, and appointment updates easy to understand.",
  },
];

function Icon({ name, size = 25, className = "" }) {
  const shared = {
    width: size,
    height: size,
    viewBox: "0 0 48 48",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.7,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    className,
    "aria-hidden": true,
  };
  switch (name) {
    case "connect":
      return (
        <svg {...shared}>
          <circle cx="10" cy="12" r="5" />
          <circle cx="38" cy="12" r="5" />
          <circle cx="24" cy="37" r="5" />
          <path d="M15 13h18M12.6 17l8.9 16M35.4 17l-8.9 16" />
        </svg>
      );
    case "clock":
      return (
        <svg {...shared}>
          <circle className="ctv15-clock-ring" cx="24" cy="24" r="18" />
          <path className="ctv15-clock-hand" d="M24 12v12l9 6" />
          <path d="M24 3v4m0 34v4M3 24h4m34 0h4" />
        </svg>
      );
    case "calendar":
      return (
        <svg {...shared}>
          <rect x="7" y="10" width="34" height="31" rx="6" />
          <path d="M15 6v9m18-9v9M7 20h34M15 27h9m-9 7h15" />
        </svg>
      );
    case "check":
      return (
        <svg {...shared}>
          <rect x="8" y="8" width="32" height="32" rx="9" />
          <path className="ctv15-draw-check" d="m16 24 6 6 12-14" />
        </svg>
      );
    case "student":
      return (
        <svg {...shared}>
          <rect x="9" y="8" width="30" height="32" rx="7" />
          <path d="M17 19h14m-14 7h9m1 6 3 3 5-7" />
        </svg>
      );
    case "chart":
      return (
        <svg {...shared}>
          <rect x="7" y="7" width="34" height="34" rx="8" />
          <path className="ctv15-chart-line" d="M14 30l8-8 6 3 7-10" />
          <path d="M16 34v2m8-5v5m8-7v7" />
        </svg>
      );
    case "spark":
      return (
        <svg {...shared}>
          <path d="M24 3 30 18l15 6-15 6-6 15-6-15-15-6 15-6 6-15Z" />
        </svg>
      );
    case "arrow":
      return (
        <svg {...shared}>
          <path d="M11 36 36 11M17 11h19v19" />
        </svg>
      );
    default:
      return null;
  }
}

function GlassButton({ to, children }) {
  const inner = (
    <>
      <span className="ctv15-button-label">{children}</span>
      <span className="ctv15-button-icon">
        <Icon name="arrow" size={15} />
      </span>
    </>
  );
  if (to.startsWith("#"))
    return (
      <a className="ctv15-glass-button" href={to}>
        {inner}
      </a>
    );
  return (
    <Link className="ctv15-glass-button" to={to}>
      {inner}
    </Link>
  );
}

function Counter({ current }) {
  return (
    <span className="ctv15-page-count" aria-label={`Section ${current} of 3`}>
      <span className="ctv15-page-count-current" key={current}>
        {current}
      </span>
      <span className="ctv15-page-count-slash">/</span>
      <span>03</span>
    </span>
  );
}

/** Runs the 00 → 01 → 02 → 03 domino effect again on role changes and scroll re-entry. */
function FlippingNumber({ target, run }) {
  const [value, setValue] = useState("00");
  useEffect(() => {
    const reduced = window.matchMedia?.(
      "(prefers-reduced-motion: reduce)",
    )?.matches;
    if (!run || reduced) {
      setValue(String(target).padStart(2, "0"));
      return;
    }
    setValue("00");
    const timers = [];
    const end = Number(target);
    for (let i = 1; i <= end; i += 1) {
      timers.push(
        window.setTimeout(
          () => setValue(String(i).padStart(2, "0")),
          320 + (end - 1) * 190 + i * 210,
        ),
      );
    }
    return () => timers.forEach(window.clearTimeout);
  }, [run, target]);
  return (
    <span className="ctv15-flip-number" aria-label={`Step ${target}`}>
      <span key={`${run}-${value}`}>{value}</span>
    </span>
  );
}

function FlowPreview() {
  const panel = useRef(null);
  const [cycle, setCycle] = useState(1);
  const inView = useRef(false);
  useEffect(() => {
    const node = panel.current;
    if (
      !node ||
      !("IntersectionObserver" in window) ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !inView.current) setCycle((n) => n + 1);
        inView.current = entry.isIntersecting;
      },
      { threshold: 0.32 },
    );
    observer.observe(node);
    // Replay automatically for visitors who leave the panel in view.
    const timer = window.setInterval(() => {
      if (inView.current) setCycle((n) => n + 1);
    }, 10500);
    return () => {
      observer.disconnect();
      window.clearInterval(timer);
    };
  }, []);
  return (
    <div
      className="ctv15-flow"
      ref={panel}
      onMouseEnter={() => setCycle((n) => n + 1)}
      aria-label="Animated three-step consultation process"
    >
      <div className="ctv15-flow-head">
        <span>
          <i className="ctv15-live-dot" /> CONSULTATION FLOW
        </span>
        <span>01 — 03</span>
      </div>
      <div className="ctv15-flow-title">
        A better way to
        <br />
        <strong>stay connected.</strong>
      </div>
      <div className="ctv15-flow-list" key={cycle}>
        <span className="ctv15-flow-track" aria-hidden="true" />
        {FLOW.map((step, i) => (
          <div
            className="ctv15-flow-step"
            key={step.id}
            style={{ "--ctv15-order": i }}
          >
            <span className="ctv15-flow-number">{step.id}</span>
            <span className="ctv15-flow-step-copy">
              <strong>{step.title}</strong>
              <small>{step.description}</small>
            </span>
            <span className="ctv15-flow-step-icon">
              <Icon name={step.icon} size={21} />
            </span>
          </div>
        ))}
      </div>
      <div className="ctv15-flow-foot">
        <i className="ctv15-live-dot" /> THREE ROLES. ONE SHARED WORKFLOW.
      </div>
    </div>
  );
}

export default function AboutPage() {
  const { user } = useAuth();
  const destination = user ? "/portal" : "/login";
  const [role, setRole] = useState("student");
  const [rolesReplay, setRolesReplay] = useState(1);
  const root = useRef(null);
  const rolesElement = useRef(null);
  const visibleRoles = useRef(false);
  const selected = ROLES.find((item) => item.id === role) || ROLES[0];

  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const nodes = [...element.querySelectorAll("[data-ctv15-reveal]")];
    if (
      !("IntersectionObserver" in window) ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    element.dataset.ctv15Motion = "ready";
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries)
          entry.target.classList.toggle("ctv15-visible", entry.isIntersecting);
      },
      { threshold: 0.12, rootMargin: "0px 0px -24px 0px" },
    );
    nodes.forEach((node) => observer.observe(node));
    return () => {
      observer.disconnect();
      delete element.dataset.ctv15Motion;
    };
  }, []);

  useEffect(() => {
    const element = rolesElement.current;
    if (!element || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !visibleRoles.current)
          setRolesReplay((n) => n + 1);
        visibleRoles.current = entry.isIntersecting;
      },
      { threshold: 0.22 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const onTabKeyDown = (event) => {
    if (!["ArrowRight", "ArrowLeft", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const current = ROLES.findIndex((item) => item.id === role);
    const next =
      event.key === "Home"
        ? 0
        : event.key === "End"
          ? ROLES.length - 1
          : (current + (event.key === "ArrowRight" ? 1 : -1) + ROLES.length) %
            ROLES.length;
    setRole(ROLES[next].id);
    setRolesReplay((n) => n + 1);
    requestAnimationFrame(() =>
      document.getElementById(`ctv15-tab-${ROLES[next].id}`)?.focus(),
    );
  };

  return (
    <div className="ctv15-about" ref={root}>
      <section className="ctv15-hero" aria-labelledby="ctv15-title">
        <span className="ctv15-watermark" aria-hidden="true">
          CONNECT
        </span>
        <div className="ctv15-hero-inner ctv15-width">
          <div className="ctv15-hero-copy" data-ctv15-reveal>
            <h1 id="ctv15-title">
              <span>A little less</span>
              <span className="ctv15-shine">arranging.</span>
              <span>More connecting.</span>
            </h1>
            <p>
              ConsultTime brings students, faculty, and administrators together
              in a clearer, more connected consultation experience.
            </p>
            <div className="ctv15-actions">
              <GlassButton to="#our-roles">Explore our workspaces</GlassButton>
              <GlassButton to={destination}>
                {user ? "Open your workspace" : "Sign in to ConsultTime"}
              </GlassButton>
            </div>
          </div>
          <div className="ctv15-hero-side" data-ctv15-reveal>
            <FlowPreview />
          </div>
        </div>
        <a href="#our-roles" className="ctv15-scroll">
          SCROLL TO EXPLORE <span aria-hidden="true">↓</span>
        </a>
      </section>

      <section
        className="ctv15-roles"
        id="our-roles"
        ref={rolesElement}
        aria-labelledby="ctv15-roles-title"
      >
        <div className="ctv15-width">
          <div className="ctv15-section-meta">
            <Counter current="01" />
          </div>
          <header className="ctv15-roles-intro" data-ctv15-reveal>
            <h2 id="ctv15-roles-title">
              Different roles.
              <br />
              <span className="ctv15-shine">One connected campus.</span>
            </h2>
            <p>
              Three workspaces, one shared goal: consultations that feel simpler
              for everyone.
            </p>
          </header>
          <div
            className="ctv15-role-tabs"
            role="tablist"
            aria-label="ConsultTime workspaces"
            onKeyDown={onTabKeyDown}
            data-ctv15-reveal
          >
            {ROLES.map((item, i) => (
              <button
                type="button"
                role="tab"
                id={`ctv15-tab-${item.id}`}
                aria-controls="ctv15-role-panel"
                aria-selected={role === item.id}
                tabIndex={role === item.id ? 0 : -1}
                className={`ctv15-role-tab ${role === item.id ? "is-active" : ""}`}
                key={item.id}
                style={{ "--ctv15-order": i }}
                onClick={() => {
                  setRole(item.id);
                  setRolesReplay((n) => n + 1);
                }}
              >
                <span className="ctv15-role-num">{item.number}</span>
                <span className="ctv15-role-symbol">
                  <Icon name={item.icon} size={34} />
                </span>
                <span className="ctv15-role-name">{item.name}</span>
                <span className="ctv15-role-underline" aria-hidden="true" />
              </button>
            ))}
          </div>
          <div
            className="ctv15-role-panel"
            id="ctv15-role-panel"
            role="tabpanel"
            aria-labelledby={`ctv15-tab-${role}`}
            data-ctv15-reveal
            key={role}
          >
            <div className="ctv15-role-panel-head">
              <span>{selected.label}</span>
              <Icon name={selected.icon} size={30} />
            </div>
            <h3>{selected.title}</h3>
            <p>{selected.description}</p>
            <div
              className="ctv15-role-points"
              aria-label="Consultation workflow"
            >
              {selected.points.map((point, index) => (
                <div
                  key={`${role}-${point}`}
                  className="ctv15-point"
                  style={{ "--ctv15-order": index }}
                >
                  <FlippingNumber target={index + 1} run={rolesReplay} />
                  <span>{point}</span>
                </div>
              ))}
            </div>
            <GlassButton to={destination}>
              {user ? "Open workspace" : "Explore ConsultTime"}
            </GlassButton>
          </div>
        </div>
      </section>

      <section
        className="ctv15-principles"
        aria-labelledby="ctv15-principles-title"
      >
        <div className="ctv15-width">
          <div className="ctv15-section-meta">
            <Counter current="02" />
          </div>
          <div className="ctv15-principles-head" data-ctv15-reveal>
            <h2 id="ctv15-principles-title">
              Built for clarity.
              <br />
              <span className="ctv15-shine">Made for connection.</span>
            </h2>
            <p>Thoughtful details that help every consultation move forward.</p>
          </div>
          <div className="ctv15-principle-grid">
            {PRINCIPLES.map((item, index) => (
              <article
                className="ctv15-principle"
                data-ctv15-reveal
                key={item.number}
                style={{ "--ctv15-order": index }}
              >
                <div className="ctv15-principle-top">
                  <span>{item.number} / PRINCIPLE</span>
                  <span className="ctv15-principle-icon">
                    <Icon name={item.icon} size={30} />
                  </span>
                </div>
                <div>
                  <h3>{item.title}</h3>
                  <p>{item.description}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="ctv15-end" aria-labelledby="ctv15-end-title">
        <div className="ctv15-width">
          <div className="ctv15-section-meta">
            <Counter current="03" />
          </div>
          <div className="ctv15-end-content" data-ctv15-reveal>
            <h2 id="ctv15-end-title">
              Better conversations
              <br />
              <span className="ctv15-shine">start here.</span>
            </h2>
            <p>
              Less time coordinating. More time learning, guiding, and
              connecting.
            </p>
            <div className="ctv15-actions">
              <GlassButton to={destination}>
                {user ? "Go to your dashboard" : "Get started"}
              </GlassButton>
              <GlassButton to="/features">Explore features</GlassButton>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
