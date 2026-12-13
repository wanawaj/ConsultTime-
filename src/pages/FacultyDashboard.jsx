import {ConsultationRecords,ConsultationReport,sessionStarted} from "../components/ConsultationToolsV50.jsx";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../services/api.js";
import MessageCenter from "../components/MessageCenter.jsx";
import { GlassSelect } from "../components/FacultyGlassControls.jsx";
import { StudentGlassDatePickerV31 as DatePicker } from "../components/StudentGlassPickersV31.jsx";
import Icon from "../components/Icon.jsx";
import StudentNotificationsV31 from "../components/StudentNotificationsV31.jsx";
import FacultyProfileV35 from "../components/FacultyProfileV35.jsx";
import FacultyAvailabilityV37 from "../components/FacultyAvailabilityV37.jsx";
import FacultyStudentDetailsV37 from "../components/FacultyStudentDetailsV37.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import "../styles/faculty-dashboard.css";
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
import "../styles/consulttime-faculty-v35.css";
import "../styles/consulttime-faculty-v37.css";
import "../styles/consulttime-faculty-v48.css";

// The faculty workspace consumes the same appointments and status callback as
// PortalPage. No duplicate bookings or unimplemented mutation endpoints.
const navigation = [
  { key: "overview", label: "Overview", icon: "layout-dashboard" },
  { key: "requests", label: "Consultation Requests", icon: "inbox" },
  { key: "schedule", label: "My Calendar", icon: "calendar" },
  { key: "availability", label: "Availability", icon: "clock" },
  { key: "notifications", label: "Notifications", icon: "bell" },
  { key: "messages", label: "Student Messages", icon: "message-square" },
  { key: "profile", label: "My Profile", icon: "user" },
];

function Glyph({ name, size = 19, strokeWidth = 1.85 }) {
  const paths = {
    grid: (
      <>
        <rect x="3" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="3" width="7" height="7" rx="1.5" />
        <rect x="3" y="14" width="7" height="7" rx="1.5" />
        <rect x="14" y="14" width="7" height="7" rx="1.5" />
      </>
    ),
    inbox: (
      <>
        <rect x="3" y="4" width="18" height="16" rx="2" />
        <path d="M3 14h5l2 3h4l2-3h5" />
      </>
    ),
    calendar: (
      <>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M7 3v4M17 3v4M3 10h18" />
      </>
    ),
    clock: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </>
    ),
    mail: (
      <>
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <path d="m3 7 9 6 9-6" />
      </>
    ),
    user: (
      <>
        <circle cx="12" cy="8" r="4" />
        <path d="M4.5 21a7.5 7.5 0 0 1 15 0" />
      </>
    ),
    logout: (
      <>
        <path d="M9 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h4" />
        <path d="m15 16 4-4-4-4M19 12H9" />
      </>
    ),
    arrow: (
      <>
        <path d="M5 12h14m-6-6 6 6-6 6" />
      </>
    ),
    chevronLeft: <path d="m15 18-6-6 6-6" />,
    chevronRight: <path d="m9 18 6-6-6-6" />,
    search: (
      <>
        <circle cx="10.5" cy="10.5" r="6.5" />
        <path d="m16 16 5 5" />
      </>
    ),
    check: <path d="m4 12 5 5L20 6" />,
    close: <path d="M18 6 6 18M6 6l12 12" />,
    menu: <path d="M4 6h16M4 12h16M4 18h16" />,
    refresh: (
      <>
        <path d="M20 7v5h-5M4 17v-5h5" />
        <path d="M5.8 9A7 7 0 0 1 18 6.5L20 12M4 12l2 5.5A7 7 0 0 0 18.2 15" />
      </>
    ),
    alert: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 8v5m0 3h.01" />
      </>
    ),
    info: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 11v6m0-10h.01" />
      </>
    ),
    spark: (
      <>
        <path d="m12 2 2.4 6.6L21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4L12 2ZM19 18v4M17 20h4" />
      </>
    ),
    shield: (
      <>
        <path d="m12 2 8 4v6c0 5-3.5 8-8 10-4.5-2-8-5-8-10V6l8-4Z" />
        <path d="m8 12 3 3 5-6" />
      </>
    ),
  };
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name] || paths.grid}
    </svg>
  );
}

const pad = (value) => String(value).padStart(2, "0");
const isoLocal = (date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const todayISO = () => isoLocal(new Date());
const dateNice = (
  value,
  opts = { month: "short", day: "numeric", year: "numeric" },
) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ""))) return "Date not set";
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("en-PH", opts);
};
const timeNice = (value) => {
  const matched = /^(\d{1,2}):(\d{2})/.exec(String(value || ""));
  if (!matched) return value || "Time not set";
  const hour = Number(matched[1]);
  return `${hour % 12 || 12}:${matched[2]} ${hour < 12 ? "AM" : "PM"}`;
};
const fullName = (user) =>
  [user?.firstName, user?.lastName].filter(Boolean).join(" ") ||
  "Faculty member";
const initials = (user) =>
  `${String(user?.firstName || "F")[0]}${String(user?.lastName || "")[0]}`.toUpperCase();
const statusKey = (status) =>
  String(status || "Unknown")
    .toLowerCase()
    .replace(/[^a-z]/g, "");
const dateSort = (a, b) =>
  `${a.date || ""} ${a.time || ""}`.localeCompare(
    `${b.date || ""} ${b.time || ""}`,
  );

function StatusPill({ status }) {
  return (
    <span
      className={`ct-faculty-status ct-faculty-status--${statusKey(status)}`}
    >
      {status || "Unknown"}
    </span>
  );
}

function EmptyState({ icon = "calendar", title, details }) {
  return (
    <div className="ct-faculty-empty">
      <div className="ct-faculty-empty-icon">
        <Glyph name={icon} size={23} />
      </div>
      <strong>{title}</strong>
      <p>{details}</p>
    </div>
  );
}

