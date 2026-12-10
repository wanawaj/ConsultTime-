import { useEffect, useMemo, useRef, useState } from "react";
import Icon from "./Icon.jsx";

// Existing faculty consultations remain server-controlled; personal reminders stay in localStorage.
const pad = (n) => String(n).padStart(2, "0");
const keyOf = (d) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const dateOf = (key) => new Date(`${String(key).slice(0, 10)}T12:00:00`);
const weekStart = (d) => {
  const out = new Date(d);
  out.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return out;
};
const PALETTE = ["#e85002", "#ffb15e", "#65d9a9", "#a5a0f4"];
function labelDate(key) {
  return dateOf(key).toLocaleDateString("en-PH", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}
function makeId() {
  return typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : `personal-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export default function StudentCalendarV29({
  userId,
  appointments = [],
  onHistory,
}) {
  const [focus, setFocus] = useState(() => dateOf(keyOf(new Date())));
  const [selected, setSelected] = useState(() => keyOf(new Date()));
  const [mode, setMode] = useState("month");
  const [editing, setEditing] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [eventDate, setEventDate] = useState(() => keyOf(new Date()));
  const [title, setTitle] = useState("");
  const [eventTime, setEventTime] = useState("09:00");
  const [color, setColor] = useState(PALETTE[0]);
  const titleRef = useRef(null);
  const storageKey = `ct_student_calendar_${userId}`;
  const [personal, setPersonal] = useState(() => {
    try {
      const data = JSON.parse(localStorage.getItem(storageKey) || "[]");
      return Array.isArray(data) ? data : [];
    } catch {
      return [];
    }
  });
  useEffect(() => {
    try {
      const data = JSON.parse(localStorage.getItem(storageKey) || "[]");
      setPersonal(Array.isArray(data) ? data : []);
    } catch {
      setPersonal([]);
    }
  }, [storageKey]);
  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(personal));
    } catch {
      /* Private browser or storage blocked. */
    }
  }, [storageKey, personal]);
  useEffect(() => {
    if (!editing) return;
    titleRef.current?.focus();
    const onKey = (e) => {
      if (e.key === "Escape") setEditing(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [editing]);

  const shownDays = useMemo(() => {
    const start = weekStart(
      mode === "month"
        ? new Date(focus.getFullYear(), focus.getMonth(), 1, 12)
        : focus,
    );
    return Array.from({ length: mode === "month" ? 42 : 7 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  }, [focus, mode]);
  const grouped = useMemo(
    () =>
      appointments.reduce((map, appt) => {
        const key = String(appt.date || "").slice(0, 10);
        if (key) map.set(key, [...(map.get(key) || []), appt]);
        return map;
      }, new Map()),
    [appointments],
  );
  const selectedBookings = grouped.get(selected) || [];
  const selectedPersonal = personal
    .filter((item) => item.date === selected)
    .sort((a, b) => String(a.time).localeCompare(String(b.time)));
  const upcoming = [...appointments]
    .filter(
      (a) =>
        a.status === "Approved" &&
        `${String(a.date || "").slice(0, 10)}T${a.time || "00:00"}` >=
          `${keyOf(new Date())}T00:00`,
    )
    .sort((a, b) => `${a.date}T${a.time}`.localeCompare(`${b.date}T${b.time}`))
    .slice(0, 4);

  function chooseDay(day) {
    setSelected(keyOf(day));
    setFocus(day);
  }
  function move(direction) {
    setFocus((previous) => {
      const d = new Date(previous);
      if (mode === "month") d.setMonth(d.getMonth() + direction);
      else d.setDate(d.getDate() + 7 * direction);
      setSelected(keyOf(d));
      return d;
    });
  }
  function today() {
    const d = dateOf(keyOf(new Date()));
    setFocus(d);
    setSelected(keyOf(d));
  }
  function openEditor(record = null) {
    setEditingId(record?.id ?? null);
    setTitle(record?.title ?? "");
    setEventDate(record?.date ?? selected);
    setEventTime(record?.time ?? "09:00");
    setColor(record?.color ?? PALETTE[0]);
    setEditing(true);
  }
  function saveReminder(e) {
    e.preventDefault();
    if (!title.trim() || !eventDate || !eventTime) return;
    const event = {
      id: editingId || makeId(),
      title: title.trim().slice(0, 80),
      date: eventDate,
      time: eventTime,
      color,
    };
    setPersonal((previous) =>
      editingId
        ? previous.map((item) => (item.id === editingId ? event : item))
        : [...previous, event],
    );
    setEditing(false);
    setSelected(eventDate);
    setFocus(dateOf(eventDate));
  }
  function removeReminder(id) {
    setPersonal((previous) => previous.filter((item) => item.id !== id));
    setEditing(false);
  }

  return (
    <div
      className="ctcal-v29"
      aria-label="Expanded interactive student calendar"
    >
      <div className="ctcal-v29-toolbar">
        <div>
          <span className="csd-kicker">YOUR SCHEDULE</span>
          <h2>
            {focus.toLocaleDateString("en-PH", {
              month: "long",
              year: "numeric",
            })}
          </h2>
          <p>Faculty consultations and private reminders, all in one view.</p>
        </div>
        <div className="ctcal-v29-actions">
          <button type="button" onClick={today} className="ctcal-v29-today">
            Today
          </button>
          <button
            type="button"
            aria-label="Previous period"
            onClick={() => move(-1)}
          >
            <Icon name="chevron-right" size={17} className="ctcal-v29-back" />
          </button>
          <button
            type="button"
            aria-label="Next period"
            onClick={() => move(1)}
          >
            <Icon name="chevron-right" size={17} />
          </button>
          <div className="ctcal-v29-mode" aria-label="Calendar view">
            <button
              type="button"
              aria-pressed={mode === "month"}
              className={mode === "month" ? "active" : ""}
              onClick={() => setMode("month")}
            >
              Month
            </button>
            <button
              type="button"
              aria-pressed={mode === "week"}
              className={mode === "week" ? "active" : ""}
              onClick={() => setMode("week")}
            >
              Week
            </button>
          </div>
          <button
            type="button"
            className="ctcal-v29-add"
            onClick={() => openEditor()}
          >
            <Icon name="calendar" size={16} /> New event
          </button>
        </div>
      </div>
      <div className="ctcal-v29-weekdays" aria-hidden="true">
        {["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"].map((day) => (
          <span key={day}>{day}</span>
        ))}
      </div>
      <div
        className={`ctcal-v29-grid ${mode === "month" ? "is-month" : "is-week"}`}
        role="group"
        aria-label="Select calendar day"
      >
        {shownDays.map((day) => {
          const key = keyOf(day);
          const appts = grouped.get(key) || [];
          const notes = personal.filter((item) => item.date === key);
          return (
            <button
              type="button"
              key={key}
              onClick={() => chooseDay(day)}
              className={`ctcal-v29-day${key === selected ? " is-selected" : ""}${key === keyOf(new Date()) ? " is-today" : ""}${mode === "month" && day.getMonth() !== focus.getMonth() ? " is-dim" : ""}`}
              aria-pressed={key === selected}
              aria-label={`${labelDate(key)}: ${appts.length} consultations, ${notes.length} reminders`}
            >
              <span className="ctcal-v29-day-number">{day.getDate()}</span>
              <span className="ctcal-v29-day-items">
                {appts.slice(0, 2).map((a) => (
                  <span
                    key={`a-${a.id}`}
                    className={`ctcal-v29-day-event ${a.status === "Approved" ? "is-approved" : ""}`}
                  >
                    <i />
                    {a.facultyName || "Consultation"}
                  </span>
                ))}
                {notes.slice(0, 2).map((n) => (
                  <span
                    key={`n-${n.id}`}
                    className="ctcal-v29-day-event is-personal"
                  >
                    <i style={{ background: n.color }} />
                    {n.title}
                  </span>
                ))}
                {appts.length + notes.length > 4 && (
                  <small>+{appts.length + notes.length - 4} more</small>
                )}
              </span>
            </button>
          );
        })}
      </div>
      <div className="ctcal-v29-lower">
        <section className="ctcal-v29-agenda">
          <div className="ctcal-v29-agenda-head">
            <div>
              <span className="csd-kicker">SELECTED DAY</span>
              <h3>{labelDate(selected)}</h3>
              <p>
                {selectedBookings.length} consultations ·{" "}
                {selectedPersonal.length} personal events
              </p>
            </div>
            <button type="button" onClick={() => openEditor()}>
              <Icon name="calendar" size={16} /> Add reminder
            </button>
          </div>
          <div className="ctcal-v29-event-list">
            {selectedBookings.map((appt) => (
              <button
                type="button"
                onClick={onHistory}
                key={`appt-${appt.id}`}
                className="ctcal-v29-event-row"
              >
                <span className="ctcal-v29-event-symbol">
                  <Icon name="users" size={18} />
                </span>
                <span>
                  <strong>{appt.topic || "Faculty consultation"}</strong>
                  <small>
                    {appt.time || "Time not set"} ·{" "}
                    {appt.facultyName || "Faculty"} · {appt.status}
                  </small>
                </span>
                <Icon name="arrow-right" size={15} />
              </button>
            ))}
            {selectedPersonal.map((event) => (
              <div className="ctcal-v29-event-row" key={event.id}>
                <span
                  className="ctcal-v29-event-symbol"
                  style={{ color: event.color }}
                >
                  <Icon name="calendar" size={18} />
                </span>
                <span>
                  <strong>{event.title}</strong>
                  <small>
                    {event.time} · Private reminder (saved in this browser)
                  </small>
                </span>
                <button
                  type="button"
                  onClick={() => openEditor(event)}
                  aria-label={`Edit reminder ${event.title}`}
                  className="ctcal-v29-edit"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => removeReminder(event.id)}
                  aria-label={`Delete reminder ${event.title}`}
                  className="ctcal-v29-remove"
                >
                  <Icon name="close" size={16} />
                </button>
              </div>
            ))}
            {!selectedBookings.length && !selectedPersonal.length && (
              <div className="ctcal-v29-empty">
                <Icon name="calendar" size={23} />
                <strong>This day is open.</strong>
                <span>
                  Add a private reminder or choose another date to explore your
                  schedule.
                </span>
              </div>
            )}
          </div>
        </section>
        <aside className="ctcal-v29-upcoming">
          <span className="csd-kicker">LOOKING AHEAD</span>
          <h3>Upcoming consultations</h3>
          {upcoming.length ? (
            upcoming.map((appt) => (
              <button
                type="button"
                key={appt.id}
                onClick={() => {
                  const d = dateOf(String(appt.date).slice(0, 10));
                  chooseDay(d);
                }}
              >
                <Icon name="calendar" size={17} />
                <span>
                  <strong>{appt.facultyName || "Faculty"}</strong>
                  <small>
                    {String(appt.date).slice(0, 10)} · {appt.time}
                  </small>
                </span>
                <Icon name="arrow-right" size={14} />
              </button>
            ))
          ) : (
            <p>
              No upcoming approved consultations. New approved requests will
              appear here automatically.
            </p>
          )}
        </aside>
      </div>
      {editing && (
        <div
          className="ctcal-v29-modal-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setEditing(false);
          }}
        >
          <form
            className="ctcal-v29-modal"
            role="dialog"
            aria-modal="true"
            aria-label={
              editingId ? "Edit personal event" : "New personal event"
            }
            onSubmit={saveReminder}
          >
            <header>
              <div>
                <span className="csd-kicker">PERSONAL CALENDAR</span>
                <h3>
                  {editingId ? "Edit your reminder" : "Create a new event"}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close event editor"
                onClick={() => setEditing(false)}
              >
                <Icon name="close" size={19} />
              </button>
            </header>
            <p>
              Private reminders stay in this browser. Faculty consultation
              appointments are managed through the booking system.
            </p>
            <label>
              Event name
              <input
                ref={titleRef}
                value={title}
                maxLength={80}
                required
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Capstone preparation"
              />
            </label>
            <div className="ctcal-v29-form-row">
              <label>
                Date
                <input
                  type="date"
                  required
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                />
              </label>
              <label>
                Time
                <input
                  type="time"
                  required
                  value={eventTime}
                  onChange={(e) => setEventTime(e.target.value)}
                />
              </label>
            </div>
            <fieldset>
              <legend>Choose a color</legend>
              <div className="ctcal-v29-colors">
                {PALETTE.map((c) => (
                  <button
                    type="button"
                    key={c}
                    style={{ background: c }}
                    aria-label={`Event color ${c}`}
                    aria-pressed={color === c}
                    onClick={() => setColor(c)}
                  >
                    {color === c ? "✓" : ""}
                  </button>
                ))}
              </div>
            </fieldset>
            <div className="ctcal-v29-modal-actions">
              <button type="button" onClick={() => setEditing(false)}>
                Cancel
              </button>
              {editingId && (
                <button type="button" onClick={() => removeReminder(editingId)}>
                  Delete reminder
                </button>
              )}
              <button type="submit" className="ctcal-v29-save">
                {editingId ? "Save changes" : "Create event"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
