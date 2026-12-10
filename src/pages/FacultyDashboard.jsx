import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../services/api.js";
import MessageCenter from "../components/MessageCenter.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import "../styles/faculty-dashboard.css";
import "../styles/consulttime-student-glass-v33.css";

// The faculty workspace consumes the same appointments and status callback as
// PortalPage. No duplicate bookings or unimplemented mutation endpoints.
const navigation = [
  { key: "overview", label: "Overview", icon: "grid" },
  { key: "requests", label: "Consultation requests", icon: "inbox" },
  { key: "schedule", label: "My calendar", icon: "calendar" },
  { key: "availability", label: "Availability", icon: "clock" },
  { key: "messages", label: "Messages", icon: "mail" },
  { key: "profile", label: "My profile", icon: "user" },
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
  emptyTitle = "No consultations found",
  emptyDetails = "No records match this view.",
}) {
  if (!records.length)
    return (
      <EmptyState icon="inbox" title={emptyTitle} details={emptyDetails} />
    );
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
          {records.map((item) => (
            <tr key={item.id}>
              <td>
                <div className="ct-faculty-student-cell">
                  <span className="ct-faculty-mini-avatar" aria-hidden="true">
                    {item.studentProfilePhoto ? <img src={item.studentProfilePhoto} alt="" className="csd-v33-faculty-student-photo" /> : String(item.studentName || "S").slice(0, 1).toUpperCase()}
                  </span>
                  <strong>{item.studentName || "Student"}</strong>
                </div>
              </td>
              <td>
                <strong className="ct-faculty-date-cell">
                  {dateNice(item.date)}
                </strong>
                <small>{timeNice(item.time)}</small>
              </td>
              <td>
                <span className="ct-faculty-topic">
                  {item.topic || "Consultation"}
                </span>
                {item.notes && <small title={item.notes}>{item.notes}</small>}
              </td>
              <td>
                <StatusPill status={item.status} />
              </td>
              <td>
                {item.status === "Pending" ? (
                  <div className="ct-faculty-table-actions">
                    <button
                      disabled={busy}
                      className="ct-faculty-action-approve"
                      type="button"
                      onClick={() => onApprove(item)}
                    >
                      <Glyph name="check" size={15} /> Approve
                    </button>
                    <button
                      disabled={busy}
                      className="ct-faculty-action-decline"
                      type="button"
                      onClick={() => onDecline(item)}
                    >
                      Decline
                    </button>
                  </div>
                ) : item.status === "Approved" ? (
                  <button type="button" className="ct-faculty-action-approve" disabled={busy}
                    onClick={()=>{if(window.confirm("Mark this consultation as completed?"))onComplete(item);}}>
                    <Glyph name="check" size={15}/> Mark completed
                  </button>
                ) : (
                  <span className="ct-faculty-muted">—</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CalendarView({
  appointments,
  selectedDay,
  setSelectedDay,
  month,
  setMonth,
}) {
  const year = month.getFullYear();
  const monthNumber = month.getMonth();
  const first = new Date(year, monthNumber, 1);
  const mondayOffset = (first.getDay() + 6) % 7;
  const start = new Date(year, monthNumber, 1 - mondayOffset);
  const cells = Array.from(
    { length: 42 },
    (_, index) =>
      new Date(start.getFullYear(), start.getMonth(), start.getDate() + index),
  );
  const grouped = useMemo(() => {
    const acc = new Map();
    for (const item of appointments)
      acc.set(item.date, [...(acc.get(item.date) || []), item]);
    return acc;
  }, [appointments]);
  const selectedAppointments = [...(grouped.get(selectedDay) || [])].sort(
    dateSort,
  );
  const changeMonth = (direction) =>
    setMonth(new Date(year, monthNumber + direction, 1));
  return (
    <div className="ct-faculty-calendar-layout">
      <section
        className="ct-faculty-panel ct-faculty-calendar-panel"
        aria-label="Appointment calendar"
      >
        <div className="ct-faculty-calendar-toolbar">
          <div>
            <span className="ct-faculty-section-overline">YOUR SCHEDULE</span>
            <h2>
              {month.toLocaleDateString("en-PH", {
                month: "long",
                year: "numeric",
              })}
            </h2>
          </div>
          <div className="ct-faculty-calendar-controls">
            <button
              type="button"
              onClick={() => {
                const now = new Date();
                setMonth(new Date(now.getFullYear(), now.getMonth(), 1));
                setSelectedDay(todayISO());
              }}
            >
              Today
            </button>
            <button
              type="button"
              aria-label="Previous month"
              onClick={() => changeMonth(-1)}
            >
              <Glyph name="chevronLeft" />
            </button>
            <button
              type="button"
              aria-label="Next month"
              onClick={() => changeMonth(1)}
            >
              <Glyph name="chevronRight" />
            </button>
          </div>
        </div>
        <div
          className="ct-faculty-calendar-grid"
          role="group"
          aria-label="Choose a date"
        >
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => (
            <div className="ct-faculty-weekday" key={day}>
              {day}
            </div>
          ))}
          {cells.map((day) => {
            const key = isoLocal(day),
              count = (grouped.get(key) || []).length,
              selected = selectedDay === key,
              current = key === todayISO(),
              outside = day.getMonth() !== monthNumber;
            return (
              <button
                key={key}
                type="button"
                className={`ct-faculty-day${outside ? " is-outside" : ""}${selected ? " is-selected" : ""}${current ? " is-today" : ""}`}
                aria-pressed={selected}
                aria-label={`${dateNice(key, { weekday: "long", month: "long", day: "numeric", year: "numeric" })}, ${count} consultations`}
                onClick={() => {
                  setSelectedDay(key);
                  if (outside)
                    setMonth(new Date(day.getFullYear(), day.getMonth(), 1));
                }}
              >
                <span>{day.getDate()}</span>
                {count > 0 && (
                  <span className="ct-faculty-day-indicator" aria-hidden="true">
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <div className="ct-faculty-calendar-legend">
          <span>
            <i /> Consultation scheduled
          </span>
          <span>Click a date to review its appointments</span>
        </div>
      </section>
      <section className="ct-faculty-panel ct-faculty-day-panel">
        <div className="ct-faculty-panel-heading">
          <div>
            <span className="ct-faculty-section-overline">SELECTED DAY</span>
            <h2>
              {dateNice(selectedDay, {
                weekday: "long",
                month: "short",
                day: "numeric",
              })}
            </h2>
            <p>
              {selectedAppointments.length} consultation
              {selectedAppointments.length === 1 ? "" : "s"} on this date
            </p>
          </div>
        </div>
        {selectedAppointments.length ? (
          <div className="ct-faculty-timeline">
            {selectedAppointments.map((item) => (
              <div className="ct-faculty-timeline-item" key={item.id}>
                <div className="ct-faculty-timeline-time">
                  {timeNice(item.time)}
                </div>
                <div className="ct-faculty-timeline-detail">
                  <strong>{item.studentName || "Student"}</strong>
                  <p>{item.topic || "Consultation"}</p>
                  <StatusPill status={item.status} />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState
            title="No consultations this day"
            details="Select another highlighted date to view its appointments."
          />
        )}
      </section>
    </div>
  );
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
    if (activeTab !== "availability" || !user?.id) return;
    let active = true;
    setSlotsLoading(true);
    setSlotsError("");
    api(`/slots?facultyId=${encodeURIComponent(user.id)}`)
      .then((result) => {
        if (active)
          setAvailableSlots(Array.isArray(result.slots) ? result.slots : []);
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

  const chooseTab = (key) => {
    setActiveTab(key);
    setMobileOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const openRequests = (status = "All") => {
    setFilter(status);
    chooseTab("requests");
  };
  const approve = (item) => changeStatus(item.id, "Approved");
  const complete = (item) => changeStatus(item.id, "Completed");
  const askDecline = (item) => setDeclineItem(item);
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

  const headline =
    navigation.find((tab) => tab.key === activeTab)?.label || "Overview";
  return (
    <div className="ct-faculty-workspace">
      {mobileOpen && (
        <button
          className="ct-faculty-overlay"
          type="button"
          aria-label="Close faculty navigation"
          onClick={() => setMobileOpen(false)}
        />
      )}
      <aside
        className={`ct-faculty-sidebar${mobileOpen ? " is-open" : ""}`}
        aria-label="Faculty sidebar"
      >
        <div className="ct-faculty-sidebar-top">
          <Link to="/" className="ct-faculty-brand">
            <span className="ct-faculty-brand-symbol">
              <img src="/assets/consulttime-logo-transparent.png" alt="" />
            </span>
            <span>
              Consult<span>Time</span>
              <small>FACULTY WORKSPACE</small>
            </span>
          </Link>
          <button
            className="ct-faculty-sidebar-close"
            type="button"
            aria-label="Close navigation"
            onClick={() => setMobileOpen(false)}
          >
            <Glyph name="close" />
          </button>
        </div>
        <div className="ct-faculty-sidebar-label">WORKSPACE</div>
        <nav
          className="ct-faculty-sidebar-nav"
          aria-label="Faculty workspace navigation"
        >
          {navigation.map(({ key, label, icon }) => (
            <button
              key={key}
              type="button"
              className={`ct-faculty-nav-link${activeTab === key ? " is-active" : ""}`}
              aria-current={activeTab === key ? "page" : undefined}
              onClick={() => chooseTab(key)}
            >
              <Glyph name={icon} />
              <span>{label}</span>
              {key === "requests" && pending.length > 0 && (
                <b className="ct-faculty-nav-count">{pending.length}</b>
              )}
            </button>
          ))}
        </nav>
        <div className="ct-faculty-sidebar-bottom">
          <div className="ct-faculty-side-note">
            <span className="ct-faculty-side-note-icon">
              <Glyph name="shield" size={18} />
            </span>
            <strong>Faculty access</strong>
            <p>
              Your consultation records are visible only to authorized accounts.
            </p>
          </div>
          <button
            className="ct-faculty-sidebar-logout"
            type="button"
            onClick={exit}
          >
            <Glyph name="logout" /> Sign out
          </button>
        </div>
      </aside>

      <div className="ct-faculty-main">
        <header className="ct-faculty-topbar">
          <div className="ct-faculty-topbar-left">
            <button
              className="ct-faculty-mobile-toggle"
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
            >
              <Glyph name="menu" size={22} />
            </button>
            <span className="ct-faculty-topbar-breadcrumb">
              Workspace <span>/</span> <strong>{headline}</strong>
            </span>
          </div>
          <div className="ct-faculty-topbar-right">
            <div className="ct-faculty-topbar-account">
              <span className="ct-faculty-account-avatar">
                {initials(user)}
              </span>
              <span>
                <strong>{fullName(user)}</strong>
                <small>Faculty member</small>
              </span>
            </div>
          </div>
        </header>
        <div className="ct-faculty-content" id="faculty-main-content">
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
              <section className="ct-faculty-welcome">
                <div className="ct-faculty-welcome-copy">
                  <span className="ct-faculty-welcome-pill">
                    <Glyph name="spark" size={15} /> FACULTY OVERVIEW
                  </span>
                  <h1>Good to see you, {user.firstName || "Faculty"}.</h1>
                  <p>
                    Manage student consultations, stay on top of your schedule,
                    and keep your day organized.
                  </p>
                  <button
                    className="ct-faculty-welcome-cta"
                    type="button"
                    onClick={() => openRequests("Pending")}
                  >
                    Review pending requests <Glyph name="arrow" size={17} />
                  </button>
                </div>
                <div
                  className="ct-faculty-welcome-decoration"
                  aria-hidden="true"
                >
                  <div className="ct-faculty-decoration-ring">
                    <Glyph name="calendar" size={58} strokeWidth={1.25} />
                  </div>
                  <span className="ct-faculty-decoration-pill">
                    CONSULTTIME
                  </span>
                </div>
              </section>
              <div className="ct-faculty-stats">
                <StatCard
                  title="All consultations"
                  value={appointments.length}
                  subtitle="Total requests received"
                  icon="inbox"
                />
                <StatCard
                  title="Pending review"
                  value={pending.length}
                  subtitle="Awaiting your decision"
                  icon="clock"
                  accent
                />
                <StatCard
                  title="Approved"
                  value={approved.length}
                  subtitle="Confirmed consultations"
                  icon="check"
                />
                <StatCard
                  title="Declined"
                  value={declined.length}
                  subtitle="Declined requests"
                  icon="close"
                />
              </div>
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
                      onComplete={complete}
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
                            <strong>{item.studentName || "Student"}</strong>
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
                  <div className="ct-faculty-select-wrap">
                    <label htmlFor="faculty-request-sort">Sort</label>
                    <select
                      id="faculty-request-sort"
                      value={sort}
                      onChange={(e) => setSort(e.target.value)}
                    >
                      <option value="upcoming">Earliest first</option>
                      <option value="latest">Latest first</option>
                    </select>
                  </div>
                </div>
                <div
                  className="ct-faculty-filter-tabs"
                  role="group"
                  aria-label="Filter requests by status"
                >
                  {["All", "Pending", "Approved", "Completed", "Declined", "Cancelled"].map(
                    (status) => (
                      <button
                        key={status}
                        type="button"
                        className={filter === status ? "is-active" : ""}
                        aria-pressed={filter === status}
                        onClick={() => setFilter(status)}
                      >
                        {status}
                        {status === "Pending" && pending.length > 0 && (
                          <span>{pending.length}</span>
                        )}
                      </button>
                    ),
                  )}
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
                      onComplete={complete}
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
              />
            </>
          )}

          {activeTab === "availability" && (
            <>
              <div className="ct-faculty-page-title">
                <div>
                  <span className="ct-faculty-section-overline">
                    SCHEDULING
                  </span>
                  <h1>Faculty availability</h1>
                  <p>
                    View the upcoming booking slots offered by the current
                    ConsultTime scheduling service.
                  </p>
                </div>
                <button
                  className="ct-faculty-outline-button"
                  disabled={slotsLoading}
                  type="button"
                  onClick={() => setSlotsReload((n) => n + 1)}
                >
                  <Glyph name="refresh" size={17} /> Refresh slots
                </button>
              </div>
              <div className="ct-faculty-availability-layout">
                <section className="ct-faculty-panel">
                  <div className="ct-faculty-panel-heading">
                    <div>
                      <span className="ct-faculty-section-overline">
                        READ-ONLY SCHEDULE
                      </span>
                      <h2>Open consultation slots</h2>
                      <p>
                        These times come from your configured booking backend.
                      </p>
                    </div>
                    <span className="ct-faculty-count-chip">
                      {availableSlots.length} open
                    </span>
                  </div>
                  {slotsLoading ? (
                    <div className="ct-faculty-loading">
                      Loading availability…
                    </div>
                  ) : slotsError ? (
                    <p
                      className="ct-faculty-alert ct-faculty-alert--error"
                      role="alert"
                    >
                      {slotsError}
                    </p>
                  ) : availableSlots.length ? (
                    <div className="ct-faculty-slot-list">
                      {availableSlots.slice(0, 16).map((slot, index) => (
                        <div
                          className="ct-faculty-slot"
                          key={`${slot.date}-${slot.time}-${index}`}
                        >
                          <span>
                            <Glyph name="calendar" size={16} />
                            {dateNice(slot.date, {
                              weekday: "short",
                              month: "short",
                              day: "numeric",
                            })}
                          </span>
                          <strong>{timeNice(slot.time)}</strong>
                          <span className="ct-faculty-open-tag">Available</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <EmptyState
                      icon="clock"
                      title="No open slots right now"
                      details="The scheduling service has not returned any available times."
                    />
                  )}
                  {availableSlots.length > 16 && (
                    <p className="ct-faculty-muted ct-faculty-slots-note">
                      Showing the first 16 of {availableSlots.length} available
                      slots.
                    </p>
                  )}
                </section>
                <aside className="ct-faculty-panel ct-faculty-help-panel">
                  <span className="ct-faculty-help-icon">
                    <Glyph name="info" size={22} />
                  </span>
                  <h2>About your availability</h2>
                  <p>
                    The current service calculates bookable time slots
                    automatically. This page displays availability only.
                  </p>
                  <p>
                    Custom office hours, blocked dates and slot editing will
                    require backend support before those controls can be
                    enabled.
                  </p>
                  <div className="ct-faculty-help-line">
                    <Glyph name="shield" size={17} />
                    <span>No scheduling settings were changed.</span>
                  </div>
                </aside>
              </div>
            </>
          )}

          {activeTab === "messages" && <section className="ct-faculty-panel ct-faculty-coming-soon">
            <span className="ct-faculty-section-overline">COMMUNICATION</span><h1>Student Messages</h1>
            <p>Read and send secure ConsultTime messages to students you have consultation requests with.</p>
            <button type="button" className="ct-faculty-primary-button" onClick={()=>setMessageOpenSignal(n=>n+1)}>Open student messages</button>
          </section>}

          {activeTab === "profile" && (
            <>
              <div className="ct-faculty-page-title">
                <div>
                  <span className="ct-faculty-section-overline">
                    YOUR ACCOUNT
                  </span>
                  <h1>Faculty profile</h1>
                  <p>Review your account details and faculty identity.</p>
                </div>
              </div>
              <section className="ct-faculty-panel ct-faculty-profile-card">
                <div className="ct-faculty-profile-head">
                  <span className="ct-faculty-profile-avatar">
                    {initials(user)}
                  </span>
                  <div>
                    <h2>{fullName(user)}</h2>
                    <p>{user.department || "Faculty"}</p>
                    <StatusPill status="Faculty" />
                  </div>
                </div>
                <div className="ct-faculty-profile-grid">
                  <div>
                    <span>First name</span>
                    <strong>{user.firstName || "Not provided"}</strong>
                  </div>
                  <div>
                    <span>Last name</span>
                    <strong>{user.lastName || "Not provided"}</strong>
                  </div>
                  <div>
                    <span>University email</span>
                    <strong className="ct-faculty-break">
                      {user.email || "Not provided"}
                    </strong>
                  </div>
                  <div>
                    <span>Department</span>
                    <strong>{user.department || "Not provided"}</strong>
                  </div>
                  <div>
                    <span>Account role</span>
                    <strong>Faculty</strong>
                  </div>
                </div>
                <div className="ct-faculty-profile-note">
                  <Glyph name="info" size={17} />
                  Profile editing is not available through the current backend.
                  Contact your administrator to update account details.
                </div>
              </section>
            </>
          )}

          <footer className="ct-faculty-footer">
            <span>© ConsultTime · Faculty Workspace</span>
            <Link to="/">
              Back to main website <Glyph name="arrow" size={15} />
            </Link>
          </footer>
        </div>
      </div>
      <MessageCenter user={user} faculty={[]} hideLauncher openSignal={messageOpenSignal} />
      {declineItem && (
        <div
          className="ct-faculty-modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setDeclineItem(null);
          }}
        >
          <div
            className="ct-faculty-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="faculty-decline-heading"
          >
            <div className="ct-faculty-modal-icon">
              <Glyph name="alert" size={24} />
            </div>
            <h2 id="faculty-decline-heading">Decline this request?</h2>
            <p>
              You're about to decline{" "}
              <strong>{declineItem.studentName || "this student's"}</strong>{" "}
              consultation on {dateNice(declineItem.date)} at{" "}
              {timeNice(declineItem.time)}.
            </p>
            <div className="ct-faculty-modal-actions">
              <button
                type="button"
                className="ct-faculty-outline-button"
                onClick={() => setDeclineItem(null)}
              >
                Keep request
              </button>
              <button
                type="button"
                className="ct-faculty-danger-button"
                disabled={busy}
                onClick={confirmDecline}
              >
                Decline request
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
