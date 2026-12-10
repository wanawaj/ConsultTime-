import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import Icon from "../components/Icon.jsx";
import LandingHero from "../components/LandingHero.jsx";
import "../styles/features.css";
import ConsultTimeGlassFeatureFilters from "../components/ConsultTimeGlassFeatureFilters.jsx";

// The descriptions and availability flags reflect the features currently implemented in this build.
// "planned" items are concepts for future development, NOT working product features.
const roles = [
  { id: "all", label: "All features", icon: "layers" },
  { id: "student", label: "Students", icon: "graduation" },
  { id: "faculty", label: "Faculty", icon: "users" },
  { id: "admin", label: "Administrators", icon: "shield" },
];

const roleNames = { student: "Student", faculty: "Faculty", admin: "Admin" };

const groups = [
  {
    id: "scheduling",
    number: "01",
    eyebrow: "START WITH A SCHEDULE",
    title: "Plan & book consultations",
    description:
      "Make it easy to find the right faculty member, choose a time, and manage requests without back-and-forth messages.",
    icon: "calendar",
    features: [
      {
        id: "directory",
        title: "Faculty directory",
        icon: "search",
        status: "available",
        roles: ["student"],
        text: "Find available faculty accounts in one place before sending a consultation request.",
      },
      {
        id: "booking",
        title: "Consultation requests",
        icon: "send",
        status: "available",
        roles: ["student"],
        text: "Choose a faculty member, date, time, and topic, then submit a consultation request.",
      },
      {
        id: "slots",
        title: "Available time slots",
        icon: "clock",
        status: "available",
        roles: ["student"],
        text: "See the preset weekday consultation slots used by the local demo to coordinate bookings.",
      },
      {
        id: "approval",
        title: "Review & approve requests",
        icon: "check-circle",
        status: "available",
        roles: ["faculty", "admin"],
        text: "Review incoming requests and approve or decline pending consultations from your dashboard.",
      },
      {
        id: "conflicts",
        title: "Booking conflict protection",
        icon: "shield",
        status: "available",
        roles: ["student", "faculty"],
        text: "Prevent more than one active consultation from taking the same faculty time slot.",
      },
      {
        id: "recurring",
        title: "Recurring office hours",
        icon: "repeat",
        status: "planned",
        roles: ["faculty", "admin"],
        text: "Set weekly consultation hours and automatically offer repeating availability to students.",
      },
      {
        id: "followups",
        title: "Linked follow-up sessions",
        icon: "network",
        status: "planned",
        roles: ["student", "faculty"],
        text: "Connect related consultations and track follow-up sessions for ongoing academic concerns.",
      },
    ],
  },
  {
    id: "workspace",
    number: "02",
    eyebrow: "FIND YOUR OWN VIEW",
    title: "Organize your workflow",
    description:
      "Different people need different ways of keeping track. These views adapt task-management ideas to academic consultations.",
    icon: "columns",
    features: [
      {
        id: "list",
        title: "Consultation list view",
        icon: "list",
        status: "available",
        roles: ["student", "faculty", "admin"],
        text: "Review consultation details, scheduled dates, and current request statuses in a clear table.",
      },
      {
        id: "calendar-view",
        title: "Consultation calendar",
        icon: "calendar",
        status: "planned",
        roles: ["student", "faculty", "admin"],
        text: "View appointments by day, week, or month in a dedicated academic consultation calendar.",
      },
      {
        id: "kanban",
        title: "Request status board",
        icon: "columns",
        status: "planned",
        roles: ["faculty", "admin"],
        text: "Organize consultation requests by Pending, Approved, Declined, and Completed stages.",
      },
      {
        id: "timeline",
        title: "Consultation timeline",
        icon: "history",
        status: "planned",
        roles: ["student", "faculty", "admin"],
        text: "See consultation milestones, follow-up dates, and scheduled sessions along a timeline.",
      },
      {
        id: "archive",
        title: "Consultation archive",
        icon: "archive",
        status: "planned",
        roles: ["student", "faculty", "admin"],
        text: "Keep completed sessions accessible while separating them from active consultation requests.",
      },
      {
        id: "fields",
        title: "Custom consultation fields",
        icon: "sliders",
        status: "planned",
        roles: ["faculty", "admin"],
        text: "Add structured details such as consultation type, concern category, or required documents.",
      },
    ],
  },
  {
    id: "communication",
    number: "03",
    eyebrow: "KEEP EVERYONE IN THE LOOP",
    title: "Communicate & collaborate",
    description:
      "Support clear decisions and timely follow-ups, whether the conversation starts with a student or a faculty member.",
    icon: "message-square",
    features: [
      {
        id: "tracking",
        title: "Request status tracking",
        icon: "check-circle",
        status: "available",
        roles: ["student", "faculty"],
        text: "Check whether a consultation is Pending, Approved, Declined, or Cancelled inside ConsultTime.",
      },
      {
        id: "automation",
        title: "Automated workflow actions",
        icon: "settings",
        status: "planned",
        roles: ["faculty", "admin"],
        text: "Trigger appropriate next steps when a consultation request is created or its status changes.",
      },
      {
        id: "alerts",
        title: "Smart reminders & alerts",
        icon: "bell",
        status: "planned",
        roles: ["student", "faculty", "admin"],
        text: "Get reminders about upcoming consultations, changes, and unanswered requests.",
      },
      {
        id: "activity",
        title: "Activity log & discussion",
        icon: "message-square",
        status: "planned",
        roles: ["student", "faculty"],
        text: "Keep consultation notes, messages, and status activity together with each appointment.",
      },
      {
        id: "email",
        title: "Email notifications",
        icon: "mail",
        status: "planned",
        roles: ["student", "faculty", "admin"],
        text: "Send booking confirmations and relevant consultation updates by email.",
      },
      {
        id: "templates",
        title: "Email & SMS templates",
        icon: "file-text",
        status: "planned",
        roles: ["faculty", "admin"],
        text: "Prepare consistent confirmation, reminder, cancellation, and follow-up messages.",
      },
      {
        id: "collaboration",
        title: "Real-time coordination",
        icon: "refresh-cw",
        status: "planned",
        roles: ["student", "faculty"],
        text: "Show new messages and request changes instantly without refreshing the page.",
      },
    ],
  },
  {
    id: "oversight",
    number: "04",
    eyebrow: "A CLEARER CAMPUS OVERVIEW",
    title: "Control & analyze",
    description:
      "Give administrators better oversight while keeping student and faculty experiences appropriate to their roles.",
    icon: "bar-chart",
    features: [
      {
        id: "access",
        title: "Role-based visibility",
        icon: "lock",
        status: "available",
        roles: ["student", "faculty", "admin"],
        text: "Provide different dashboards and restrict consultation records according to user permissions.",
      },
      {
        id: "dashboard",
        title: "Administration dashboard",
        icon: "layout-dashboard",
        status: "available",
        roles: ["admin"],
        text: "See account totals, consultation counts, pending requests, and the overall consultation list.",
      },
      {
        id: "analytics",
        title: "Consultation analysis",
        icon: "activity",
        status: "planned",
        roles: ["faculty", "admin"],
        text: "Understand consultation volume, common request types, outcomes, and busy periods.",
      },
      {
        id: "time",
        title: "Session time tracking",
        icon: "timer",
        status: "planned",
        roles: ["faculty", "admin"],
        text: "Record actual consultation durations to better estimate workload and future availability.",
      },
      {
        id: "reports",
        title: "Visual graphs & reports",
        icon: "bar-chart",
        status: "planned",
        roles: ["admin"],
        text: "Explore trends through charts and summary reports for academic consultation planning.",
      },
    ],
  },
];

