import {ConsultationRecords,Waitlist} from "../components/ConsultationToolsV50.jsx";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Icon from "../components/Icon.jsx";
import { api } from "../services/api.js";
import StudentCalendar from "../components/StudentCalendarV31.jsx";
import MessageCenter from "../components/MessageCenter.jsx";
import SelectField from "../components/SelectField.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import "../styles/student-dashboard.css";
import "../styles/student-integration.css";
import "../styles/consulttime-student-glass-v27.css";
import "../styles/consulttime-student-glass-v28.css";
import "../styles/consulttime-student-glass-v29.css";
import "../styles/consulttime-student-glass-v30.css";
import "../styles/consulttime-student-glass-v31.css";
import StudentFacultyProfileV30 from "../components/StudentFacultyProfileV30.jsx";
import StudentOverviewExtrasV30 from "../components/StudentOverviewExtrasV30.jsx";
import StudentNotificationsV31 from "../components/StudentNotificationsV31.jsx";
import StudentProfileV32 from "../components/StudentProfileV32.jsx";
import "../styles/consulttime-student-glass-v32.css";
import "../styles/consulttime-student-glass-v33.css";
import "../styles/consulttime-student-v34.css";

const NAV = [
  { id: "overview", name: "Overview", icon: "layout-dashboard" },
  { id: "booking", name: "Book Consultation", icon: "calendar" },
  { id: "calendar", name: "My Calendar", icon: "calendar" },
  { id: "records", name: "Consultation Records", icon: "file-text" },
  { id: "history", name: "Notifications", icon: "bell" },
  { id: "messages", name: "Faculty Messages", icon: "message-square" },
  { id: "profile", name: "My Profile", icon: "graduation" },
];
const STATUSES = [
  "All",
  "Pending",
  "Approved",
  "Declined",
  "Cancelled",
  "Completed",
  "No-show",
];
const nameOf = (person) =>
  [person?.firstName, person?.lastName].filter(Boolean).join(" ") || "Student";
