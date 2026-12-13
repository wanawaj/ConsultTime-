import {AdminMetrics,ConsultationReport,Departments} from "../components/ConsultationToolsV50.jsx";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { api } from "../services/api.js";
import StudentNotificationsV31 from "../components/StudentNotificationsV31.jsx";
import AdminProfileV36 from "../components/AdminProfileV36.jsx";
import AdminGovernanceV38 from "../components/AdminGovernanceV38.jsx";
import SharedIcon from "../components/Icon.jsx";
import "../styles/admin-dashboard.css";
import "../styles/student-dashboard.css";
import "../styles/student-integration.css";
import "../styles/consulttime-student-glass-v27.css";
import "../styles/consulttime-student-glass-v28.css";
import "../styles/consulttime-student-glass-v29.css";
import "../styles/consulttime-student-glass-v30.css";
import "../styles/consulttime-student-glass-v31.css";
import "../styles/consulttime-student-glass-v32.css";
import "../styles/consulttime-student-glass-v33.css";
import "../styles/consulttime-student-v34.css";
import "../styles/consulttime-admin-v36.css";
import "../styles/consulttime-admin-v38.css";

/**
 * ConsultTime Administrator Workspace
 * Uses the existing /appointments and /admin/summary data from PortalPage.
 * Intentionally read-only: appointment status changes remain faculty-only.
 */
const NAVIGATION = [
  { id: "overview", label: "Overview", icon: "grid" },
  { id: "consultations", label: "Consultations", icon: "calendar" },
  { id: "faculty", label: "Faculty activity", icon: "users" },
  { id: "students", label: "Student activity", icon: "graduation" },
  { id: "reports", label: "Reports", icon: "chart" },
  { id: "notifications", label: "Notifications", icon: "bell" },
  { id: "accounts", label: "Account Management", icon: "users" },
  { id: "academic", label: "School Year & Semester", icon: "calendar" },
  { id: "audit", label: "Activity Audit", icon: "shield" },
  { id: "profile", label: "My Profile", icon: "person" },
];
const STATUS_NAMES = ["Pending", "Approved", "Completed", "Declined", "Cancelled", "No-show"];
const COLOUR_CLASSES = {
  Pending: "pending",
  Approved: "approved",
  Completed: "completed",
  Declined: "declined",
  Cancelled: "cancelled",
  "No-show": "cancelled",
};

function Icon({ name, size = 20, strokeWidth = 1.8 }) {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": true,
  };
  const icons = {
    grid: (
      <>
        <rect x="3" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="3" width="7" height="7" rx="1.5" />
        <rect x="3" y="14" width="7" height="7" rx="1.5" />
        <rect x="14" y="14" width="7" height="7" rx="1.5" />
      </>
    ),
    calendar: (
      <>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M7 3v4M17 3v4M3 10h18" />
        <path d="M8 15h3M8 18h3M15 15h2" />
      </>
    ),
    users: (
      <>
        <circle cx="9" cy="8" r="3" />
        <path d="M3 20v-2a6 6 0 0 1 12 0v2H3ZM17 5a3 3 0 0 1 0 6M17 14a5 5 0 0 1 4 5v1" />
      </>
    ),
    graduation: (
      <>
        <path d="m2 9 10-5 10 5-10 5L2 9Z" />
        <path d="M6 11v5c0 1.8 3 3 6 3s6-1.2 6-3v-5M22 9v7" />
      </>
    ),
    chart: (
      <>
        <path d="M4 20V4M4 20h17" />
        <path d="m7 16 4-5 3 2 5-7" />
      </>
    ),
    person: (
      <>
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21a8 8 0 0 1 16 0" />
      </>
    ),
    search: (
      <>
        <circle cx="10.8" cy="10.8" r="6.8" />
        <path d="m16 16 5 5" />
      </>
    ),
    chevron: <path d="m9 18 6-6-6-6" />,
    down: <path d="m6 9 6 6 6-6" />,
    arrow: <path d="M5 12h14m-6-6 6 6-6 6" />,
    refresh: (
      <>
        <path d="M20 7v5h-5M4 17v-5h5" />
        <path d="M5.7 9A7 7 0 0 1 18 6l2 1M4 17l2 1a7 7 0 0 0 12.3-3" />
      </>
    ),
    download: (
      <>
        <path d="M12 3v12m-4-4 4 4 4-4M4 17v3h16v-3" />
      </>
    ),
    filter: (
      <>
        <path d="M4 7h16M7 12h10M10 17h4" />
      </>
    ),
    close: <path d="M5 5l14 14M19 5 5 19" />,
    menu: <path d="M4 6h16M4 12h16M4 18h16" />,
    shield: (
      <>
        <path d="M12 2 4 6v6c0 5.5 3.6 8.6 8 10 4.4-1.4 8-4.5 8-10V6l-8-4Z" />
        <path d="m9 12 2 2 4-4" />
      </>
    ),
    clock: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l4 2" />
      </>
    ),
    check: <path d="m5 12 4 4L19 6" />,
    alert: (
      <>
        <path d="m12 3 10 18H2L12 3Z" />
        <path d="M12 9v5m0 3h.01" />
      </>
    ),
    building: (
      <>
        <rect x="4" y="3" width="16" height="18" rx="2" />
        <path d="M9 7h2m3 0h2M9 11h2m3 0h2M9 15h2m3 0h2M10 21v-3h4v3" />
      </>
    ),
    mail: (
      <>
        <rect x="2" y="4" width="20" height="16" rx="2" />
        <path d="m3 6 9 7 9-7" />
      </>
    ),
    logout: (
      <>
        <path d="M10 17l5-5-5-5M15 12H3" />
        <path d="M12 4h6a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-6" />
      </>
    ),
    globe: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M3 12h18M12 3a16 16 0 0 1 0 18M12 3a16 16 0 0 0 0 18" />
      </>
    ),
    file: (
      <>
        <path d="M6 2h9l5 5v15H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Z" />
        <path d="M14 2v6h6M8 13h8m-8 4h8" />
      </>
    ),
    eye: (
      <>
        <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7Z" />
        <circle cx="12" cy="12" r="3" />
      </>
    ),
    bell: (
      <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9Z"/><path d="M10 21h4"/></>
    ),
    trending: (
      <>
        <path d="m3 17 6-6 4 4 8-8M15 7h6v6" />
      </>
    ),
  };
  return <svg {...common}>{icons[name] || icons.grid}</svg>;
}