const allFeatures = groups.flatMap((group, groupIndex) =>
  group.features.map((feature) => ({ ...feature, groupTitle: group.title, groupIndex }))
);
const journey = [
  { title: "Find your faculty", detail: "Browse available faculty and find the right person.", icon: "search" },
  { title: "Request a schedule", detail: "Choose a suitable time and send a consultation request.", icon: "calendar" },
  { title: "Stay on track", detail: "Keep up with request decisions and upcoming sessions.", icon: "check-circle" },
];

function FlippingNumber({ target, replay }) {
  const [current, setCurrent] = useState(0);
  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) { setCurrent(target); return; }
    setCurrent(0);
    const timers = Array.from({ length: target }, (_, i) => window.setTimeout(() => setCurrent(i + 1), 360 + i * 240));
    return () => timers.forEach(window.clearTimeout);
  }, [target, replay]);
  return <span className="ctf20-flip-display" aria-label={`Step ${target}`}><span aria-hidden="true" className="ctf20-flip-zero">0</span><span aria-hidden="true" key={`${replay}-${current}`} className="ctf20-flip-current">{current}</span></span>;
}

function JourneySteps() {
  const root = useRef(null);
  const [cycle, setCycle] = useState(0);
  useEffect(() => {
    const element = root.current;
    if (!element || typeof IntersectionObserver === "undefined") { setCycle(1); return; }
    let inside = false;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !inside) setCycle((v) => v + 1);
      inside = entry.isIntersecting;
    }, { threshold: 0.3 });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return (
    <div className="ctf20-journey" ref={root} key={cycle}>
      {journey.map((step, index) => (
        <article className="ctf20-journey-card" key={step.title} style={{ "--journey-index": index }} onPointerMove={(event) => {
          const r = event.currentTarget.getBoundingClientRect();
          event.currentTarget.style.setProperty("--pointer-x", `${event.clientX - r.left}px`);
          event.currentTarget.style.setProperty("--pointer-y", `${event.clientY - r.top}px`);
        }}>
          <div className="ctf20-journey-top">
            <span className="ctf20-journey-symbol"><span className="ctf20-journey-orbit" /><Icon name={step.icon} size={26}/></span>
            <FlippingNumber target={index + 1} replay={cycle}/>
          </div>
          <div className="ctf20-journey-content"><h3>{step.title}</h3><p>{step.detail}</p></div>
          <span className="ctf20-journey-trace" aria-hidden="true"><span /></span>
        </article>
      ))}
    </div>
  );
}