const fmtDate = (value) => {
  if (!value) return "Date not set";
  const parsed = new Date(`${String(value).slice(0, 10)}T12:00:00`);
  return Number.isNaN(parsed.getTime())
    ? String(value)
    : parsed.toLocaleDateString("en-PH", {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
};
const fmtTime = (value) => {
  if (!value) return "Time not set";
  const match = /^(\d{1,2}):(\d{2})/.exec(String(value));
  if (!match) return String(value);
  const h = Number(match[1]);
  return `${h % 12 || 12}:${match[2]} ${h >= 12 ? "PM" : "AM"}`;
};
const isUpcoming = (a) => {
  if (a.status !== "Approved") return false;
  const when = new Date(
    `${String(a.date).slice(0, 10)}T${a.time || "00:00"}:00`,
  );
  return !Number.isNaN(when.getTime()) && when.getTime() >= Date.now();
};
function Status({ value, onClick }) {
  return (
    <button
      type="button"
      className={`csd-status csd-v29-status csd-status-${String(value || "unknown").toLowerCase()}`}
      onClick={onClick}
      title={`Filter consultation history: ${value || "Unknown"}`}
      aria-label={`Show ${value || "Unknown"} consultation records`}
    >
      {value || "Unknown"}
      <Icon name="arrow-up-right" size={12} />
    </button>
  );
}
function Empty({ icon = "calendar", title, detail }) {
  return (
    <div className="csd-empty">
      <span className="csd-empty-icon">
        <Icon name={icon} size={23} />
      </span>
      <strong>{title}</strong>
      <p>{detail}</p>
    </div>
  );
}
function SectionTitle({ eyebrow, title, detail, trailing }) {
  return (
    <div className="csd-section-title">
      <div>
        {eyebrow && <span className="csd-kicker">{eyebrow}</span>}
        <h2>{title}</h2>
        {detail && <p>{detail}</p>}
      </div>
      {trailing && <div className="csd-section-title-action">{trailing}</div>}
    </div>
  );
}

export default function StudentDashboard({
  user,
  faculty = [],
  appointments = [],
  facultyId,
  setFacultyId,
  date,
  setDate,
  time,
  setTime,
  topic,
  setTopic,
  notes,
  setNotes,
  occupied = [],
  days = [],
  times = [],
  slotsLoading = false,
  slotsError = "",
  refreshAvailability,
  busy,
  message,
  error,
  createRequest,
  changeStatus,
  refresh,
}) {
  const [view, setView] = useState("overview");
  const [railCollapsed, setRailCollapsed] = useState(false);
  const [hoveredNav, setHoveredNav] = useState(null);
  const [navFollower, setNavFollower] = useState({
    top: 0,
    height: 44,
    ready: false,
  });
  const navRef = useRef(null);
  const [messageOpenSignal, setMessageOpenSignal] = useState(0);
  const [messagesOpen, setMessagesOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [donutProgress,setDonutProgress] = useState(0);
  const chartPlayed = useRef(false);
  useEffect(()=>{
    if(view!=="overview" || chartPlayed.current) return;
    chartPlayed.current=true;
    if(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches){setDonutProgress(1);return;}
    let frame=0,started;
    const tick=(t)=>{if(!started)started=t;const progress=Math.min(1,(t-started)/1400);setDonutProgress(1-Math.pow(1-progress,3));if(progress<1)frame=requestAnimationFrame(tick);};
    frame=requestAnimationFrame(tick);return ()=>cancelAnimationFrame(frame);
  },[view]);
  const [notifications,setNotifications] = useState([]);
  const [notifError,setNotifError] = useState("");
  const [notifLoading,setNotifLoading] = useState(true);
  const [notifBusy,setNotifBusy] = useState(false);
  const [soundEnabled,setSoundEnabled] = useState(()=>localStorage.getItem("ct-notification-sound")!=="off");
  const existingIds = useRef(null);
  const soundRef = useRef(soundEnabled);
  useEffect(()=>{soundRef.current=soundEnabled;localStorage.setItem("ct-notification-sound",soundEnabled?"on":"off");},[soundEnabled]);
  function soundChime(){
    try { const Ctx=window.AudioContext||window.webkitAudioContext;if(!Ctx)return;
      const ctx=new Ctx();if(ctx.state==="suspended"){ctx.close();return;}
      [0,0.12].forEach((offset,i)=>{const osc=ctx.createOscillator(),gain=ctx.createGain();osc.type="sine";osc.frequency.value=i?660:520;
        gain.gain.setValueAtTime(0.0001,ctx.currentTime+offset);gain.gain.exponentialRampToValueAtTime(0.025,ctx.currentTime+offset+0.018);
        gain.gain.exponentialRampToValueAtTime(0.0001,ctx.currentTime+offset+0.11);
        osc.connect(gain);gain.connect(ctx.destination);osc.start(ctx.currentTime+offset);osc.stop(ctx.currentTime+offset+0.12);});
      setTimeout(()=>ctx.close().catch(()=>{}),600);
    }catch{/* Browser may block unactivated audio; visual notifications still work. */}
  }
  async function loadNotifications(){
    try {const result=await api("/notifications");const next=result.notifications||[];
      const ids=new Set(next.map(n=>n.id));if(existingIds.current && next.some(n=>!existingIds.current.has(n.id)) && soundRef.current) soundChime();
      existingIds.current=ids;setNotifications(next);setNotifError("");
    }catch(err){setNotifError(err.message);}finally{setNotifLoading(false);}
  }
  useEffect(()=>{existingIds.current=null;setNotifLoading(true);loadNotifications();const t=setInterval(loadNotifications,18000);return ()=>clearInterval(t);},[user.id]);
  async function notifAction(id,action){setNotifBusy(true);try{await api(`/notifications/${encodeURIComponent(id)}`,{method:"PATCH",body:{action}});await loadNotifications();}catch(err){setNotifError(err.message);}finally{setNotifBusy(false);}}
  async function markAllNotifications(){setNotifBusy(true);try{await api("/notifications/read-all",{method:"POST"});await loadNotifications();}catch(err){setNotifError(err.message);}finally{setNotifBusy(false);}}
  const unreadNotifications=notifications.filter(n=>!n.readAt&&!n.archivedAt).length;

  const [query, setQuery] = useState("");
  const [facultySearchOpen, setFacultySearchOpen] = useState(false);
  const [selectedProfileId, setSelectedProfileId] = useState(null);
  const [selectedConsultationId, setSelectedConsultationId] = useState(null);
  const [historyQuery, setHistoryQuery] = useState("");
  const [historyStatus, setHistoryStatus] = useState("All");
  const [pendingCancel, setPendingCancel] = useState(null);
  const [signingOut, setSigningOut] = useState(false);
  const [toast, setToast] = useState(null);
  const cancelRef = useRef(null);
  useEffect(() => {
    if (message)
      setToast({
        id: `${Date.now()}-${Math.random()}`,
        type: "success",
        text: message,
        action: "history",
      });
  }, [message]);
  useEffect(() => {
    if (error)
      setToast({
        id: `${Date.now()}-${Math.random()}`,
        type: "error",
        text: error,
      });
  }, [error]);
  useEffect(() => {
    if (!toast) return;
    const id = toast.id;
    const startExit = setTimeout(
      () =>
        setToast((current) =>
          current?.id === id ? { ...current, leaving: true } : current,
        ),
      4800,
    );
    const remove = setTimeout(
      () => setToast((current) => (current?.id === id ? null : current)),
      5130,
    );
    return () => {
      clearTimeout(startExit);
      clearTimeout(remove);
    };
  }, [toast?.id]);
  function dismissToast() {
    setToast((current) => (current ? { ...current, leaving: true } : null));
    setTimeout(
      () => setToast((current) => (current?.leaving ? null : current)),
      330,
    );
  }

  const { signOut } = useAuth();
  const navigate = useNavigate();
  const fullName = nameOf(user);
  const initials =
    [user.firstName?.[0], user.lastName?.[0]]
      .filter(Boolean)
      .join("")
      .toUpperCase() || "ST";
  const sorted = useMemo(
    () =>
      [...appointments].sort((a, b) => {
        const first = `${a.date || ""}T${a.time || ""}`;
        const second = `${b.date || ""}T${b.time || ""}`;
        return second.localeCompare(first);
      }),
    [appointments],
  );
  const upcoming = useMemo(
    () =>
      [...appointments]
        .filter(isUpcoming)
        .sort((a, b) =>
          `${a.date}T${a.time}`.localeCompare(`${b.date}T${b.time}`),
        ),
    [appointments],
  );
  // The overview summaries stay distinct: upcoming approved sessions are not repeated in recent requests.
  const recent = sorted.filter((a) => !isUpcoming(a)).slice(0, 4);
  const pending = appointments.filter((a) => a.status === "Pending").length;
  const approved = appointments.filter((a) => a.status === "Approved").length;
  const completed = appointments.filter((a) => a.status === "Completed").length;
  const filteredFaculty = faculty.filter((f) =>
    `${f.firstName} ${f.lastName} ${f.department || ""}`
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  const filteredHistory = sorted.filter(
    (a) =>
      (historyStatus === "All" || a.status === historyStatus) &&
      `${a.facultyName || ""} ${a.topic || ""} ${a.date || ""}`
        .toLowerCase()
        .includes(historyQuery.toLowerCase()),
  );
  const selectedFaculty = faculty.find(
    (f) => String(f.id) === String(facultyId),
  );
  const profileFaculty = faculty.find(
    (f) => String(f.id) === String(selectedProfileId),
  );
  const matchingFaculty = faculty
    .filter((f) =>
      `${f.firstName || ""} ${f.lastName || ""} ${f.department || ""} ${f.email || ""}`
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
    )
    .slice(0, 8);
  const statusCounts = [
    pending,
    approved,
    completed,
    appointments.filter((a) => a.status === "Declined").length,
    appointments.filter((a) => a.status === "Cancelled").length,
    appointments.filter((a) => a.status === "No-show").length,
  ];
  const statusTotal = Math.max(
    1,
    statusCounts.reduce((a, b) => a + b, 0),
  );
  const statusLabels = [
    "Pending",
    "Approved",
    "Completed",
    "Declined",
    "Cancelled",
    "No-show",
  ];
  const statusColors = ["#ff913f", "#63d6a7", "#b9abff", "#f68b9b", "#6bbef2", "#a0a0a0"];
  let chartStop = 0;
  const donutStops = statusCounts
    .map((count, i) => {
      const start = chartStop;
      chartStop += (100 * count) / statusTotal;
      return `${statusColors[i]} ${start}% ${chartStop}%`;
    })
    .join(", ");
  const monthlyTrend = Array.from({ length: 6 }, (_, i) => {
    const now = new Date();
    const d = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1, 12);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    return {
      key,
      label: d.toLocaleDateString("en-PH", { month: "short" }),
      count: appointments.filter(
        (a) => String(a.date || "").slice(0, 7) === key,
      ).length,
    };
  });
  const maxMonth = Math.max(1, ...monthlyTrend.map((m) => m.count));

  const chosenNav = messagesOpen ? "messages" : view;
  useEffect(() => {
    // The follower measures actual buttons, so it works in expanded and icon-rail modes.
    const position = () => {
      const nav = navRef.current;
      const btn = Array.from(
        nav?.querySelectorAll("[data-csd-item]") || [],
      ).find(
        (element) =>
          element.getAttribute("data-csd-item") === (hoveredNav || chosenNav),
      );
      if (btn)
        setNavFollower({
          top: btn.offsetTop,
          height: btn.offsetHeight,
          ready: true,
        });
    };
    const raf = window.requestAnimationFrame(position);
    window.addEventListener("resize", position);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("resize", position);
    };
  }, [chosenNav, hoveredNav, railCollapsed, menuOpen]);
  const choose = (id) => {
    if (id === "messages") {
      setMessageOpenSignal((count) => count + 1);
      setMenuOpen(false);
      return;
    }
    setView(id);
    setMenuOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const openFacultyProfile = (f, appointmentId = null) => {
    setSelectedConsultationId(appointmentId == null ? null : String(appointmentId));
    setSelectedProfileId(String(f.id));
    setQuery("");
    setFacultySearchOpen(false);
    choose("faculty-profile");
  };
  const openAppointmentFaculty = (appointment) => {
    const facultyMatch = faculty.find((person) =>
      (appointment.facultyId != null && String(person.id) === String(appointment.facultyId)) ||
      (appointment.facultyName && nameOf(person).toLowerCase() === String(appointment.facultyName).trim().toLowerCase()),
    );
    if (facultyMatch) openFacultyProfile(facultyMatch, appointment.id);
    else setToast({
      id: `faculty-${Date.now()}`,
      type: "error",
      text: "This faculty profile is not currently available in the directory.",
    });
  };
  const filterHistory = (status) => {
    setHistoryStatus(status);
    choose("records");
  };
  const chooseFaculty = (f) => {
    setFacultyId(String(f.id));
    setDate("");
    setTime("");
    choose("booking");
  };
  const cancelAllowed = (a) => ["Pending","Approved"].includes(a.status);
  const requestCancel = (a) => setPendingCancel(a);
  useEffect(() => {
    if (!pendingCancel) return;
    cancelRef.current?.focus();
    const onKey = (e) => {
      if (e.key === "Escape" && !busy) setPendingCancel(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [pendingCancel, busy]);
  async function confirmCancel() {
    if (!pendingCancel || busy || !cancelAllowed(pendingCancel)) return;
    const { id } = pendingCancel;
    setPendingCancel(null);
    await changeStatus(id, "Cancelled");
  }
  async function handleSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await signOut();
      navigate("/", { replace: true });
    } catch {
      setSigningOut(false);
    }
  }
  const recordRow = (a, compact = false) => (
    <tr key={a.id}>
      <td>
        <div className="csd-person">
          <span className="csd-person-avatar">
            <Icon name="users" size={17} />
          </span>
          <span>
            <strong>{a.facultyName || "Faculty member"}</strong>
            <small>{compact ? a.topic : "Faculty consultation"}</small>
          </span>
        </div>
      </td>
      <td>
        <strong>{fmtDate(a.date)}</strong>
        <small>{fmtTime(a.time)}</small>
      </td>
      {!compact && (
        <td>
          <strong className="csd-topic">{a.topic || "—"}</strong>
          {a.notes && <small className="csd-notes">{a.notes}</small>}
        </td>
      )}
      <td>
        <Status value={a.status} onClick={() => filterHistory(a.status)} />
      </td>
      {!compact && (
        <td>
          {cancelAllowed(a) ? (
            <button
              type="button"
              disabled={busy}
              className="csd-text-danger"
              onClick={() => requestCancel(a)}
            >
              Cancel request
            </button>
          ) : (
            <span className="csd-muted">—</span>
          )}
        </td>
      )}
    </tr>
  );
  const recordTable = (items, compact = false) => (
    <div className="csd-table-scroll">
      <table className="csd-table">
        <thead>
          <tr>
            <th>Faculty member</th>
            <th>Date & time</th>
            {!compact && <th>Topic</th>}
            <th>Status</th>
            {!compact && <th>Action</th>}
          </tr>
        </thead>
        <tbody>{items.map((a) => recordRow(a, compact))}</tbody>
      </table>
    </div>
  );

  return (
    <div className="csd-app">
      {menuOpen && (
        <button
          type="button"
          className="csd-mobile-scrim"
          aria-label="Close navigation"
          onClick={() => setMenuOpen(false)}
        />
      )}
      <aside
        className={`csd-sidebar csd-v28-sidebar${menuOpen ? " is-open" : ""}${railCollapsed ? " is-collapsed" : ""}`}
        aria-label="Student portal navigation"
      >
        <div className="csd-sidebar-brand">
          <span className="csd-brand-mark csd-v29-brand-logo">
            <img
              src="/assets/consulttime-logo-transparent.png"
              alt=""
              aria-hidden="true"
            />
          </span>
          <span className="csd-brand-name">
            <strong>
              Consult<span>Time</span>
            </strong>
            <small>STUDENT WORKSPACE</small>
          </span>
          <button
            className="csd-rail-toggle"
            type="button"
            aria-label={railCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!railCollapsed}
            title={railCollapsed ? "Expand menu" : "Collapse menu"}
            onClick={() => {
              setHoveredNav(null);
              setRailCollapsed((v) => !v);
            }}
          >
            <Icon name="chevron-right" size={18} />
          </button>
          <button
            type="button"
            className="csd-sidebar-close"
            onClick={() => setMenuOpen(false)}
            aria-label="Close menu"
          >
            <Icon name="close" size={20} />
          </button>
        </div>
        <div className="csd-v28-account" title={`Signed in as ${fullName}`}>
          <span className="csd-user-avatar">{user.profilePhoto ? <img src={user.profilePhoto} alt="" /> : initials}</span>
          <span className="csd-v28-account-text">
            <strong className="csd-v29-name-gradient">{fullName}</strong>
            <small>Student account</small>
          </span>
          <Icon name="graduation" size={15} />
        </div>
        <div className="csd-sidebar-label">WORKSPACE</div>
        <nav
          className="csd-nav csd-v28-nav"
          ref={navRef}
          aria-label="Dashboard sections"
          onMouseLeave={() => setHoveredNav(null)}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) setHoveredNav(null);
          }}
        >
          <span
            className="csd-v28-nav-follower"
            style={{
              transform: `translate3d(0, ${navFollower.top}px, 0)`,
              height: navFollower.height,
              opacity: navFollower.ready ? 1 : 0,
            }}
            aria-hidden="true"
          />
          {NAV.map((item) => (
            <button
              type="button"
              key={item.id}
              data-csd-item={item.id}
              title={railCollapsed ? item.name : undefined}
              className={`csd-nav-link${chosenNav === item.id ? " is-active" : ""}`}
              onMouseEnter={() => setHoveredNav(item.id)}
              onFocus={() => setHoveredNav(item.id)}
              onClick={() => choose(item.id)}
              aria-label={item.name}
              aria-current={chosenNav === item.id ? "page" : undefined}
            >
              <Icon name={item.icon} size={19} />
              <span className="csd-v28-nav-text">{item.name}{item.id==="history" && unreadNotifications>0 && <span className="csd-v34-nav-badge">{unreadNotifications>99?"99+":unreadNotifications}</span>}</span>
            </button>
          ))}
        </nav>
        <div className="csd-sidebar-bottom">
          <Link
            to="/"
            title="Back to website"
            aria-label="Back to website"
            className="csd-back-link"
          >
            <Icon name="arrow-right" size={17} />
            <span>Back to website</span>
          </Link>
          <button
            type="button"
            title="Sign out"
            aria-label={signingOut ? "Signing out" : "Sign out"}
            className="csd-logout"
            onClick={handleSignOut}
            disabled={signingOut}
          >
            <Icon name="lock" size={17} />
            <span>{signingOut ? "Signing out…" : "Sign out"}</span>
          </button>
        </div>
      </aside>
      <div className="csd-workspace csd-v28-workspace">
        <div
          className="csd-v28-mobile-top"
          aria-label="Mobile portal navigation"
        >
          <button
            type="button"
            className="csd-menu-btn"
            onClick={() => setMenuOpen(true)}
            aria-label="Open menu"
          >
            <Icon name="menu" size={21} />
          </button>
          <span className="csd-v29-mobile-wordmark">
            <img src="/assets/consulttime-logo-transparent.png" alt="" />
            Consult<span>Time</span>
          </span>
          <button
            type="button"
            className="csd-v28-mobile-profile"
            onClick={() => choose("profile")}
            aria-label="My profile"
          >
            {user.profilePhoto ? <img src={user.profilePhoto} alt="" /> : initials}
          </button>
        </div>
        <div
          className="csd-v29-topbar"
          role="search"
          aria-label="Find a faculty member"
        >
          <div
            className="csd-v29-search-wrap"
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget))
                setFacultySearchOpen(false);
            }}
          >
            <Icon name="search" size={19} />
            <input
              type="search"
              aria-label="Search faculty profiles"
              placeholder="Search faculty name or department..."
              value={query}
              onFocus={() => setFacultySearchOpen(true)}
              onChange={(e) => {
                setQuery(e.target.value);
                setFacultySearchOpen(true);
              }}
              onKeyDown={(e) => {
                if (e.key === "Escape") setFacultySearchOpen(false);
                if (e.key === "Enter" && matchingFaculty.length) {
                  e.preventDefault();
                  openFacultyProfile(matchingFaculty[0]);
                }
              }}
            />
            <span className="csd-v29-search-hint">FACULTY DIRECTORY</span>
            {facultySearchOpen && (
              <div
                className="csd-v29-search-results"
                role="listbox"
                aria-label="Faculty profiles"
              >
                <div className="csd-v29-search-caption">
                  {query.trim() ? "MATCHING FACULTY" : "FACULTY DIRECTORY"}{" "}
                  <span>
                    {matchingFaculty.length}
                    {matchingFaculty.length < faculty.length ? "+" : ""}
                  </span>
                </div>
                {matchingFaculty.length ? (
                  matchingFaculty.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      role="option"
                      aria-selected={String(f.id) === String(selectedProfileId)}
                      className="csd-v29-search-result"
                      onClick={() => openFacultyProfile(f)}
                    >
                      <span className="csd-v29-search-avatar">
                        {[f.firstName?.[0], f.lastName?.[0]]
                          .filter(Boolean)
                          .join("")
                          .toUpperCase() || "FC"}
                      </span>
                      <span>
                        <strong className="csd-v29-name-gradient">
                          {nameOf(f)}
                        </strong>
                        <small>{f.department || "Faculty member"}</small>
                      </span>
                      <Icon name="arrow-up-right" size={17} />
                    </button>
                  ))
                ) : (
                  <div className="csd-v29-search-empty">
                    No faculty profiles match your search.
                  </div>
                )}
                {!faculty.length && (
                  <div className="csd-v29-search-empty">
                    Faculty profiles appear when your account can access the
                    faculty directory.
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
        {toast && (
          <div
            className={`csd-toast csd-toast-${toast.type}${toast.leaving ? " is-leaving" : ""}`}
            key={toast.id}
            role={toast.type === "error" ? "alert" : "status"}
          >
            <span className="csd-toast-symbol">
              <Icon
                name={toast.type === "error" ? "shield" : "check-circle"}
                size={19}
              />
            </span>
            <div className="csd-toast-text">
              <strong>
                {toast.type === "error" ? "Action needs attention" : "Success"}
              </strong>
              <span>{toast.text}</span>
            </div>
            {toast.action === "history" && (
              <button
                type="button"
                className="csd-toast-action"
                onClick={() => {
                  choose("history");
                  setToast(null);
                }}
              >
                View
              </button>
            )}
            <span className="csd-v32-toast-progress" aria-hidden="true" />
            <button
              type="button"
              className="csd-toast-dismiss"
              aria-label="Dismiss notification"
              onClick={dismissToast}
            >
              <Icon name="close" size={16} />
            </button>
          </div>
        )}
        <div className="csd-main" id="student-main" key={view}>
          {view === "overview" && (
            <>
              <div className="csd-welcome-row">
                <div>
                  <span className="csd-kicker">STUDENT DASHBOARD</span>
                  <h1>
                    Good to see you,{" "}
                    <span className="csd-v29-name-gradient">
                      {user.firstName || "Student"}
                    </span>
                    <span className="csd-wave">.</span>
                  </h1>
                  <p>
                    Here's what's happening with your academic consultations.
                  </p>
                </div>
                <button
                  type="button"
                  className="csd-quiet-button"
                  onClick={refresh}
                  disabled={busy}
                >
                  <Icon name="refresh-cw" size={16} /> Refresh
                </button>
              </div>
              <section
                className="csd-v29-analytics"
                aria-label="Consultation analytics"
              >
                <div className="csd-surface csd-v29-analytics-panel">
                  <SectionTitle
                    eyebrow="ACTIVITY INSIGHTS"
                    title="Requests at a glance"
                    detail="Your consultation history, grouped by current status."
                  />
                  <div className="csd-v29-chart-body">
                    <div
                      className="csd-v29-donut csd-v32-donut"
                      style={{
                        background: appointments.length ? `conic-gradient(${donutStops.split(", ").map((_,i)=>{const start=statusCounts.slice(0,i).reduce((a,b)=>a+b,0)*100/statusTotal*donutProgress;const end=statusCounts.slice(0,i+1).reduce((a,b)=>a+b,0)*100/statusTotal*donutProgress;return `${statusColors[i]} ${start}% ${end}%`}).join(", ")}, rgba(255,255,255,.10) ${chartStop*donutProgress}% 100%)` : "rgba(255,255,255,.10)",
                      }}
                      role="img"
                      aria-label={`Request status distribution: ${statusLabels.map((label,i)=>`${label} ${statusCounts[i]}`).join(", ")}`}
                    >
                      <span>
                        <strong>{appointments.length}</strong>
                        <small>Total requests</small>
                      </span>
                    </div>
                    <div className="csd-v29-chart-legend">
                      {statusLabels.map((label, i) => (
                        <button
                          type="button"
                          key={label}
                          onClick={() => filterHistory(label)}
                          className="csd-v29-legend-item"
                          title={`View ${label.toLowerCase()} consultation records`}
                        >
                          <i style={{ backgroundColor: statusColors[i] }} />
                          <span>{label}</span>
                          <strong>{statusCounts[i]}</strong>
                          <Icon name="arrow-right" size={14} />
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                <div className="csd-surface csd-v29-analytics-panel csd-v29-trend-panel">
                  <SectionTitle
                    eyebrow="YOUR CONSISTENCY"
                    title="Six-month activity"
                    detail="Consultation requests by scheduled month, based on actual records."
                  />
                  <div
                    className="csd-v29-bars"
                    role="img"
                    aria-label="Consultations by month"
                  >
                    {monthlyTrend.map((m) => {
                      const monthly = appointments.filter(a => String(a.date || "").slice(0,7) === m.key);
                      const peers = [...new Map(monthly.map(a => [String(a.facultyId || a.facultyName || 'Faculty'), {
                        name: a.facultyName || faculty.find(f => String(f.id) === String(a.facultyId))?.firstName || 'Faculty member',
                        count: monthly.filter(b => String(b.facultyId || b.facultyName) === String(a.facultyId || a.facultyName)).length,
                      }])).values()];
                      return (
                        <div className="csd-v29-bar-column csd-v32-bar-column" key={m.key} tabIndex={0}
                          aria-label={`${m.label}: ${m.count} consultation requests. ${peers.length ? peers.map(f => f.name).join(', ') : 'No faculty consultations'}`}>
                          <strong>{m.count}</strong>
                          <span className="csd-v29-bar-track"><span style={{height: `${m.count === 0 ? 3 : Math.max(10, (m.count / maxMonth) * 100)}%`}} /></span>
                          <small>{m.label}</small>
                          <div className="csd-v32-bar-bubble" role="tooltip">
                            <b>{m.label} · {m.count} request{m.count === 1 ? '' : 's'}</b>
                            {peers.length ? peers.slice(0,4).map((peer,i) => <div key={i} className="csd-v32-hover-faculty"><span>{peer.name.split(' ').map(w => w[0]).slice(0,2).join('').toUpperCase()}</span><strong>{peer.name}</strong><small>{peer.count}</small></div>) : <p>No consultations this month</p>}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    className="csd-v29-chart-link"
                    onClick={() => filterHistory("All")}
                  >
                    View consultation notifications{" "}
                    <Icon name="arrow-right" size={16} />
                  </button>
                </div>
              </section>
              {/* Real data and existing handlers: no demo numbers, no fake actions. */}
              <StudentOverviewExtrasV30
                userId={user.id}
                appointments={appointments}
                onHistory={() => choose("records")}
                onOpenAppointment={openAppointmentFaculty}
                onCalendar={() => choose("calendar")}
                onBook={() => choose("booking")}
              />
              <ConsultationRecords appointments={appointments} role="student" refresh={refresh}/>
              {/* Status updates appear in Notifications, rather than a duplicate overview table. */}
            </>
          )}

          {view === "calendar" && (
            <>
              <div className="csd-page-heading">
                <div>
                  <span className="csd-kicker">YOUR TIME, ORGANIZED</span>
                  <h1>My calendar</h1>
                  <p>
                    Review consultation dates and add private personal events in
                    one place.
                  </p>
                </div>
                <button
                  type="button"
                  className="csd-quiet-button"
                  onClick={refresh}
                  disabled={busy}
                >
                  <Icon name="refresh-cw" size={16} /> Refresh
                </button>
              </div>
              <section
                className="csd-surface csd-v28-calendar-page"
                aria-label="Student calendar"
              >
                <StudentCalendar
                  userId={user.id}
                  appointments={appointments}
                  onFacultyProfile={openAppointmentFaculty}
                />
              </section>
            </>
          )}

          {view === "faculty-profile" && (
            profileFaculty ? (
              <StudentFacultyProfileV30
                key={profileFaculty.id}
                faculty={profileFaculty}
                appointments={appointments}
                activeConsultationId={selectedConsultationId}
                onBook={() => chooseFaculty(profileFaculty)}
                onHistory={() => choose("records")}
                onMessages={() => choose("messages")}
                onBack={() => choose("overview")}
              />
            ) : (
              <div className="csd-surface">
                <Empty icon="search" title="Find a faculty profile" detail="Use the search bar above to explore available faculty profiles." />
              </div>
            )
          )}

          {view === "booking" && (
            <>
              <div className="csd-page-heading">
                <div>
                  <span className="csd-kicker">
                    CREATE A CONSULTATION REQUEST
                  </span>
                  <h1>
                    Book a consultation<span className="csd-wave">.</span>
                  </h1>
                  <p>
                    Plan the conversation. Only offered faculty slots can be
                    submitted.
                  </p>
                </div>
              </div>
              <p role="status">Book at least one calendar day ahead (Philippine time). Active requests: {pending+approved}/2. {pending+approved>=2?"Complete or cancel an active booking before making another.":""}</p>
              <section className="csd-surface csd-v29-booking-panel">
                <div className="csd-v29-booking-banner">
                  <div>
                    <span className="csd-kicker">NEW CONSULTATION</span>
                    <h2>Let's plan your session.</h2>
                    <p>
                      A few thoughtful details help your faculty member prepare.
                    </p>
                  </div>
                  <span className="csd-v29-booking-emblem">
                    <Icon name="calendar" size={31} />
                  </span>
                </div>
                <div
                  className="csd-v29-booking-progress csd-v31-booking-progress"
                  aria-label="Consultation request steps"
                  data-stage={!facultyId ? "1" : !date || !time ? "2" : "3"}
                >
                  <span className={facultyId ? "is-done" : "is-current"}>
                    <b><Icon name={facultyId ? "check" : "users"} size={16}/></b>
                    <span><strong>01 · Faculty</strong><small>Find your mentor</small></span>
                  </span>
                  <i aria-hidden="true" />
                  <span className={date && time ? "is-done" : facultyId ? "is-current" : ""}>
                    <b><Icon name={date && time ? "check" : "calendar"} size={16}/></b>
                    <span><strong>02 · Date & time</strong><small>Choose a slot</small></span>
                  </span>
                  <i aria-hidden="true" />
                  <span className={topic.trim() && date && time ? "is-done" : date && time ? "is-current" : ""}>
                    <b><Icon name={topic.trim() && date && time ? "check" : "message-square"} size={16}/></b>
                    <span><strong>03 · Topic & notes</strong><small>Prepare to meet</small></span>
                  </span>
                </div>
                <form
                  onSubmit={createRequest}
                  className="csd-book-form csd-v29-book-form"
                >
                  <div className="csd-v29-form-group">
                    <div className="csd-v29-form-group-title">
                      <Icon name="users" size={19} />
                      <span>
                        <strong>Choose a faculty member</strong>
                        <small>
                          Search by department or view their profile using the
                          top search bar.
                        </small>
                      </span>
                    </div>
                    <div className="ct-field">
                      <span id="csd-faculty-label">
                        Faculty member <em>*</em>
                      </span>
                      <SelectField
                        labelId="csd-faculty-label"
                        name="facultyId"
                        value={facultyId}
                        onChange={(id) => {
                          setFacultyId(id);
                          setDate("");
                          setTime("");
                        }}
                        placeholder="Select a faculty member"
                        options={faculty.map((f) => ({
                          value: String(f.id),
                          label: `${nameOf(f)} — ${f.department || "Faculty"}`,
                        }))}
                      />
                    </div>
                  </div>
                  <div className="csd-v29-form-group">
                    <div className="csd-v29-form-group-title">
                      <Icon name="calendar" size={19} />
                      <span>
                        <strong>Schedule your consultation</strong>
                        <small>
                          Only dates and times offered by the faculty are
                          available.
                        </small>
                      </span>
                    </div>
                    <div className="csd-two-fields">
                      <div className="ct-field">
                        <span id="csd-date-label">
                          Available date <em>*</em>
                        </span>
                        <SelectField
                          labelId="csd-date-label"
                          name="date"
                          value={date}
                          disabled={!facultyId || slotsLoading || !!slotsError}
                          onChange={(v) => {
                            setDate(v);
                            setTime("");
                          }}
                          placeholder={
                            slotsLoading ? "Loading availability…" : slotsError ? "Availability unavailable" : facultyId && !days.length
                              ? "No available dates" : "Select a date"
                          }
                          options={days.map((d) => ({
                            value: d,
                            label: fmtDate(d),
                          }))}
                        />
                      </div>
                      <div className="ct-field">
                        <span id="csd-time-label">
                          Available time <em>*</em>
                        </span>
                        <SelectField
                          labelId="csd-time-label"
                          name="time"
                          value={time}
                          disabled={!date || slotsLoading || !!slotsError}
                          onChange={setTime}
                          placeholder="Select a time"
                          options={times.map((t) => ({
                            value: t,
                            label: fmtTime(t),
                          }))}
                        />
                      </div>
                    </div>
                    {facultyId && (
                      <div className="csd-hint" role="status">
                        <Icon name="clock" size={18} />
                        <span>{slotsLoading ? "Checking faculty availability…" : slotsError ? `Could not load slots: ${slotsError}` : days.length ? `${days.length} available ${days.length === 1 ? "date" : "dates"}.` : "No unreserved slots are currently offered. Check again after the faculty updates their schedule."}</span>
                        <button type="button" className="csd-primary-button" disabled={slotsLoading} onClick={refreshAvailability}>
                          <Icon name="refresh-cw" size={15}/> Refresh slots
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="csd-v29-form-group">
                    <div className="csd-v29-form-group-title">
                      <Icon name="message-square" size={19} />
                      <span>
                        <strong>Tell us about your discussion</strong>
                        <small>
                          Make the topic specific so your faculty can prepare.
                        </small>
                      </span>
                    </div>
                    <label className="ct-field">
                      <span>
                        Consultation topic <em>*</em>
                      </span>
                      <input
                        value={topic}
                        onChange={(e) => setTopic(e.target.value)}
                        placeholder="e.g. Capstone project consultation"
                        required
                        maxLength={120}
                      />
                      <small className="csd-v29-character-count">
                        {topic.length}/120
                      </small>
                    </label>
                    <label className="ct-field">
                      <span>
                        Agenda and preparation notes <small>(optional)</small>
                      </span>
                      <textarea
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        maxLength={800}
                        rows={5}
                        placeholder="What questions should the faculty member expect? What do you want feedback on?"
                      />
                      <small className="csd-v29-character-count">
                        {notes.length}/800
                      </small>
                    </label>
                  </div>
                  <div className="csd-v29-submit-row">
                    <span>
                      <Icon name="shield" size={17} /> Consultation requests
                      require faculty approval.
                    </span>
                    <button
                      type="submit"
                      className="csd-primary-button csd-v29-submit"
                      disabled={
                        busy || pending+approved>=2 || slotsLoading || !!slotsError || !facultyId || !days.includes(date) || !times.includes(time) || !topic.trim()
                      }
                    >
                      {busy
                        ? "Submitting request…"
                        : "Submit consultation request"}{" "}
                      <Icon name="arrow-right" size={18} />
                    </button>
                  </div>
                </form>
              </section>
              <Waitlist facultyId={facultyId} occupied={occupied} refreshAvailability={refreshAvailability}/>
            </>
          )}

          {view === "records" && <>
            <div className="csd-page-heading"><div><span className="csd-kicker">CONSULTATION HISTORY</span><h1>My consultation records</h1><p>Join meetings, review notes and rate completed sessions.</p></div></div>
            <ConsultationRecords appointments={appointments} role="student" refresh={refresh} initialFilter={historyStatus === "All" ? "all" : historyStatus}/>
          </>}
          {view === "history" && (
            <StudentNotificationsV31 notifications={notifications} loading={notifLoading} error={notifError}
              busy={notifBusy} onAction={notifAction} onReadAll={markAllNotifications} onRefresh={loadNotifications}
              soundEnabled={soundEnabled} onSoundChange={setSoundEnabled} onOpen={(n)=>{
                if(n.entityType==="message")choose("messages");
                else if(n.entityType==="profile")choose("profile");
                else if(n.entityType==="consultation"||n.entityType==="appointment")choose("records");
                else if(n.entityType==="schedule")choose("booking");
              }}/>
          )}

          {view === "profile" && (
            <StudentProfileV32 user={user} appointments={appointments} />
          )}
          <footer className="csd-footer">
            ConsultTime · WMSU academic consultation workspace{" "}
            <span>Student portal</span>
          </footer>
        </div>
      </div>
      <MessageCenter
        user={user}
        faculty={faculty}
        hideLauncher
        openSignal={messageOpenSignal}
        onOpenChange={setMessagesOpen}
        onNotify={({ type, text }) =>
          setToast({ id: `${Date.now()}-${Math.random()}`, type, text })
        }
      />
      {pendingCancel && (
        <div
          className="csd-modal-scrim"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !busy) setPendingCancel(null);
          }}
        >
          <div
            className="csd-modal"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="csd-cancel-title"
            aria-describedby="csd-cancel-desc"
          >
            <span className="csd-modal-icon">
              <Icon name="shield" size={25} />
            </span>
            <h2 id="csd-cancel-title">Cancel consultation request?</h2>
            <p id="csd-cancel-desc">
              This will mark your consultation with{" "}
              <strong>
                {pendingCancel.facultyName || "the faculty member"}
              </strong>{" "}
              on <strong>{fmtDate(pendingCancel.date)}</strong> as Cancelled.
              This action cannot be undone from this screen.
            </p>
            <div className="csd-modal-actions">
              <button
                ref={cancelRef}
                type="button"
                className="csd-outline-button"
                disabled={busy}
                onClick={() => setPendingCancel(null)}
              >
                Keep request
              </button>
              <button
                type="button"
                className="csd-danger-button"
                disabled={busy}
                onClick={confirmCancel}
              >
                {busy ? "Cancelling…" : "Yes, cancel request"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