function safeName(value, fallback = "Unknown") {
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}
function initials(value) {
  const parts = safeName(value, "CT").split(/\s+/);
  return (
    parts.length > 1
      ? parts[0][0] + parts[parts.length - 1][0]
      : parts[0].slice(0, 2)
  ).toUpperCase();
}
function validDate(value) {
  if (!value) return null;
  const raw = String(value).slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return null;
  const date = new Date(`${raw}T12:00:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}
function dateKey(date) {
  const year = date.getFullYear();
  return `${year}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
function formatDate(value) {
  const date = validDate(value);
  return date
    ? date.toLocaleDateString("en-PH", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "Date unavailable";
}
function normalizeStatus(status) {
  const text = safeName(status, "Unknown");
  return (
    STATUS_NAMES.find((value) => value.toLowerCase() === text.toLowerCase()) ||
    text
  );
}
function countText(count, singular, plural = `${singular}s`) {
  return `${count.toLocaleString("en-PH")} ${count === 1 ? singular : plural}`;
}
function csvCell(value) {
  let text = String(value ?? "").replace(/\r?\n/g, " ");
  // Prevent spreadsheet formula injection when a user opens the export.
  if (/^\s*[=+@-]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}
function downloadCsv(records) {
  const columns = [
    "ID",
    "Student",
    "Faculty",
    "Date",
    "Time",
    "Topic",
    "Status",
    "Notes",
  ];
  const lines = [columns.map(csvCell).join(",")];
  records.forEach((a) => {
    lines.push(
      [
        a.id,
        a.studentName,
        a.facultyName,
        a.date,
        a.time,
        a.topic,
        a.status,
        a.notes,
      ]
        .map(csvCell)
        .join(","),
    );
  });
  const blob = new Blob(["\uFEFF", lines.join("\r\n")], {
    type: "text/csv;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `consulttime-consultations-${dateKey(new Date())}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function StatusBadge({ value }) {
  const status = normalizeStatus(value);
  const key = COLOUR_CLASSES[status] || "other";
  return (
    <span className={`ct-admin-status ct-admin-status--${key}`}>
      <span className="ct-admin-status-dot" />
      {status}
    </span>
  );
}
function Avatar({ name, tone = "default", small = false, photo = "" }) {
  return (
    <span
      aria-hidden="true"
      className={`ct-admin-avatar ct-admin-avatar--${tone}${small ? " ct-admin-avatar--small" : ""}`}
    >
      {photo ? <img src={photo} alt="" className="ct-v33-student-photo" /> : initials(name)}
    </span>
  );
}
function StatCard({ icon, eyebrow, value, detail, tone = "default", onClick }) {
  const contents = (
    <>
      <span className={`ct-admin-stat-icon ct-admin-stat-icon--${tone}`}>
        <Icon name={icon} size={21} />
      </span>
      <span className="ct-admin-stat-eyebrow">{eyebrow}</span>
      <span className="ct-admin-stat-value">{value}</span>
      <span className="ct-admin-stat-detail">{detail}</span>
      {onClick && (
        <span className="ct-admin-stat-arrow">
          <Icon name="arrow" size={18} />
        </span>
      )}
    </>
  );
  return onClick ? (
    <button
      type="button"
      className="ct-admin-stat-card ct-admin-stat-card--clickable"
      onClick={onClick}
    >
      {contents}
    </button>
  ) : (
    <div className="ct-admin-stat-card">{contents}</div>
  );
}
function EmptyState({ icon = "calendar", title, description }) {
  return (
    <div className="ct-admin-empty">
      <span className="ct-admin-empty-icon">
        <Icon name={icon} size={29} />
      </span>
      <h3>{title}</h3>
      <p>{description}</p>
    </div>
  );
}
function PanelHeading({ eyebrow, title, description, action }) {
  return (
    <div className="ct-admin-panel-heading">
      <div>
        <span className="ct-admin-eyebrow">{eyebrow}</span>
        <h2>{title}</h2>
        {description && <p>{description}</p>}
      </div>
      {action}
    </div>
  );
}
function RecordTable({ records, onInspect, compact = false }) {
  return (
    <div className="ct-admin-table-scroll">
      <table className="ct-admin-table">
        <thead>
          <tr>
            <th scope="col">Student</th>
            <th scope="col">Faculty</th>
            <th scope="col">Consultation</th>
            <th scope="col">Status</th>
            <th scope="col">
              <span className="ct-admin-visually-hidden">Details</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {records.map((a) => (
            <tr key={String(a.id)}>
              <td>
                <span className="ct-admin-person">
                  <Avatar name={a.studentName} small photo={a.studentProfilePhoto} />
                  <span>
                    <strong>{safeName(a.studentName)}</strong>
                    <small>Student</small>
                  </span>
                </span>
              </td>
              <td>
                <span className="ct-admin-table-primary">
                  {safeName(a.facultyName)}
                </span>
              </td>
              <td>
                <span className="ct-admin-table-primary">
                  {formatDate(a.date)}
                </span>
                <small>
                  {safeName(a.time, "Time unavailable")}
                  {!compact && a.topic ? ` · ${a.topic}` : ""}
                </small>
              </td>
              <td>
                <StatusBadge value={a.status} />
              </td>
              <td>
                <button
                  className="ct-admin-row-action"
                  type="button"
                  aria-label={`View consultation for ${safeName(a.studentName)}`}
                  onClick={() => onInspect(a)}
                >
                  <Icon name="chevron" size={19} />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function AdminDashboard({
  user,
  appointments = [],
  summary,
  error,
  message,
  refresh,
  busy = false,
}) {
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);
  const [localError, setLocalError] = useState("");
  const [section, setSection] = useState("overview");
  const [calendarMonth, setCalendarMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [calendarDay, setCalendarDay] = useState(() => dateKey(new Date()));
  const [menuOpen, setMenuOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [facultyFilter, setFacultyFilter] = useState("All");
  const [dayFilter, setDayFilter] = useState("");
  const [sortOrder, setSortOrder] = useState("newest");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const closeRef = useRef(null);
  const [railCollapsed, setRailCollapsed] = useState(false);
  const [hoveredNav, setHoveredNav] = useState(null);
  const [navFollower, setNavFollower] = useState({ top: 0, height: 44, ready: false });
  const navRef = useRef(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [donutProgress, setDonutProgress] = useState(0);
  const chartPlayed = useRef(false);
  const [notifications, setNotifications] = useState([]);
  const [notifError, setNotifError] = useState("");
  const [notifLoading, setNotifLoading] = useState(true);
  const [notifBusy, setNotifBusy] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(() => localStorage.getItem("ct-notification-sound") !== "off");
  const knownNotifications = useRef(null);
  const soundOn = useRef(soundEnabled);
  useEffect(() => { soundOn.current = soundEnabled; localStorage.setItem("ct-notification-sound", soundEnabled ? "on" : "off"); }, [soundEnabled]);
  function notificationTone() {
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      const ctx = new Audio();
      if (ctx.state === "suspended") { void ctx.close(); return; }
      [0, 0.13].forEach((delay, i) => {
        const wave = ctx.createOscillator();
        const gain = ctx.createGain();
        wave.type = "sine"; wave.frequency.value = i ? 660 : 520;
        gain.gain.setValueAtTime(.0001, ctx.currentTime + delay);
        gain.gain.exponentialRampToValueAtTime(.024, ctx.currentTime + delay + .018);
        gain.gain.exponentialRampToValueAtTime(.0001, ctx.currentTime + delay + .11);
        wave.connect(gain); gain.connect(ctx.destination);
        wave.start(ctx.currentTime + delay); wave.stop(ctx.currentTime + delay + .12);
      });
      window.setTimeout(() => void ctx.close().catch(() => {}), 600);
    } catch { /* Audio playback is optional and user-gesture restricted. */ }
  }
  async function loadNotifications() {
    try {
      const result = await api("/notifications");
      const next = Array.isArray(result.notifications) ? result.notifications : [];
      const ids = new Set(next.map(n => n.id));
      if (knownNotifications.current && next.some(n => !knownNotifications.current.has(n.id)) && soundOn.current) notificationTone();
      knownNotifications.current = ids;
      setNotifications(next); setNotifError("");
    } catch (cause) { setNotifError(cause?.message || "Could not load notifications."); }
    finally { setNotifLoading(false); }
  }
  useEffect(() => {
    knownNotifications.current = null; setNotifLoading(true);
    loadNotifications();
    const timer = window.setInterval(loadNotifications, 18000);
    return () => window.clearInterval(timer);
  }, [user?.id]);
  async function notificationAction(id, action) {
    setNotifBusy(true);
    try { await api(`/notifications/${encodeURIComponent(id)}`, { method:"PATCH", body:{action} }); await loadNotifications(); }
    catch (cause) { setNotifError(cause?.message || "Could not update notification."); }
    finally { setNotifBusy(false); }
  }
  async function readAllNotifications() {
    setNotifBusy(true);
    try { await api("/notifications/read-all", { method:"POST" }); await loadNotifications(); }
    catch (cause) { setNotifError(cause?.message || "Could not update notifications."); }
    finally { setNotifBusy(false); }
  }
  const unreadNotifications = notifications.filter(n => !n.readAt && !n.archivedAt).length;

  const PER_PAGE = 8;
  const records = Array.isArray(appointments) ? appointments : [];
  const studentCount =
    typeof summary?.students === "number" ? summary.students : "—";
  const facultyCount =
    typeof summary?.faculty === "number" ? summary.faculty : "—";
  const [activeAccounts,setActiveAccounts]=useState(null);
  useEffect(()=>{let live=true;api("/admin/users").then(r=>{if(live)setActiveAccounts((r.users||[]).filter(a=>a.accountStatus!=="suspended").length);}).catch(()=>{});return()=>{live=false;};},[user?.id]);
  const adminName =
    [user?.firstName, user?.lastName].filter(Boolean).join(" ") ||
    user?.name ||
    "Administrator";

  const totals = useMemo(() => {
    const counts = Object.fromEntries(STATUS_NAMES.map((name) => [name, 0]));
    records.forEach((a) => {
      const s = normalizeStatus(a.status);
      if (s in counts) counts[s] += 1;
    });
    return counts;
  }, [records]);

  const faculties = useMemo(() => {
    const groups = new Map();
    records.forEach((a) => {
      const name = safeName(a.facultyName, "Unassigned faculty");
      if (!groups.has(name))
        groups.set(name, { name, total: 0, pending: 0, approved: 0, photo: a.studentProfilePhoto || "" });
      const group = groups.get(name);
      group.total++;
      if (!group.photo && a.studentProfilePhoto) group.photo = a.studentProfilePhoto;
      if (normalizeStatus(a.status) === "Pending") group.pending++;
      if (normalizeStatus(a.status) === "Approved") group.approved++;
    });
    return [...groups.values()].sort(
      (a, b) => b.total - a.total || a.name.localeCompare(b.name),
    );
  }, [records]);

  const students = useMemo(() => {
    const groups = new Map();
    records.forEach((a) => {
      const name = safeName(a.studentName, "Unknown student");
      if (!groups.has(name))
        groups.set(name, { name, total: 0, pending: 0, approved: 0, photo: a.studentProfilePhoto || "" });
      const group = groups.get(name);
      group.total++;
      if (!group.photo && a.studentProfilePhoto) group.photo = a.studentProfilePhoto;
      if (normalizeStatus(a.status) === "Pending") group.pending++;
      if (normalizeStatus(a.status) === "Approved") group.approved++;
    });
    return [...groups.values()].sort(
      (a, b) => b.total - a.total || a.name.localeCompare(b.name),
    );
  }, [records]);

  const weekly = useMemo(() => {
    const start = new Date();
    start.setHours(12, 0, 0, 0);
    return Array.from({ length: 7 }, (_, index) => {
      const day = new Date(start);
      day.setDate(start.getDate() + index);
      const key = dateKey(day);
      return {
        key,
        label: day.toLocaleDateString("en-PH", { weekday: "short" }),
        date: day.toLocaleDateString("en-PH", {
          month: "short",
          day: "numeric",
        }),
        count: records.filter((a) => String(a.date || "").slice(0, 10) === key)
          .length,
      };
    });
  }, [records]);

  const monthTrend = useMemo(() => Array.from({ length: 6 }, (_, index) => {
    const current = new Date();
    const month = new Date(current.getFullYear(), current.getMonth() - 5 + index, 1, 12);
    const key = `${month.getFullYear()}-${String(month.getMonth()+1).padStart(2,"0")}`;
    return { key, label: month.toLocaleDateString("en-PH", { month:"short" }), count: records.filter(a => String(a.date || "").slice(0,7) === key).length };
  }), [records]);
  const maxMonth = Math.max(1, ...monthTrend.map(m => m.count));
  const statusColors = { Pending:"#ff913f", Approved:"#63d6a7", Completed:"#b9abff", Declined:"#f68b9b", Cancelled:"#6bbef2", "No-show":"#a0a0a0" };
  const donutBackground = () => {
    let cursor = 0;
    const total = Math.max(1, records.length);
    const parts = STATUS_NAMES.map(status => {
      const begin = cursor;
      cursor += (totals[status] || 0) / total * 100 * donutProgress;
      return `${statusColors[status]} ${begin}% ${cursor}%`;
    });
    parts.push(`rgba(255,255,255,.10) ${cursor}% 100%`);
    return `conic-gradient(${parts.join(",")})`;
  };
  useEffect(() => {
    if (section !== "overview" || chartPlayed.current) return;
    chartPlayed.current = true;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) { setDonutProgress(1); return; }
    let handle = 0, started;
    const step = timestamp => {
      if (!started) started = timestamp;
      const portion = Math.min(1, (timestamp-started)/1400);
      setDonutProgress(1-Math.pow(1-portion,3));
      if (portion < 1) handle = requestAnimationFrame(step);
    };
    handle = requestAnimationFrame(step);
    return () => cancelAnimationFrame(handle);
  }, [section]);
  useEffect(() => {
    const update = () => {
      const key = hoveredNav || section;
      const current = Array.from(navRef.current?.querySelectorAll("[data-csd-item]") || []).find(el => el.getAttribute("data-csd-item") === key);
      if (current) setNavFollower({top:current.offsetTop,height:current.offsetHeight,ready:true});
    };
    const frame = requestAnimationFrame(update);
    window.addEventListener("resize", update);
    return () => { cancelAnimationFrame(frame); window.removeEventListener("resize", update); };
  }, [section, hoveredNav, railCollapsed, menuOpen]);

  const upcoming = useMemo(() => {
    const today = dateKey(new Date());
    return records
      .filter(
        (a) =>
          a.date &&
          String(a.date).slice(0, 10) >= today &&
          normalizeStatus(a.status) === "Approved",
      )
      .sort((a, b) =>
        `${a.date} ${a.time || ""}`.localeCompare(`${b.date} ${b.time || ""}`),
      )
      .slice(0, 5);
  }, [records]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const list = records.filter((a) => {
      if (statusFilter !== "All" && normalizeStatus(a.status) !== statusFilter)
        return false;
      if (
        facultyFilter !== "All" &&
        safeName(a.facultyName, "Unassigned faculty") !== facultyFilter
      )
        return false;
      if (dayFilter && String(a.date || "").slice(0, 10) !== dayFilter)
        return false;
      if (!needle) return true;
      return [a.studentName, a.facultyName, a.topic, a.notes, a.id].some((x) =>
        String(x ?? "")
          .toLowerCase()
          .includes(needle),
      );
    });
    list.sort((a, b) => {
      const da = `${a.date || ""} ${a.time || ""}`;
      const db = `${b.date || ""} ${b.time || ""}`;
      return sortOrder === "newest"
        ? db.localeCompare(da)
        : da.localeCompare(db);
    });
    return list;
  }, [records, query, statusFilter, facultyFilter, dayFilter, sortOrder]);

  useEffect(() => {
    setPage(1);
  }, [query, statusFilter, facultyFilter, dayFilter, sortOrder]);
  useEffect(() => {
    if (!selected) return;
    const onKeyDown = (event) => {
      if (event.key === "Escape") setSelected(null);
      if (event.key === "Tab") {
        const elements = document.querySelectorAll(
          ".ct-admin-dialog button:not([disabled]), .ct-admin-dialog a[href]",
        );
        if (!elements.length) return;
        const first = elements[0];
        const last = elements[elements.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKeyDown);
    closeRef.current?.focus();
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [selected]);

  const navigateTo = (next) => {
    setSection(next);
    setMenuOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const openPending = () => {
    setStatusFilter("Pending");
    setQuery("");
    setFacultyFilter("All");
    setDayFilter("");
    navigateTo("consultations");
  };
  const refreshData = async () => {
    if (typeof refresh !== "function" || refreshing) return;
    setRefreshing(true);
    try {
      await refresh();
    } finally {
      setRefreshing(false);
    }
  };
  const exportRecords = (data = filtered) => downloadCsv(data);
  const handleSignOut = async () => {
    if (typeof signOut !== "function" || signingOut) return;
    setSigningOut(true);
    setLocalError("");
    try {
      await signOut();
      navigate("/login", { replace: true });
    } catch (cause) {
      setLocalError(cause?.message || "Unable to sign out. Please try again.");
    } finally {
      setSigningOut(false);
    }
  };
  const percent = (n) =>
    records.length ? Math.round((n / records.length) * 100) : 0;
  const grandTotal = Math.max(1, ...weekly.map((w) => w.count));
  const pageCount = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const currentPage = Math.min(page, pageCount);
  const pageRecords = filtered.slice(
    (currentPage - 1) * PER_PAGE,
    currentPage * PER_PAGE,
  );
  const titleMap = {
    overview: [
      "Administrator workspace",
      "A clear view of consultation activity across your institution.",
    ],
    consultations: [
      "Consultation records",
      "Search, filter, and review the complete consultation history.",
    ],
    faculty: [
      "Faculty activity",
      "Consultation activity grouped by assigned faculty members.",
    ],
    students: [
      "Student activity",
      "See students represented in the consultation records.",
    ],
    reports: [
      "Reports & insights",
      "Export existing records and review consultation trends.",
    ],
    calendar: ["Institution Calendar", "Review consultations across the institution by date."],
    notifications: ["Notifications", "Stay informed about administrator account and system activity."],
    profile: ["Administrator profile", "Manage your ConsultTime administrator account."],
    accounts: ["User Management", "Create, verify, and manage student and faculty accounts."],
    academic: ["School Year & Semester", "Set the active term and preserve academic history."],
    audit: ["Activity Audit", "Review important account and administrative events."],
  };

  return (
    <div className="csd-app ct-admin-v36 ct-admin-root">
      {menuOpen && <button type="button" className="csd-mobile-scrim" aria-label="Close administrator navigation" onClick={() => setMenuOpen(false)} />}
      <aside className={`csd-sidebar csd-v28-sidebar${menuOpen ? " is-open" : ""}${railCollapsed ? " is-collapsed" : ""}`} aria-label="Administrator navigation">
        <div className="csd-sidebar-brand">
          <span className="csd-brand-mark csd-v29-brand-logo"><img src="/assets/consulttime-logo-transparent.png" alt="" /></span>
          <span className="csd-brand-name"><strong>Consult<span>Time</span></strong><small>ADMIN WORKSPACE</small></span>
          <button type="button" className="csd-rail-toggle" aria-label={railCollapsed ? "Expand sidebar" : "Collapse sidebar"} aria-expanded={!railCollapsed} onClick={() => { setHoveredNav(null); setRailCollapsed(v => !v); }}><SharedIcon name="chevron-right" size={18}/></button>
          <button type="button" className="csd-sidebar-close" aria-label="Close navigation" onClick={() => setMenuOpen(false)}><SharedIcon name="close" size={19}/></button>
        </div>
        <div className="csd-v28-account" title={`Signed in as ${adminName}`}>
          <span className="csd-user-avatar">{user?.profilePhoto ? <img src={user.profilePhoto} alt=""/> : initials(adminName)}</span>
          <span className="csd-v28-account-text"><strong className="csd-v29-name-gradient">{adminName}</strong><small>Administrator account</small></span>
          <SharedIcon name="shield" size={16}/>
        </div>
        <div className="csd-sidebar-label">WORKSPACE</div>
        <nav className="csd-nav csd-v28-nav" ref={navRef} aria-label="Administrator workspace sections" onMouseLeave={() => setHoveredNav(null)} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setHoveredNav(null); }}>
          <span className="csd-v28-nav-follower" aria-hidden="true" style={{ transform:`translate3d(0, ${navFollower.top}px, 0)`, height:navFollower.height, opacity:navFollower.ready ? 1 : 0 }}/>
          {NAVIGATION.map(item => <button key={item.id} type="button" data-csd-item={item.id} title={railCollapsed ? item.label : undefined} className={`csd-nav-link${section === item.id ? " is-active" : ""}`} aria-label={item.label} aria-current={section === item.id ? "page" : undefined} onMouseEnter={() => setHoveredNav(item.id)} onFocus={() => setHoveredNav(item.id)} onClick={() => navigateTo(item.id)}>
            <Icon name={item.icon} size={19}/><span className="csd-v28-nav-text">{item.label}{item.id === "notifications" && unreadNotifications > 0 && <span className="csd-v34-nav-badge">{unreadNotifications > 99 ? "99+" : unreadNotifications}</span>}</span>
          </button>)}
        </nav>
        <div className="csd-sidebar-bottom">
          <a href="/" className="csd-back-link"><SharedIcon name="arrow-right" size={17}/><span>Back to website</span></a>
          <button type="button" className="csd-logout" onClick={handleSignOut} disabled={signingOut}><SharedIcon name="lock" size={17}/><span>{signingOut ? "Signing out…" : "Sign out"}</span></button>
        </div>
      </aside>
      <div className="csd-workspace csd-v28-workspace ct-admin-main">
        <div className="csd-v28-mobile-top" aria-label="Mobile administrator navigation">
          <button className="csd-menu-btn" type="button" onClick={() => setMenuOpen(true)} aria-label="Open navigation"><SharedIcon name="menu" size={21}/></button>
          <span className="csd-v29-mobile-wordmark"><img src="/assets/consulttime-logo-transparent.png" alt="" />Consult<span>Time</span></span>
          <button className="csd-v28-mobile-profile" type="button" onClick={() => navigateTo("profile")} aria-label="My profile">{user?.profilePhoto ? <img src={user.profilePhoto} alt=""/> : initials(adminName)}</button>
        </div>
        <div className="csd-v29-topbar" role="search" aria-label="Search consultation records">
          <div className="csd-v29-search-wrap" onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setSearchOpen(false); }}>
            <SharedIcon name="search" size={19}/>
            <input type="search" value={query} aria-label="Search students, faculty and consultation topics" placeholder="Search student, faculty, consultation topic..." onFocus={() => setSearchOpen(true)} onChange={event => { setQuery(event.target.value); setSearchOpen(true); }} onKeyDown={event => { if (event.key === "Escape") setSearchOpen(false); if (event.key === "Enter") { event.preventDefault(); setSearchOpen(false); navigateTo("consultations"); } }}/>
            <span className="csd-v29-search-hint">ADMIN RECORDS</span>
            {searchOpen && query.trim() && <div className="csd-v29-search-results" role="listbox" aria-label="Matching consultation records">
              <div className="csd-v29-search-caption">MATCHING RECORDS <span>{filtered.length}</span></div>
              {filtered.slice(0,6).length ? filtered.slice(0,6).map(item => <button type="button" role="option" aria-selected="false" className="csd-v29-search-result" key={item.id} onClick={() => { setSelected(item); setSearchOpen(false); }}><span className="csd-v29-search-avatar">{String(item.studentName || "S").charAt(0).toUpperCase()}</span><span><strong className="csd-v29-name-gradient">{item.studentName || "Student"}</strong><small>{item.facultyName || "Faculty"} · {item.topic || "Consultation"}</small></span><SharedIcon name="arrow-up-right" size={16}/></button>) : <div className="csd-v29-search-empty">No matching consultations.</div>}
            </div>}
          </div>
        </div>
        <div className="csd-main ct-admin-content" id="admin-main-content">
          <div className="ct-admin-page-intro">
            <div>
              <span className="ct-admin-kicker">
                <span className="ct-admin-kicker-line" /> CONSULTTIME /
                MANAGEMENT
              </span>
              <h1>{titleMap[section][0]}</h1>
              <p>{titleMap[section][1]}</p>
            </div>
            <div className="ct-admin-page-actions">
              {section === "consultations" || section === "reports" ? (
                <button
                  className="ct-admin-button ct-admin-button--light"
                  type="button"
                  onClick={() => exportRecords()}
                >
                  <Icon name="download" size={18} />
                  Export CSV
                </button>
              ) : null}
              <button
                className="ct-admin-button ct-admin-button--primary"
                type="button"
                onClick={refreshData}
                disabled={refreshing || busy}
              >
                <Icon name="refresh" size={18} />
                {refreshing ? "Refreshing..." : "Refresh data"}
              </button>
            </div>
          </div>
          {(error || localError) && (
            <div
              className="ct-admin-notice ct-admin-notice--error"
              role="alert"
            >
              <Icon name="alert" size={19} />
              <span>{error || localError}</span>
            </div>
          )}
          {message && (
            <div
              className="ct-admin-notice ct-admin-notice--info"
              role="status"
            >
              <Icon name="check" size={19} />
              <span>{message}</span>
            </div>
          )}

          {section === "overview" && (
            <>
              <div className="ct-admin-welcome">
                <div className="ct-admin-welcome-copy">
                  <div className="ct-admin-welcome-overline">
                    <span /> ADMINISTRATOR WORKSPACE
                  </div>
                  <h2>
                    Good day, {safeName(user?.firstName, "Administrator")}.
                  </h2>
                  <p>
                    Monitor consultation requests, track faculty activity, and
                    keep your institution informed—all in one place.
                  </p>
                  <button
                    type="button"
                    onClick={() => navigateTo("consultations")}
                    className="ct-admin-welcome-link"
                  >
                    View all consultations <Icon name="arrow" size={17} />
                  </button>
                </div>
                <div className="ct-admin-welcome-art" aria-hidden="true">
                  <div className="ct-admin-art-circle ct-admin-art-circle--one" />
                  <div className="ct-admin-art-circle ct-admin-art-circle--two" />
                  <div className="ct-admin-art-card">
                    <Icon name="chart" size={29} />
                    <span className="ct-admin-art-line" />
                    <span className="ct-admin-art-line ct-admin-art-line--short" />
                  </div>
                </div>
              </div>
              <div className="ct-admin-section-topline">
                <h2>At a glance</h2>
                <span>Live data from ConsultTime</span>
              </div>
              <div className="ct-admin-stat-grid ct-admin-stat-grid--three ct-admin-v36-top-stats">
                <StatCard icon="shield" eyebrow="Active accounts" value={activeAccounts ?? "—"} detail="Not suspended" tone="red" onClick={() => navigateTo("accounts")} />
                <StatCard icon="users" eyebrow="Registered students" value={studentCount} detail="From live admin summary" tone="blue" onClick={() => navigateTo("students")} />
                <StatCard icon="building" eyebrow="Registered faculty" value={facultyCount} detail="From live admin summary" tone="amber" onClick={() => navigateTo("faculty")} />
                <StatCard icon="file" eyebrow="Total consultations" value={records.length.toLocaleString("en-PH")} detail="View all consultation records" tone="red" onClick={() => navigateTo("consultations")} />
              </div>
              <AdminMetrics appointments={appointments} summary={summary}/>
              <div className="ct-admin-insights-grid">
                <section className="ct-admin-panel ct-admin-chart-panel">
                  <PanelHeading eyebrow="CONSULTATION ACTIVITY" title="Six-month activity" description="Consultations by scheduled month from actual records." />
                  <div className="ct-admin-bar-chart ct-admin-v36-month-bars" role="img" aria-label={`Six-month activity: ${monthTrend.map(m => `${m.label}: ${m.count}`).join(", ")}`}>
                    {monthTrend.map(month => <div className="ct-admin-bar-column" tabIndex={0} key={month.key} aria-label={`${month.label}: ${month.count} consultations`}>
                      <span className="ct-admin-bar-number">{month.count}</span>
                      <div className="ct-admin-bar-track"><div className={`ct-admin-bar${month.count ? " has-data" : ""}`} style={{ height:`${month.count ? Math.max(10,month.count/maxMonth*100) : 3}%` }}/></div>
                      <span className="ct-admin-bar-label">{month.label}</span>
                      <div className="ct-admin-v36-bar-tooltip" role="tooltip"><strong>{month.label}</strong><span>{countText(month.count,"consultation")}</span></div>
                    </div>)}
                  </div>
                </section>
                <section className="ct-admin-panel ct-admin-distribution-panel">
                  <PanelHeading
                    eyebrow="APPOINTMENT HEALTH"
                    title="Status breakdown"
                    description="Distribution of all consultation requests."
                  />
                  <div className="ct-admin-donut-area">
                    <div className="ct-admin-donut" style={{ background: records.length ? donutBackground() : "rgba(255,255,255,.1)" }} role="img" aria-label={`Consultation statuses: ${STATUS_NAMES.map(status => `${status}: ${totals[status]}`).join(", ")}`}>
                      <div className="ct-admin-donut-center">
                        <strong>{records.length}</strong>
                        <span>Total</span>
                      </div>
                    </div>
                  </div>
                  <div className="ct-admin-legend">
                    {STATUS_NAMES.map((status) => (
                      <div key={status}>
                        <span
                          className={`ct-admin-legend-dot ct-admin-legend-dot--${COLOUR_CLASSES[status]}`}
                        />
                        <span>{status}</span>
                        <strong>{totals[status]}</strong>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
              <div className="ct-admin-overview-bottom">
                <section className="ct-admin-panel ct-admin-upcoming-panel">
                  <PanelHeading
                    eyebrow="UPCOMING"
                    title="Approved consultations"
                    description="The next scheduled appointments."
                    action={
                      <button
                        type="button"
                        className="ct-admin-text-action"
                        onClick={() => navigateTo("consultations")}
                      >
                        View all <Icon name="arrow" size={16} />
                      </button>
                    }
                  />
                  {upcoming.length ? (
                    <RecordTable
                      records={upcoming}
                      onInspect={setSelected}
                      compact
                    />
                  ) : (
                    <EmptyState
                      title="No upcoming approved consultations"
                      description="Approved appointments with future dates will appear here."
                    />
                  )}
                </section>
                <section className="ct-admin-panel ct-admin-activity-panel">
                  <PanelHeading
                    eyebrow="FACULTY LOAD"
                    title="Most active faculty"
                    description="Based on records currently available."
                  />
                  {faculties.length ? (
                    <div className="ct-admin-ranking">
                      {faculties.slice(0, 5).map((faculty, index) => (
                        <div
                          key={faculty.name}
                          className="ct-admin-ranking-row"
                        >
                          <span className="ct-admin-rank">
                            {String(index + 1).padStart(2, "0")}
                          </span>
                          <Avatar name={faculty.name} small />
                          <div className="ct-admin-rank-copy">
                            <strong>{faculty.name}</strong>
                            <span className="ct-admin-progress-track">
                              <span
                                style={{
                                  width: `${Math.round((100 * faculty.total) / faculties[0].total)}%`,
                                }}
                              />
                            </span>
                          </div>
                          <strong className="ct-admin-rank-total">
                            {faculty.total}
                          </strong>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <EmptyState
                      icon="users"
                      title="No faculty activity yet"
                      description="Faculty activity will appear after consultation records are created."
                    />
                  )}
                </section>
              </div>
            </>
          )}

          {section === "consultations" && (
            <>
              <div className="ct-admin-stat-grid ct-admin-stat-grid--compact">
                <StatCard
                  icon="file"
                  eyebrow="All records"
                  value={records.length}
                  detail="Total consultations"
                  tone="red"
                />
                <StatCard
                  icon="clock"
                  eyebrow="Pending"
                  value={totals.Pending}
                  detail="Awaiting faculty review"
                  tone="amber"
                />
                <StatCard
                  icon="check"
                  eyebrow="Approved"
                  value={totals.Approved}
                  detail="Accepted requests"
                  tone="green"
                />
                <StatCard
                  icon="filter"
                  eyebrow="Filtered result"
                  value={filtered.length}
                  detail="Matches current filters"
                  tone="blue"
                />
              </div>
              <section className="ct-admin-panel ct-admin-records-panel">
                <PanelHeading
                  eyebrow="RECORD DIRECTORY"
                  title="All consultation records"
                  description={`${countText(filtered.length, "matching record")} · Read-only administrator access`}
                />
                <div className="ct-admin-filter-bar">
                  <label className="ct-admin-search">
                    <Icon name="search" size={18} />
                    <span className="ct-admin-visually-hidden">
                      Search consultations
                    </span>
                    <input
                      type="search"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Search student, faculty, topic..."
                    />
                  </label>
                  <label className="ct-admin-select-label">
                    <span className="ct-admin-visually-hidden">
                      Filter by status
                    </span>
                    <select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                    >
                      <option value="All">All statuses</option>
                      {STATUS_NAMES.map((status) => (
                        <option key={status} value={status}>
                          {status}
                        </option>
                      ))}
                    </select>
                    <Icon name="down" size={16} />
                  </label>
                  <label className="ct-admin-select-label">
                    <span className="ct-admin-visually-hidden">
                      Filter by faculty
                    </span>
                    <select
                      value={facultyFilter}
                      onChange={(e) => setFacultyFilter(e.target.value)}
                    >
                      <option value="All">All faculty</option>
                      {faculties.map((f) => (
                        <option key={f.name} value={f.name}>
                          {f.name}
                        </option>
                      ))}
                    </select>
                    <Icon name="down" size={16} />
                  </label>
                  <label className="ct-admin-date-label">
                    <span className="ct-admin-visually-hidden">
                      Filter by scheduled date
                    </span>
                    <input
                      type="date"
                      aria-label="Filter by scheduled date"
                      value={dayFilter}
                      onChange={(e) => setDayFilter(e.target.value)}
                    />
                  </label>
                  <label className="ct-admin-select-label ct-admin-sort">
                    <span className="ct-admin-visually-hidden">
                      Sort records
                    </span>
                    <select
                      value={sortOrder}
                      onChange={(e) => setSortOrder(e.target.value)}
                    >
                      <option value="newest">Latest dates first</option>
                      <option value="oldest">Earliest dates first</option>
                    </select>
                    <Icon name="down" size={16} />
                  </label>
                </div>
                {(query ||
                  statusFilter !== "All" ||
                  facultyFilter !== "All" ||
                  dayFilter) && (
                  <div className="ct-admin-active-filters">
                    <span>
                      <Icon name="filter" size={15} /> Filters applied
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setQuery("");
                        setStatusFilter("All");
                        setFacultyFilter("All");
                        setDayFilter("");
                      }}
                    >
                      Clear all
                    </button>
                  </div>
                )}
                {pageRecords.length ? (
                  <RecordTable records={pageRecords} onInspect={setSelected} />
                ) : (
                  <EmptyState
                    icon="search"
                    title="No matching consultations"
                    description="Try another search, change your filters, or refresh your data."
                  />
                )}
                {filtered.length > 0 && (
                  <div className="ct-admin-table-footer">
                    <span>
                      Showing {(currentPage - 1) * PER_PAGE + 1}–
                      {Math.min(currentPage * PER_PAGE, filtered.length)} of{" "}
                      {filtered.length} records
                    </span>
                    <div className="ct-admin-pagination">
                      <button
                        type="button"
                        onClick={() => setPage((n) => Math.max(1, n - 1))}
                        disabled={currentPage === 1}
                      >
                        Previous
                      </button>
                      <span>
                        {currentPage} / {pageCount}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setPage((n) => Math.min(pageCount, n + 1))
                        }
                        disabled={currentPage === pageCount}
                      >
                        Next
                      </button>
                    </div>
                  </div>
                )}
              </section>
            </>
          )}

          {section === "calendar" && (
            <div className="ct-admin-v36-calendar-layout">
              <section className="ct-admin-panel ct-admin-v36-calendar">
                <div className="ct-admin-v36-calendar-head">
                  <div><span className="ct-admin-eyebrow">INSTITUTION SCHEDULE</span><h2>{calendarMonth.toLocaleDateString("en-PH", { month:"long", year:"numeric" })}</h2><p>Select a day to review its consultation records.</p></div>
                  <div className="ct-admin-v36-calendar-controls">
                    <button type="button" aria-label="Previous month" onClick={() => setCalendarMonth(m => new Date(m.getFullYear(),m.getMonth()-1,1))}>‹</button>
                    <button type="button" onClick={() => { const d=new Date();setCalendarMonth(new Date(d.getFullYear(),d.getMonth(),1));setCalendarDay(dateKey(d)); }}>Today</button>
                    <button type="button" aria-label="Next month" onClick={() => setCalendarMonth(m => new Date(m.getFullYear(),m.getMonth()+1,1))}>›</button>
                  </div>
                </div>
                <div className="ct-admin-v36-calendar-grid" aria-label="Monthly appointment calendar">
                  {["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map(day => <span key={day} className="ct-admin-v36-weekday">{day}</span>)}
                  {Array.from({length:new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(),1).getDay()},(_,i)=><span aria-hidden="true" key={`pad-${i}`} />)}
                  {Array.from({length:new Date(calendarMonth.getFullYear(),calendarMonth.getMonth()+1,0).getDate()},(_,i)=>{
                    const value=dateKey(new Date(calendarMonth.getFullYear(),calendarMonth.getMonth(),i+1));
                    const count=records.filter(r=>String(r.date||"").slice(0,10)===value).length;
                    return <button type="button" key={value} onClick={()=>setCalendarDay(value)} className={`${value===calendarDay?"is-selected":""}${value===dateKey(new Date())?" is-today":""}`} aria-pressed={value===calendarDay} aria-label={`${formatDate(value)}: ${count} consultations`}><strong>{i+1}</strong>{count>0&&<span>{count}</span>}</button>;
                  })}
                </div>
              </section>
              <section className="ct-admin-panel ct-admin-v36-calendar-details">
                <PanelHeading eyebrow="SELECTED DAY" title={formatDate(calendarDay)} description={`${countText(records.filter(a=>String(a.date||"").slice(0,10)===calendarDay).length,"consultation")} scheduled`} />
                {records.some(a=>String(a.date||"").slice(0,10)===calendarDay) ? <RecordTable records={records.filter(a=>String(a.date||"").slice(0,10)===calendarDay)} onInspect={setSelected} compact /> : <EmptyState title="No consultations on this date" description="Choose another day to review scheduled records." />}
              </section>
            </div>
          )}

          {section === "faculty" && (
            <>
              <div className="ct-admin-stat-grid ct-admin-stat-grid--three">
                <StatCard
                  icon="building"
                  eyebrow="Registered faculty"
                  value={facultyCount}
                  detail="From admin summary API"
                  tone="blue"
                />
                <StatCard
                  icon="users"
                  eyebrow="Faculty in records"
                  value={faculties.length}
                  detail="Distinct names in consultations"
                  tone="red"
                />
                <StatCard
                  icon="file"
                  eyebrow="Consultations"
                  value={records.length}
                  detail="Across all listed faculty"
                  tone="green"
                />
              </div>
              <section className="ct-admin-panel ct-admin-directory-panel">
                <PanelHeading
                  eyebrow="ACTIVITY DIRECTORY"
                  title="Consultation activity by faculty"
                  description="Counts reflect existing consultation records, not individual faculty profiles."
                />
                {faculties.length ? (
                  <div className="ct-admin-directory-list">
                    {faculties.map((f) => (
                      <div className="ct-admin-directory-row" key={f.name}>
                        <Avatar name={f.name} />
                        <div className="ct-admin-directory-copy">
                          <strong>{f.name}</strong>
                          <small>{countText(f.total, "consultation")}</small>
                        </div>
                        <div className="ct-admin-directory-metrics">
                          <span>
                            <b>{f.pending}</b> Pending
                          </span>
                          <span>
                            <b>{f.approved}</b> Approved
                          </span>
                        </div>
                        <button
                          className="ct-admin-directory-action"
                          type="button"
                          onClick={() => {
                            setFacultyFilter(f.name);
                            setStatusFilter("All");
                            navigateTo("consultations");
                          }}
                        >
                          View records <Icon name="arrow" size={16} />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <EmptyState
                    icon="users"
                    title="No faculty records yet"
                    description="Faculty activity will appear when consultations are recorded."
                  />
                )}
              </section>
            </>
          )}

          {section === "students" && (
            <>
              <div className="ct-admin-stat-grid ct-admin-stat-grid--three">
                <StatCard
                  icon="graduation"
                  eyebrow="Registered students"
                  value={studentCount}
                  detail="From admin summary API"
                  tone="blue"
                />
                <StatCard
                  icon="users"
                  eyebrow="Students in records"
                  value={students.length}
                  detail="Distinct student names"
                  tone="red"
                />
                <StatCard
                  icon="file"
                  eyebrow="Consultations"
                  value={records.length}
                  detail="Total appointment records"
                  tone="green"
                />
              </div>
              <section className="ct-admin-panel ct-admin-directory-panel">
                <PanelHeading
                  eyebrow="ACTIVITY DIRECTORY"
                  title="Student consultation activity"
                  description="Only students appearing in the current appointment records are listed."
                />
                {students.length ? (
                  <div className="ct-admin-directory-list">
                    {students.map((s) => (
                      <div className="ct-admin-directory-row" key={s.name}>
                        <Avatar name={s.name} photo={s.photo} />
                        <div className="ct-admin-directory-copy">
                          <strong>{s.name}</strong>
                          <small>{countText(s.total, "consultation")}</small>
                        </div>
                        <div className="ct-admin-directory-metrics">
                          <span>
                            <b>{s.pending}</b> Pending
                          </span>
                          <span>
                            <b>{s.approved}</b> Approved
                          </span>
                        </div>
                        <button
                          className="ct-admin-directory-action"
                          type="button"
                          onClick={() => {
                            setQuery(s.name);
                            setFacultyFilter("All");
                            setStatusFilter("All");
                            navigateTo("consultations");
                          }}
                        >
                          View records <Icon name="arrow" size={16} />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <EmptyState
                    icon="graduation"
                    title="No student activity yet"
                    description="Student activity will appear when consultations are recorded."
                  />
                )}
              </section>
            </>
          )}

          {section === "reports" && (
            <>
              <ConsultationReport appointments={appointments} admin/>
              <div className="ct-admin-report-hero">
                <span className="ct-admin-report-hero-icon">
                  <Icon name="file" size={25} />
                </span>
                <div>
                  <h2>Consultation report</h2>
                  <p>
                    Download the records currently available to your
                    administrator account. Search and filters from the
                    Consultations section will also apply to the CSV export.
                  </p>
                </div>
                <button
                  type="button"
                  className="ct-admin-button ct-admin-button--primary"
                  onClick={() => exportRecords()}
                >
                  <Icon name="download" size={18} />
                  Download CSV
                </button>
              </div>
              <div className="ct-admin-stat-grid ct-admin-stat-grid--compact">
                <StatCard
                  icon="file"
                  eyebrow="Total requests"
                  value={records.length}
                  detail="All statuses"
                  tone="red"
                />
                <StatCard
                  icon="clock"
                  eyebrow="Pending"
                  value={totals.Pending}
                  detail={`${percent(totals.Pending)}% of total`}
                  tone="amber"
                />
                <StatCard
                  icon="check"
                  eyebrow="Approved"
                  value={totals.Approved}
                  detail={`${percent(totals.Approved)}% of total`}
                  tone="green"
                />
                <StatCard
                  icon="users"
                  eyebrow="Active faculty"
                  value={faculties.length}
                  detail="Listed in records"
                  tone="blue"
                />
              </div>
              <div className="ct-admin-insights-grid">
                <section className="ct-admin-panel">
                  <PanelHeading
                    eyebrow="STATUS ANALYSIS"
                    title="Consultation outcomes"
                    description="Percentage of consultation records in each status."
                  />
                  <div className="ct-admin-outcome-list">
                    {STATUS_NAMES.map((status) => (
                      <div className="ct-admin-outcome" key={status}>
                        <div>
                          <span>{status}</span>
                          <strong>
                            {totals[status]}{" "}
                            <small>({percent(totals[status])}%)</small>
                          </strong>
                        </div>
                        <div className="ct-admin-outcome-track">
                          <span
                            className={`ct-admin-outcome-fill ct-admin-outcome-fill--${COLOUR_CLASSES[status]}`}
                            style={{ width: `${percent(totals[status])}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
                <section className="ct-admin-panel">
                  <PanelHeading
                    eyebrow="SCHEDULE SNAPSHOT"
                    title="Next 7 days"
                    description="Scheduled consultations, regardless of status."
                  />
                  <div className="ct-admin-week-list">
                    {weekly.map((w) => (
                      <div className="ct-admin-week-row" key={w.key}>
                        <span>{w.date}</span>
                        <div>
                          <i
                            style={{
                              width: `${Math.max(2, (w.count / grandTotal) * 100)}%`,
                            }}
                          />
                        </div>
                        <strong>{w.count}</strong>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
              <p className="ct-admin-report-disclaimer">
                <Icon name="shield" size={17} />
                Reports include appointment details. Store exports securely and
                share only with authorized personnel.
              </p>
            </>
          )}

          {section === "notifications" && <StudentNotificationsV31 notifications={notifications} busy={notifBusy} loading={notifLoading} error={notifError} soundEnabled={soundEnabled} onSoundChange={setSoundEnabled} onAction={notificationAction} onReadAll={readAllNotifications} onRefresh={loadNotifications} onOpen={item => {
            if (item.entityType === "profile") navigateTo("profile");
            else if (item.entityType === "appointment" || item.entityType === "consultation") navigateTo("consultations");
            else if (item.entityType === "message") navigateTo("overview");
          }} />}

          {section==="accounts" && <Departments/>}
          {["accounts","academic","audit"].includes(section) && <AdminGovernanceV38 key={section} view={section} />}
          {section === "profile" && <AdminProfileV36 user={user} appointments={records} />}

          <footer className="ct-admin-footer">
            <span>
              © {new Date().getFullYear()} ConsultTime · Administration
            </span>
            <span>Western Mindanao State University</span>
          </footer>
        </div>
      </div>
      {selected && (
        <div
          className="ct-admin-dialog-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setSelected(null);
          }}
        >
          <section
            className="ct-admin-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ct-admin-detail-title"
          >
            <header>
              <div>
                <span className="ct-admin-eyebrow">CONSULTATION RECORD</span>
                <h2 id="ct-admin-detail-title">Appointment details</h2>
              </div>
              <button
                ref={closeRef}
                type="button"
                aria-label="Close appointment details"
                className="ct-admin-dialog-close"
                onClick={() => setSelected(null)}
              >
                <Icon name="close" size={21} />
              </button>
            </header>
            <div className="ct-admin-dialog-body">
              <div className="ct-admin-dialog-status">
                <span>Status</span>
                <StatusBadge value={selected.status} />
              </div>
              <dl>
                <div>
                  <dt>Student</dt>
                  <dd>{safeName(selected.studentName)}</dd>
                </div>
                <div>
                  <dt>Faculty</dt>
                  <dd>{safeName(selected.facultyName)}</dd>
                </div>
                <div>
                  <dt>Scheduled date</dt>
                  <dd>{formatDate(selected.date)}</dd>
                </div>
                <div>
                  <dt>Scheduled time</dt>
                  <dd>{safeName(selected.time, "Not available")}</dd>
                </div>
                <div>
                  <dt>Topic</dt>
                  <dd>{safeName(selected.topic, "Not specified")}</dd>
                </div>
                <div>
                  <dt>Additional notes</dt>
                  <dd className="ct-admin-dialog-notes">
                    {safeName(selected.notes, "No additional notes")}
                  </dd>
                </div>
              </dl>
            </div>
            <footer>
              <span>
                <Icon name="shield" size={17} /> Read-only record
              </span>
              <button
                className="ct-admin-button ct-admin-button--primary"
                type="button"
                onClick={() => setSelected(null)}
              >
                Close
              </button>
            </footer>
          </section>
        </div>
      )}
    </div>
  );
}