function StatCard({ title, value, subtitle, icon, accent = false }) {
  return (
    <div
      className={`ct-faculty-stat${accent ? " ct-faculty-stat--accent" : ""}`}
    >
      <div className="ct-faculty-stat-top">
        <span>{title}</span>
        <div className="ct-faculty-stat-icon">
          <Glyph name={icon} size={18} />
        </div>
      </div>
      <strong>{value}</strong>
      <small>{subtitle}</small>
    </div>
  );
}

function AppointmentTable({
  records,
  busy,
  onApprove,
  onDecline,
  onComplete,
  onNoShow,
  onSelect,
  emptyTitle = "No consultations found",
  emptyDetails = "No records match this view.",
}) {
  if (!records.length)
    return <EmptyState icon="inbox" title={emptyTitle} details={emptyDetails} />;
  return (
    <div className="ct-faculty-table-scroll">
      <table className="ct-faculty-table">
        <thead>
          <tr>
            <th>Student</th>
            <th>Appointment</th>
            <th>Consultation topic</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {records.map((item) => {
            const pending = item.status === "Pending";
            const approved = item.status === "Approved";
            return (
              <tr key={item.id}>
                <td>
                  <button type="button" className="ct-faculty-student-trigger" onClick={() => onSelect?.(item)}>
                    <span className="ct-faculty-mini-avatar" aria-hidden="true">
                      {item.studentProfilePhoto ? <img src={item.studentProfilePhoto} alt="" className="csd-v33-faculty-student-photo" /> : String(item.studentName || "S").slice(0, 1).toUpperCase()}
                    </span>
                    <span className="ct-faculty-student-cell">
                      <strong>{item.studentName || "Student"}</strong>
                      <small>Open student profile</small>
                    </span>
                  </button>
                </td>
                <td>
                  <strong className="ct-faculty-date-cell">{dateNice(item.date)}</strong>
                  <small>{timeNice(item.time)}</small>
                </td>
                <td>
                  <span className="ct-faculty-topic">{item.topic || "Consultation"}</span>
                  {item.notes && <small title={item.notes}>{item.notes}</small>}
                </td>
                <td><StatusPill status={item.status} /></td>
                <td>
                  <div className="ct-faculty-table-actions ct-faculty-table-actions--stack">
                    <button type="button" className="ct-faculty-action-view" onClick={() => onSelect?.(item)}>View details</button>
                    {pending && (
                      <>
                        <button disabled={busy} className="ct-faculty-action-approve" type="button" onClick={() => onApprove(item)}>
                          <Glyph name="check" size={15} /> Accept
                        </button>
                        <button disabled={busy} className="ct-faculty-action-decline" type="button" onClick={() => onDecline(item)}>
                          Decline
                        </button>
                      </>
                    )}
                    {approved && (<>
                      <button type="button" className="ct-faculty-action-approve" disabled={busy||!sessionStarted(item)} onClick={() => onComplete(item)}>
                        <Glyph name="check" size={15} /> Mark completed
                      </button><button type="button" className="ct-faculty-action-decline" disabled={busy||!sessionStarted(item)} onClick={()=>onNoShow(item)}>No-show</button><button type="button" className="ct-faculty-action-approve" onClick={()=>onSelect?.(item)}>Meeting / notes</button>
                    </>)}
                    {!pending && !approved && <span className="ct-faculty-muted">No further actions</span>}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

const requestStatuses = ["All", "Pending", "Approved", "Completed", "Declined", "Cancelled", "No-show"];
const statusOptions = requestStatuses.map(v=>({value:v,label:v==="All"?"All statuses":v}));
const sortOptions = [{value:"upcoming",label:"Earliest first"},{value:"latest",label:"Latest first"}];
const shiftDate=(key,days)=>{const d=new Date(`${key}T12:00:00`);d.setDate(d.getDate()+days);return isoLocal(d);};
function AnimatedNumber({value,suffix=""}) {
  const [shown,setShown]=useState(0);
  useEffect(()=>{if(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches){setShown(value);return;}let frame, start;const tick=t=>{start??=t;const f=Math.min(1,(t-start)/850);setShown(Math.round(value*(1-(1-f)**3)));if(f<1)frame=requestAnimationFrame(tick);};frame=requestAnimationFrame(tick);return()=>cancelAnimationFrame(frame);},[value]);
  return <strong aria-label={`${value}${suffix}`}>{shown}{suffix}</strong>;
}
function CalendarView({appointments, selectedDay, setSelectedDay, month, setMonth, availableSlots, slotsLoading, slotsError, onEdit, onSelect, onRefresh}) {
  const [view,setView]=useState("month"), [filter,setFilter]=useState("All"), [showSlots,setShowSlots]=useState(true);
  const year=month.getFullYear(), monthNumber=month.getMonth();
  const selectedDate=new Date(`${selectedDay}T12:00:00`);
  const first=view==="week"?new Date(selectedDate):new Date(year,monthNumber,1,12);
  first.setDate(first.getDate()-((first.getDay()+6)%7));
  const cells=Array.from({length:view==="week"?7:42},(_,i)=>{const d=new Date(first);d.setDate(d.getDate()+i);return d;});
  const grouped=useMemo(()=>{const map=new Map();for(const item of appointments){if(filter!=="All"&&item.status!==filter)continue;map.set(item.date,[...(map.get(item.date)||[]),item]);}return map;},[appointments,filter]);
  const occupied=useMemo(()=>new Set(appointments.filter(a=>["Pending","Approved"].includes(a.status)).map(a=>`${a.date} ${a.time}`)),[appointments]);
  const free=useMemo(()=>{const map=new Map();for(const slot of availableSlots){if(occupied.has(`${slot.date} ${slot.time}`))continue;map.set(slot.date,[...(map.get(slot.date)||[]),slot]);}return map;},[availableSlots,occupied]);
  const dayAppointments=[...(grouped.get(selectedDay)||[])].sort(dateSort), daySlots=[...(free.get(selectedDay)||[])].sort(dateSort);
  const selectDay=key=>{setSelectedDay(key);const d=new Date(`${key}T12:00:00`);setMonth(new Date(d.getFullYear(),d.getMonth(),1));};
  const move=direction=>{if(view==="week"){selectDay(shiftDate(selectedDay,direction*7));return;}const target=new Date(year,monthNumber+direction,1,12);const last=new Date(target.getFullYear(),target.getMonth()+1,0).getDate();target.setDate(Math.min(selectedDate.getDate(),last));selectDay(isoLocal(target));};
  return <div className="ct-faculty-calendar-layout ct48-calendar">
    <section className="ct-faculty-panel ct-faculty-calendar-panel" aria-label="Appointment calendar">
      <div className="ct-faculty-calendar-toolbar"><div><span className="ct-faculty-section-overline">YOUR SCHEDULE</span><h2>{view==="week"?`${dateNice(isoLocal(first),{month:"short",day:"numeric"})} – ${dateNice(isoLocal(cells[6]))}`:month.toLocaleDateString("en-PH",{month:"long",year:"numeric"})}</h2></div>
        <div className="ct-faculty-calendar-controls"><button type="button" onClick={()=>selectDay(todayISO())}>Today</button><button type="button" aria-label={`Previous ${view}`} onClick={()=>move(-1)}><Glyph name="chevronLeft"/></button><button type="button" aria-label={`Next ${view}`} onClick={()=>move(1)}><Glyph name="chevronRight"/></button></div></div>
      <div className="ct48-calendar-tools"><div className="ct48-segments" role="group" aria-label="Calendar view">{["month","week"].map(v=><button key={v} type="button" aria-pressed={view===v} onClick={()=>setView(v)}>{v==="month"?"Month":"Week"}</button>)}</div><DatePicker label="Jump to date" value={selectedDay} onChange={selectDay}/><GlassSelect label="Status" value={filter} options={statusOptions} onChange={setFilter}/><label className="ct48-show-slots"><input type="checkbox" checked={showSlots} onChange={e=>setShowSlots(e.target.checked)}/> Show open slots</label></div>
      <div className="ct-faculty-calendar-grid" role="group" aria-label="Choose a date">{["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].map(d=><div className="ct-faculty-weekday" key={d}>{d}</div>)}
      {cells.map(day=>{const key=isoLocal(day), items=grouped.get(key)||[], n=showSlots?(free.get(key)||[]).length:0, selected=key===selectedDay;return <button key={key} type="button" className={`ct-faculty-day${view==="month"&&day.getMonth()!==monthNumber?" is-outside":""}${selected?" is-selected":""}${key===todayISO()?" is-today":""}`} aria-pressed={selected} aria-label={`${dateNice(key,{dateStyle:"full"})}, ${items.length} consultations, ${n} open slots shown`} onClick={()=>selectDay(key)}><span>{day.getDate()}</span><span className="ct48-day-dots">{["Pending","Approved","Completed","Declined","Cancelled","No-show"].filter(st=>items.some(a=>a.status===st)).map(st=><i key={st} className={`ct48-dot ${st.toLowerCase()}`}/>)}</span>{items.length>0&&<small>{items.length} consult{items.length!==1?"s":""}</small>}{n>0&&<small className="ct48-open-count">{n} open</small>}</button>;})}</div>
      <div className="ct48-legend">{["Pending","Approved","Completed","Declined","Cancelled","No-show","Open"].map(v=><span key={v}><i className={`ct48-dot ${v.toLowerCase()}`}/>{v}</span>)}</div>
    </section>
    <section className="ct-faculty-panel ct-faculty-day-panel"><div className="ct-faculty-panel-heading"><div><span className="ct-faculty-section-overline">SELECTED DAY</span><h2>{dateNice(selectedDay,{weekday:"long",month:"short",day:"numeric"})}</h2><p>{dayAppointments.length} matching consultations</p></div><div className="ct-faculty-calendar-controls"><button type="button" aria-label="Previous day" onClick={()=>selectDay(shiftDate(selectedDay,-1))}>‹</button><button type="button" aria-label="Next day" onClick={()=>selectDay(shiftDate(selectedDay,1))}>›</button></div></div>
      {dayAppointments.length?<div className="ct-faculty-timeline">{dayAppointments.map(item=><div className="ct-faculty-timeline-item" key={item.id}><div className="ct-faculty-timeline-time">{timeNice(item.time)}</div><div className="ct-faculty-timeline-detail"><button type="button" className="ct-v37-student-link" onClick={()=>onSelect(item)}>{item.studentName||"Student"} <Icon name="arrow-up-right" size={13}/></button><p>{item.topic||"Consultation"}</p><StatusPill status={item.status}/></div></div>)}</div>:<EmptyState title="No matching consultations" details="Choose another date or change the status filter."/>}
      <div className="ct48-availability-card"><div className="ct48-availability-heading"><strong>Available consultation times</strong><button className="ct48-small" type="button" onClick={onRefresh}>Refresh</button></div>{slotsLoading?<p>Loading availability…</p>:slotsError?<p role="alert">{slotsError}</p>:showSlots?(daySlots.length?<div className="ct48-time-chips">{daySlots.map(slot=><span key={slot.time}>{timeNice(slot.time)}</span>)}</div>:<p>No open slots on this day.</p>):<p>Open slots are hidden by your calendar preference.</p>}<button type="button" className="ct-v37-primary" onClick={()=>onEdit(selectedDay)}><Icon name="calendar-plus" size={16}/> Manage availability</button><small>Open the schedule editor to add or remove times, then save.</small></div>
    </section>
  </div>;
}

export default function FacultyDashboard({
  user,
  appointments = [],
  busy,
  message,
  error,
  changeStatus,
  refresh,
}) {
  const [messageOpenSignal,setMessageOpenSignal] = useState(0);
  const [composeSignal,setComposeSignal] = useState(0);
  const [composeRecipient,setComposeRecipient] = useState("");
  const [selectedStudent,setSelectedStudent] = useState(null);
  const [selectedRequest,setSelectedRequest] = useState(null);
  const [confirmStatus,setConfirmStatus] = useState(null);

  const { signOut } = useAuth();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("overview");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All");
  const [sort, setSort] = useState("upcoming");
  const [declineItem, setDeclineItem] = useState(null);
  const [selectedDay, setSelectedDay] = useState(todayISO);
  const [month, setMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [availableSlots, setAvailableSlots] = useState([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [slotsError, setSlotsError] = useState("");
  const [slotsReload, setSlotsReload] = useState(0);
  const [signOutError, setSignOutError] = useState("");
  // Match the Student V34 sidebar behavior, while keeping faculty actions.
  const [railCollapsed, setRailCollapsed] = useState(false);
  const [hoveredNav, setHoveredNav] = useState(null);
  const [navFollower, setNavFollower] = useState({ top: 0, height: 44, ready: false });
  const navRef = useRef(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [donutProgress, setDonutProgress] = useState(0);
  const [editDate,setEditDate]=useState("");
  const [notifications, setNotifications] = useState([]);
  const [notifError, setNotifError] = useState("");
  const [notifLoading, setNotifLoading] = useState(true);
  const [notifBusy, setNotifBusy] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(() => localStorage.getItem("ct-notification-sound") !== "off");
  const lastIds = useRef(null);
  const soundOn = useRef(soundEnabled);
  useEffect(() => { soundOn.current = soundEnabled; localStorage.setItem("ct-notification-sound", soundEnabled ? "on" : "off"); }, [soundEnabled]);
  function playNotificationSound() {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      if (ctx.state === "suspended") { ctx.close(); return; }
      [0, 0.12].forEach((delay, index) => {
        const osc = ctx.createOscillator(), gain = ctx.createGain();
        osc.type = "sine"; osc.frequency.value = index ? 660 : 520;
        gain.gain.setValueAtTime(0.0001, ctx.currentTime + delay);
        gain.gain.exponentialRampToValueAtTime(0.024, ctx.currentTime + delay + 0.018);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + delay + 0.11);
        osc.connect(gain); gain.connect(ctx.destination);
        osc.start(ctx.currentTime + delay); osc.stop(ctx.currentTime + delay + 0.12);
      });
      setTimeout(() => ctx.close().catch(() => {}), 600);
    } catch { /* Browser might require user interaction first. */ }
  }
  async function loadNotifications() {
    try {
      const result = await api("/notifications");
      const next = Array.isArray(result.notifications) ? result.notifications : [];
      const ids = new Set(next.map(item => item.id));
      if (lastIds.current && next.some(item => !lastIds.current.has(item.id)) && soundOn.current) playNotificationSound();
      lastIds.current = ids; setNotifications(next); setNotifError("");
    } catch (cause) { setNotifError(cause.message || "Could not load notifications."); }
    finally { setNotifLoading(false); }
  }
  useEffect(() => {
    lastIds.current = null; setNotifLoading(true);
    loadNotifications();
    const timer = setInterval(loadNotifications, 18000);
    return () => clearInterval(timer);
  }, [user?.id]);
  async function notificationAction(id, action) {
    setNotifBusy(true);
    try { await api(`/notifications/${encodeURIComponent(id)}`, { method: "PATCH", body: { action } }); await loadNotifications(); }
    catch (cause) { setNotifError(cause.message || "Could not update notification."); }
    finally { setNotifBusy(false); }
  }
  async function readAllNotifications() {
    setNotifBusy(true);
    try { await api("/notifications/read-all", { method: "POST" }); await loadNotifications(); }
    catch (cause) { setNotifError(cause.message || "Could not mark notifications as read."); }
    finally { setNotifBusy(false); }
  }
  const unreadNotifications = notifications.filter(item => !item.readAt && !item.archivedAt).length;
  const searchMatches = useMemo(() => {
    const search = query.trim().toLowerCase();
    if (!search) return [];
    return appointments.filter(item =>
      [item.studentName, item.topic, item.notes, item.date].some(value =>
        String(value || "").toLowerCase().includes(search)
      )
    ).slice(0, 6);
  }, [appointments, query]);
  const statusLabels = ["Pending", "Approved", "Completed", "Declined", "Cancelled", "No-show"];
  const statusColors = ["#ff913f", "#63d6a7", "#b9abff", "#f68b9b", "#6bbef2", "#a0a0a0"];
  const statusCounts = statusLabels.map(status => appointments.filter(item => item.status === status).length);
  const statusTotal = Math.max(1, statusCounts.reduce((sum, count) => sum + count, 0));
  const monthlyTrend = Array.from({ length: 6 }, (_, i) => {
    const now = new Date();
    const date = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1, 12);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    return { key, label: date.toLocaleDateString("en-PH", { month: "short" }), count: appointments.filter(item => String(item.date || "").slice(0, 7) === key).length };
  });
  const maxMonth = Math.max(1, ...monthlyTrend.map(item => item.count));
  const gradientStops = () => {
    const visibleFraction = donutProgress * 100;
    let cursor = 0;
    const stops = statusCounts.map((count, i) => {
      const start = cursor;
      cursor += count / statusTotal * visibleFraction;
      return `${statusColors[i]} ${start}% ${cursor}%`;
    });
    stops.push(`rgba(255,255,255,.10) ${cursor}% 100%`);
    return `conic-gradient(${stops.join(", ")})`;
  };
  useEffect(() => {
    if (activeTab !== "overview") return;
    setDonutProgress(0);
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) { setDonutProgress(1); return; }
    let frame = 0, started;
    const tick = timestamp => {
      if (!started) started = timestamp;
      const fraction = Math.min(1, (timestamp - started) / 1400);
      setDonutProgress(1 - Math.pow(1 - fraction, 3));
      if (fraction < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [activeTab]);
  useEffect(() => {
    const reposition = () => {
      const selected = hoveredNav || activeTab;
      const item = Array.from(navRef.current?.querySelectorAll("[data-csd-item]") || [])
        .find(element => element.getAttribute("data-csd-item") === selected);
      if (item) setNavFollower({ top: item.offsetTop, height: item.offsetHeight, ready: true });
    };
    const raf = requestAnimationFrame(reposition);
    window.addEventListener("resize", reposition);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", reposition); };
  }, [activeTab, hoveredNav, railCollapsed, mobileOpen]);

  const pending = useMemo(
    () => appointments.filter((a) => a.status === "Pending"),
    [appointments],
  );
  const approved = useMemo(
    () => appointments.filter((a) => a.status === "Approved"),
    [appointments],
  );
  const declined = useMemo(
    () => appointments.filter((a) => a.status === "Declined"),
    [appointments],
  );
  const upcoming = useMemo(
    () =>
      appointments
        .filter(
          (a) =>
            a.date >= todayISO() && ["Pending", "Approved"].includes(a.status),
        )
        .sort(dateSort),
    [appointments],
  );
  const visible = useMemo(() => {
    const search = query.trim().toLowerCase();
    return appointments
      .filter(
        (item) =>
          (filter === "All" || item.status === filter) &&
          (!search ||
            [item.studentName, item.topic, item.notes, item.date].some(
              (value) =>
                String(value || "")
                  .toLowerCase()
                  .includes(search),
            )),
      )
      .sort((a, b) => (sort === "upcoming" ? dateSort(a, b) : dateSort(b, a)));
  }, [appointments, query, filter, sort]);

  useEffect(() => {
    if (activeTab !== "schedule" || !user?.id) return;
    let active = true;
    setSlotsLoading(true);
    setSlotsError("");
    api("/faculty/availability")
      .then((result) => {
        if (active)
          setAvailableSlots(Array.isArray(result.slots) ? result.slots.filter(slot=>!(result.booked||[]).some(b=>b.date===slot.date&&b.time===slot.time)) : []);
      })
      .catch((cause) => {
        if (active)
          setSlotsError(cause.message || "Availability cannot be loaded.");
      })
      .finally(() => {
        if (active) setSlotsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [activeTab, user?.id, slotsReload]);

  useEffect(() => {
    if(activeTab !== "messages") return;
    setMessageOpenSignal(n=>n+1);

  },[activeTab]);
  const chooseTab = (key) => {
    setActiveTab(key);
    setMobileOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const openRequests = (status = "All") => {
    setFilter(status);
    chooseTab("requests");
  };
  const openStudent = (item, withRequest = false) => {
    if (!item?.studentId) return;
    setSelectedStudent(item.studentId);
    setSelectedRequest(withRequest ? item : null);
  };
  const openMessage = (student) => {
    setSelectedStudent(null);
    setSelectedRequest(null);
    setComposeRecipient(student?.email || "");
    setComposeSignal(n => n + 1);
    setMessageOpenSignal(n => n + 1);
  };
  const requestStatus = (item,status) => {
    if (!item) return;
    if ((status === "Approved" || status === "Declined") && item.status !== "Pending") return;
    if (["Completed","No-show"].includes(status) && (item.status !== "Approved" || !sessionStarted(item))) return;
    setConfirmStatus({item,status,reason:""});
  };
  const approve = item => requestStatus(item,"Approved");
  const complete = item => requestStatus(item,"Completed");
  const askDecline = item => requestStatus(item,"Declined");
  const confirmDecline = async () => {
    const item = declineItem;
    setDeclineItem(null);
    if (item) await changeStatus(item.id, "Declined");
  };
  const exit = async () => {
    setSignOutError("");
    try {
      await signOut();
      navigate("/login", { replace: true });
    } catch (cause) {
      setSignOutError(cause.message || "Could not sign out. Please retry.");
    }
  };

  return (
    <div className="csd-app ct-faculty-v35">
      {mobileOpen && <button type="button" className="csd-mobile-scrim" aria-label="Close faculty navigation" onClick={() => setMobileOpen(false)} />}
      <aside className={`csd-sidebar csd-v28-sidebar${mobileOpen ? " is-open" : ""}${railCollapsed ? " is-collapsed" : ""}`} aria-label="Faculty portal navigation">
        <div className="csd-sidebar-brand">
          <span className="csd-brand-mark csd-v29-brand-logo"><img src="/assets/consulttime-logo-transparent.png" alt="" /></span>
          <span className="csd-brand-name"><strong>Consult<span>Time</span></strong><small>FACULTY WORKSPACE</small></span>
          <button type="button" className="csd-rail-toggle" aria-label={railCollapsed ? "Expand sidebar" : "Collapse sidebar"} aria-expanded={!railCollapsed} onClick={() => { setHoveredNav(null); setRailCollapsed(value => !value); }}><Icon name="chevron-right" size={18}/></button>
          <button type="button" className="csd-sidebar-close" onClick={() => setMobileOpen(false)} aria-label="Close navigation"><Icon name="close" size={20}/></button>
        </div>
        <div className="csd-v28-account" title={`Signed in as ${fullName(user)}`}>
          <span className="csd-user-avatar">{user.profilePhoto ? <img src={user.profilePhoto} alt="" /> : initials(user)}</span>
          <span className="csd-v28-account-text"><strong className="csd-v29-name-gradient">{fullName(user)}</strong><small>{user?.position||"Faculty member"}</small></span><Icon name="graduation" size={15}/>
        </div>
        <div className="csd-sidebar-label">WORKSPACE</div>
        <nav className="csd-nav csd-v28-nav" ref={navRef} aria-label="Faculty dashboard sections" onMouseLeave={() => setHoveredNav(null)} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setHoveredNav(null); }}>
          <span className="csd-v28-nav-follower" aria-hidden="true" style={{ transform: `translate3d(0, ${navFollower.top}px, 0)`, height: navFollower.height, opacity: navFollower.ready ? 1 : 0 }} />
          {navigation.map(({key, label, icon}) => <button type="button" key={key} data-csd-item={key} title={railCollapsed ? label : undefined} className={`csd-nav-link${activeTab === key ? " is-active" : ""}`} onMouseEnter={() => setHoveredNav(key)} onFocus={() => setHoveredNav(key)} onClick={() => chooseTab(key)} aria-label={label} aria-current={activeTab === key ? "page" : undefined}>
            <Icon name={icon} size={19} /><span className="csd-v28-nav-text">{label}
            {key === "requests" && pending.length > 0 && <span className="csd-v34-nav-badge">{pending.length > 99 ? "99+" : pending.length}</span>}
            {key === "notifications" && unreadNotifications > 0 && <span className="csd-v34-nav-badge">{unreadNotifications > 99 ? "99+" : unreadNotifications}</span>}
            </span>
          </button>)}
        </nav>
        <div className="csd-sidebar-bottom">
          <Link to="/" className="csd-back-link" aria-label="Back to website"><Icon name="arrow-right" size={17} /><span>Back to website</span></Link>
          <button type="button" className="csd-logout" onClick={exit}><Icon name="lock" size={17} /><span>Sign out</span></button>
        </div>
      </aside>
      <div className="csd-workspace csd-v28-workspace">
        <div className="csd-v28-mobile-top" aria-label="Mobile faculty navigation">
          <button type="button" className="csd-menu-btn" onClick={() => setMobileOpen(true)} aria-label="Open navigation"><Icon name="menu" size={21}/></button>
          <span className="csd-v29-mobile-wordmark"><img src="/assets/consulttime-logo-transparent.png" alt="" />Consult<span>Time</span></span>
          <button type="button" className="csd-v28-mobile-profile" onClick={() => chooseTab("profile")} aria-label="My profile">{user.profilePhoto ? <img src={user.profilePhoto} alt="" /> : initials(user)}</button>
        </div>
        <div className="csd-v29-topbar" role="search" aria-label="Search student consultations">
          <div className="csd-v29-search-wrap" onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setSearchOpen(false); }}>
            <Icon name="search" size={19} />
            <input type="search" aria-label="Search student name or consultation topic" value={query} placeholder="Search student name, consultation topic..." onFocus={() => setSearchOpen(true)} onChange={event => { setQuery(event.target.value); setSearchOpen(true); }} onKeyDown={event => { if (event.key === "Escape") setSearchOpen(false); if (event.key === "Enter") { event.preventDefault(); setSearchOpen(false); chooseTab("requests"); } }} />
            <span className="csd-v29-search-hint">STUDENT CONSULTATIONS</span>
            {searchOpen && query.trim() && <div className="csd-v29-search-results" role="listbox" aria-label="Matching student consultations">
              <div className="csd-v29-search-caption">MATCHING REQUESTS <span>{searchMatches.length}{searchMatches.length === 6 ? "+" : ""}</span></div>
              {searchMatches.length ? searchMatches.map(item => <button type="button" role="option" aria-selected="false" className="csd-v29-search-result" key={item.id} onClick={() => { setSearchOpen(false); setQuery(""); if(item.studentId)openStudent(item); else {setFilter("All");chooseTab("requests");} }}>
                <span className="csd-v29-search-avatar">{String(item.studentName || "S").charAt(0).toUpperCase()}</span>
                <span><strong className="csd-v29-name-gradient">{item.studentName || "Student"}</strong><small>{item.topic || "Consultation"} · {dateNice(item.date)}</small></span><Icon name="arrow-up-right" size={17} />
              </button>) : <div className="csd-v29-search-empty">No matching consultations.</div>}
            </div>}
          </div>
        </div>
        <div className="csd-main ct-faculty-content" id="faculty-main-content" key={activeTab}>
          {signOutError && (
            <p
              className="ct-faculty-alert ct-faculty-alert--error"
              role="alert"
            >
              <Glyph name="alert" />
              {signOutError}
            </p>
          )}
          {message && (
            <p
              className="ct-faculty-alert ct-faculty-alert--success"
              role="status"
            >
              <Glyph name="check" />
              {message}
            </p>
          )}
          {error && (
            <p
              className="ct-faculty-alert ct-faculty-alert--error"
              role="alert"
            >
              <Glyph name="alert" />
              {error}
            </p>
          )}

          {activeTab === "overview" && (
            <>
              <div className="csd-welcome-row">
                <div><span className="csd-kicker">FACULTY DASHBOARD</span>
                  <h1>Good to see you, <span className="csd-v29-name-gradient">{user.firstName || "Faculty"}</span><span className="csd-wave">.</span></h1>
                  <p>Here's what's happening with your student consultations.</p>
                </div>
                <button type="button" className="csd-quiet-button" onClick={refresh} disabled={busy}><Icon name="refresh-cw" size={16} /> Refresh</button>
              </div>
              <section className="ct-v37-kpi-grid" aria-label="Live faculty consultation indicators">
                <div className="ct-v37-kpi"><span className="ct-v37-kpi-icon"><Icon name="calendar-check" size={22}/></span><small>Total consultations</small><AnimatedNumber value={appointments.length}/><em>All requests assigned to you</em></div>
                <div className="ct-v37-kpi"><span className="ct-v37-kpi-icon"><Icon name="clock" size={22}/></span><small>Awaiting decisions</small><AnimatedNumber value={pending.length}/><em>Need your review</em></div>
                <div className="ct-v37-kpi"><span className="ct-v37-kpi-icon"><Icon name="check-circle" size={22}/></span><small>Acceptance rate</small><AnimatedNumber value={appointments.length?Math.round(100*appointments.filter(a=>["Approved","Completed"].includes(a.status)).length/appointments.length):0} suffix="%"/><em>Approved and completed</em></div>
                <div className="ct-v37-kpi"><span className="ct-v37-kpi-icon"><Icon name="trending-up" size={22}/></span><small>Completed consultations</small><AnimatedNumber value={appointments.filter(a=>a.status==="Completed").length}/><em>{upcoming.length} upcoming appointments</em></div>
              </section>
              <section className="csd-v29-analytics" aria-label="Faculty consultation analytics">
                <div className="csd-surface csd-v29-analytics-panel">
                  <div className="csd-section-title"><div><span className="csd-kicker">ACTIVITY INSIGHTS</span><h2>Requests at a glance</h2><p>Student consultations grouped by current status.</p></div></div>
                  <div className="csd-v29-chart-body">
                    <div className="csd-v29-donut csd-v32-donut" style={{ background: gradientStops() }} role="img" aria-label={`Consultation statuses: ${statusLabels.map((label, i) => `${label} ${statusCounts[i]}`).join(", ")}`}>
                      <span><AnimatedNumber value={appointments.length}/><small>Total requests</small></span>
                    </div>
                    <div className="csd-v29-chart-legend">
                      {statusLabels.map((label, i) => <button type="button" className="csd-v29-legend-item" key={label} onClick={() => openRequests(label)}>
                        <i style={{ backgroundColor: statusColors[i] }} /><span>{label}</span><strong>{statusCounts[i]}</strong><Icon name="arrow-right" size={14} />
                      </button>)}
                    </div>
                  </div>
                </div>
                <div className="csd-surface csd-v29-analytics-panel csd-v29-trend-panel">
                  <div className="csd-section-title"><div><span className="csd-kicker">YOUR CONSISTENCY</span><h2>Six-month activity</h2><p>Consultations by scheduled month, from actual records.</p></div></div>
                  <div className="csd-v29-bars" role="img" aria-label="Six-month faculty consultation activity">
                    {monthlyTrend.map((month,index) => {
                      const matches = appointments.filter(item => String(item.date || "").slice(0, 7) === month.key);
                      const students = [...new Map(matches.map(item => [String(item.studentId || item.studentName), { name: item.studentName || "Student", count: matches.filter(row => String(row.studentId || row.studentName) === String(item.studentId || item.studentName)).length }])).values()];
                      return <div key={month.key} className="csd-v29-bar-column csd-v32-bar-column" style={{"--ct48-delay":`${index*85}ms`}} tabIndex={0} aria-label={`${month.label}: ${month.count} consultations`}>
                        <strong>{month.count}</strong><span className="csd-v29-bar-track"><span style={{ height: `${month.count ? month.count / maxMonth * 100 : 0}%` }} /></span><small>{month.label}</small>
                        <div className="csd-v32-bar-bubble" role="tooltip"><b>{month.label} · {month.count} requests</b>
                          {students.length ? students.slice(0, 4).map(student => <div className="csd-v32-hover-faculty" key={student.name}><span>{student.name.split(" ").map(word => word[0]).slice(0, 2).join("").toUpperCase()}</span><strong>{student.name}</strong><small>{student.count}</small></div>) : <p>No consultations this month</p>}
                        </div>
                      </div>;
                    })}
                  </div>
                  <button type="button" className="csd-v29-chart-link" onClick={() => openRequests("All")}>View all consultation requests <Icon name="arrow-right" size={16} /></button>
                </div>
              </section>
              <div className="ct-faculty-overview-grid">
                <section className="ct-faculty-panel">
                  <div className="ct-faculty-panel-heading">
                    <div>
                      <span className="ct-faculty-section-overline">
                        ACTION REQUIRED
                      </span>
                      <h2>Pending consultation requests</h2>
                      <p>Review new student appointment requests.</p>
                    </div>
                    <button
                      className="ct-faculty-text-button"
                      type="button"
                      onClick={() => openRequests("Pending")}
                    >
                      View all <Glyph name="arrow" size={16} />
                    </button>
                  </div>
                  <div className="ct-faculty-overview-table">
                    <AppointmentTable
                      records={pending.slice(0, 4)}
                      busy={busy}
                      onApprove={approve}
                      onDecline={askDecline}
                      onComplete={complete} onNoShow={item=>requestStatus(item,"No-show")}
                      onSelect={item=>openStudent(item,true)}
                      emptyTitle="You're all caught up"
                      emptyDetails="There are no pending consultations to review right now."
                    />
                  </div>
                </section>
                <section className="ct-faculty-panel ct-faculty-upcoming-panel">
                  <div className="ct-faculty-panel-heading">
                    <div>
                      <span className="ct-faculty-section-overline">
                        COMING UP
                      </span>
                      <h2>Upcoming schedule</h2>
                      <p>Your next consultation appointments.</p>
                    </div>
                    <button
                      className="ct-faculty-icon-button"
                      type="button"
                      aria-label="Open calendar"
                      onClick={() => chooseTab("schedule")}
                    >
                      <Glyph name="calendar" />
                    </button>
                  </div>
                  {upcoming.length ? (
                    <div className="ct-faculty-upcoming-list">
                      {upcoming.slice(0, 4).map((item) => (
                        <div className="ct-faculty-upcoming-item" key={item.id}>
                          <div className="ct-faculty-upcoming-date">
                            <strong>
                              {dateNice(item.date, { day: "numeric" })}
                            </strong>
                            <span>
                              {dateNice(item.date, { month: "short" })}
                            </span>
                          </div>
                          <div className="ct-faculty-upcoming-info">
                            <button className="ct-v37-student-link" type="button" onClick={()=>openStudent(item,true)}>{item.studentName||"Student"} <Icon name="arrow-up-right" size={13}/></button>
                            <span>
                              {timeNice(item.time)} ·{" "}
                              {item.topic || "Consultation"}
                            </span>
                            <StatusPill status={item.status} />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <EmptyState
                      title="Nothing scheduled yet"
                      details="Your upcoming student consultations will appear here."
                    />
                  )}
                </section>
              </div>
            </>
          )}

          {activeTab === "requests" && (
            <>
              <div className="ct-faculty-page-title">
                <div>
                  <span className="ct-faculty-section-overline">
                    CONSULTATION MANAGEMENT
                  </span>
                  <h1>Student consultation requests</h1>
                  <p>
                    Search, review, approve or decline appointments from your
                    students.
                  </p>
                </div>
                <button
                  className="ct-faculty-outline-button"
                  type="button"
                  onClick={() => refresh()}
                  disabled={busy}
                >
                  <Glyph name="refresh" size={17} /> Refresh
                </button>
              </div>
              <section className="ct-faculty-panel ct-faculty-requests-panel">
                <div className="ct-faculty-request-toolbar">
                  <div className="ct-faculty-search">
                    <Glyph name="search" size={19} />
                    <input
                      type="search"
                      aria-label="Search consultation requests"
                      placeholder="Search student or consultation topic..."
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                    />
                  </div>
                  <div className="ct48-request-filters"><GlassSelect label="Status" value={filter} options={statusOptions} onChange={setFilter}/><GlassSelect label="Sort" value={sort} options={sortOptions} onChange={setSort}/><button type="button" className="ct48-small" onClick={()=>{setQuery("");setFilter("All");setSort("upcoming");}}>Reset</button></div>
                </div>
                <div className="ct-faculty-request-summary">
                  Showing {visible.length} of {appointments.length} consultation
                  requests
                </div>
                <AppointmentTable
                  records={visible}
                  busy={busy}
                  onApprove={approve}
                  onDecline={askDecline}
                      onComplete={complete} onNoShow={item=>requestStatus(item,"No-show")}
                  onSelect={item=>openStudent(item,true)}
                  emptyTitle="No requests match"
                  emptyDetails="Try changing your search or status filter."
                />
              </section>
            </>
          )}

          {activeTab === "schedule" && (
            <>
              <div className="ct-faculty-page-title">
                <div>
                  <span className="ct-faculty-section-overline">
                    PLAN YOUR WEEK
                  </span>
                  <h1>My consultation calendar</h1>
                  <p>
                    Review upcoming and previous consultation dates in one
                    place.
                  </p>
                </div>
              </div>
              <CalendarView
                appointments={appointments}
                month={month}
                setMonth={setMonth}
                selectedDay={selectedDay}
                setSelectedDay={setSelectedDay}
                availableSlots={availableSlots} slotsLoading={slotsLoading} slotsError={slotsError}
                onSelect={item=>openStudent(item,true)} onEdit={day=>{setEditDate(day);chooseTab("availability");}} onRefresh={()=>{setSlotsReload(n=>n+1);refresh();}}
              />
            </>
          )}

          {activeTab === "requests" && <><ConsultationRecords appointments={appointments} role="faculty" refresh={refresh}/><ConsultationReport appointments={appointments}/></>}
          {activeTab === "availability" && <FacultyAvailabilityV37 initialDate={editDate} onSaved={()=>{setSlotsReload(n=>n+1);refresh();}}/>}

          {activeTab === "messages" && <section className="ct-faculty-panel ct-v37-message-page">
            <span className="ct-faculty-section-overline">PRIVATE COMMUNICATION</span><h1>Student messages<span className="csd-wave">.</span></h1>
            <p>Your conversations now open in the same movable and resizable message window as the Student Dashboard. Drag the orange header to move, or resize from the bottom-right corner.</p>
            <button type="button" className="ct-v37-primary" onClick={()=>setMessageOpenSignal(n=>n+1)}><Icon name="message-square" size={18}/> Open messaging window</button>
            <div className="ct-v37-message-highlights"><div><Icon name="shield" size={19}/><strong>Private by default</strong><small>Only the sender and recipient can access each message.</small></div><div><Icon name="message-circle" size={19}/><strong>Reply in one place</strong><small>View threads, attach files and send consultation updates.</small></div></div>
          </section>}

          {activeTab === "notifications" && (
            <StudentNotificationsV31 notifications={notifications} busy={notifBusy} soundEnabled={soundEnabled}
              onSoundChange={setSoundEnabled} onAction={notificationAction} onReadAll={readAllNotifications}
              onRefresh={loadNotifications} loading={notifLoading} error={notifError}
              onOpen={item => {
                if (item.entityType === "message") { chooseTab("messages"); setMessageOpenSignal(v => v + 1); }
                else if (item.entityType === "profile") chooseTab("profile");
                else if (item.entityType === "schedule") chooseTab("availability");
                else if (item.entityType === "appointment" || item.entityType === "consultation") chooseTab("requests");
              }} />
          )}
          {activeTab === "profile" && <FacultyProfileV35 user={user} appointments={appointments} />}
        </div>
      </div>
      <MessageCenter user={user} faculty={[]} hideLauncher openSignal={messageOpenSignal} composeSignal={composeSignal} composeRecipientEmail={composeRecipient} />
      {selectedStudent && <FacultyStudentDetailsV37 studentId={selectedStudent} appointment={appointments.find(a=>a.id===selectedRequest?.id)||selectedRequest} refresh={refresh} busy={busy} onClose={()=>{setSelectedStudent(null);setSelectedRequest(null);}} onMessage={openMessage} onStatus={(item,status)=>{setSelectedStudent(null);setSelectedRequest(null);requestStatus(item,status);}}/>}
      {confirmStatus&&<div className="ct-v37-modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setConfirmStatus(null);}}><section className="ct-v37-confirm" role="alertdialog" aria-modal="true" aria-label="Confirm consultation status">
        <span className="ct-v37-confirm-icon"><Icon name="alert-circle" size={25}/></span>
        <h2>{confirmStatus.status==="Completed"?"Mark this consultation completed?":confirmStatus.status==="No-show"?"Mark this consultation as no-show?":`${confirmStatus.status==="Approved"?"Accept":"Decline"} this request?`}</h2>
        <p>Update <strong>{confirmStatus.item.studentName||"student"}</strong>'s consultation to <strong>{confirmStatus.status}</strong>? They will receive a notification.</p>
        <label className="ct51-reason">Decision reason {(["Approved","Declined"].includes(confirmStatus.status)?"(required)":"(optional)")}<textarea placeholder="Add a short reason or note…" maxLength={500} value={confirmStatus.reason||""} onChange={e=>setConfirmStatus(v=>({...v,reason:e.target.value}))} /></label><div><button type="button" onClick={()=>setConfirmStatus(null)}>Cancel</button><button type="button" className="ct-v37-primary" disabled={busy||(["Approved","Declined"].includes(confirmStatus.status)&&!confirmStatus.reason?.trim())} onClick={async()=>{const {item,status,reason}=confirmStatus;setConfirmStatus(null);await changeStatus(item.id,status,reason);await loadNotifications();}}>Confirm {confirmStatus.status.toLowerCase()}</button></div>
      </section></div>}
    </div>
  );
}