export default function FeaturesPage({ embedded = false, SectionCounter = null }) {
  const [selectedRoles, setSelectedRoles] = useState([]);
  const [selectedStatuses, setSelectedStatuses] = useState([]);
  const [search, setSearch] = useState("");
  const [selectedSkills, setSelectedSkills] = useState([]);

  const visibleFeatures = useMemo(() => {
    const term = search.trim().toLowerCase();
    return allFeatures.filter((feature) => {
      if (selectedRoles.length && !selectedRoles.some((role) => feature.roles.includes(role))) return false;
      if (selectedStatuses.length && !selectedStatuses.includes(feature.status)) return false;
      const text = [feature.title, feature.text, feature.groupTitle, ...feature.roles.map((role) => roleNames[role])].join(" ").toLowerCase();
      if (selectedSkills.length && !selectedSkills.every((topic) => text.includes(topic.toLowerCase()))) return false;
      if (term && !text.includes(term)) return false;
      return true;
    });
  }, [selectedRoles, selectedStatuses, search, selectedSkills]);
  const reset = () => { setSelectedRoles([]); setSelectedStatuses([]); setSearch(""); setSelectedSkills([]); };

  return (
    <div className={`ct-inner-page ct-features-page${embedded ? " ctf18-embedded ctf20-embedded" : ""}`}>
      {!embedded && <LandingHero id="ct-features-title" variant="features" eyebrow="EXPLORE CONSULTTIME" title="One platform." accent="Every consultation made simpler." description="See what ConsultTime offers students, faculty and administrators." primary={{ label: "Explore Features", to: "/features#feature-catalog" }} secondary={{ label: "Sign in", to: "/login" }} />}

      <section className="ct-container ct-section ct-feature-catalog-section ctf20-catalog" id="feature-catalog" aria-labelledby="ct-catalog-title">
        {embedded && SectionCounter && <div className="ctf18-catalog-index"><SectionCounter number={1}/></div>}
        <div className="ctf20-catalog-intro">
          <div><h2 id="ct-catalog-title">Explore what<br/><span>ConsultTime can do.</span></h2></div>
          <p>Everything in one place. Browse consultation tools by topic, workspace, or availability.</p>
        </div>
        <ConsultTimeGlassFeatureFilters
          search={search}
          onSearchChange={setSearch}
          selectedSkills={selectedSkills}
          onSelectedSkillsChange={setSelectedSkills}
          selectedRoles={selectedRoles}
          onSelectedRolesChange={setSelectedRoles}
          selectedStatuses={selectedStatuses}
          onSelectedStatusesChange={setSelectedStatuses}
          results={visibleFeatures}
          allFeatures={allFeatures}
          onReset={reset}
        />
      </section>

      <section className="ct-section ct-section-soft ctf20-how" id="how-it-works" aria-labelledby="ctf20-how-heading">
        <div className="ct-container">
          {embedded && SectionCounter && <div className="ctf18-catalog-index"><SectionCounter number={2}/></div>}
          <div className="ctf20-how-intro"><h2 id="ctf20-how-heading">Three simple<br/><span>steps.</span></h2><p>From finding faculty to managing requests, every part of the consultation journey stays clear.</p></div>
          <JourneySteps/>
        </div>
      </section>
      {embedded && SectionCounter && <div className="ctf18-end-index"><SectionCounter number={3}/></div>}
      <div className="ctf20-end-wrap">
        <section className="ct-container ct-features-end ctf20-end" aria-labelledby="ctf20-end-heading">
          <h2 id="ctf20-end-heading">Ready to give<br/><span>ConsultTime a try?</span></h2>
          <p>Explore available tools, connect with your campus, and make every consultation count.</p>
          <Link to="/signup" className="ctf20-glass-action"><span>Create account</span><span className="ctf20-action-round" aria-hidden="true"><Icon name="arrow-up-right" size={17}/></span></Link>
        </section>
      </div>
    </div>
  );
}
