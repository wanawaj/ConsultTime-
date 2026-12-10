import { useMemo, useState } from "react";
import Icon from "./Icon.jsx";

const dateLabel = (value) => {
  const d = new Date(`${String(value).slice(0, 10)}T12:00:00`);
  return Number.isNaN(d.getTime())
    ? String(value || "")
    : d.toLocaleDateString("en-PH", {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
};
const timeLabel = (value) => {
  const match = /^(\d{1,2}):(\d{2})/.exec(String(value || ""));
  if (!match) return value || "Time to be confirmed";
  const h = Number(match[1]);
  return `${h % 12 || 12}:${match[2]} ${h >= 12 ? "PM" : "AM"}`;
};
// Meeting links, when supplied by the API, must be http(s) links; never fabricate one.
function safeMeetingUrl(a) {
  for (const value of [
    a?.meetingLink,
    a?.meetingUrl,
    a?.meeting_url,
    a?.videoLink,
    a?.video_url,
    a?.gmeetLink,
  ]) {
    if (!value || typeof value !== "string") continue;
    try {
      const u = new URL(value);
      if (u.protocol === "https:" || u.protocol === "http:") return u.href;
    } catch {
      /* Not a usable URL */
    }
  }
  return null;
}

export default function StudentOverviewExtrasV30({
  appointments = [],
  onOpenAppointment,
  onCalendar,
  onBook,
}) {
  const [expanded, setExpanded] = useState(false);
  const activity = useMemo(() => {
    const now = new Date();
    const upcoming = appointments
      .filter(
        (a) =>
          a.status === "Approved" &&
          new Date(`${String(a.date).slice(0, 10)}T${a.time || "00:00"}:00`) >=
            now,
      )
      .sort((a, b) =>
        `${a.date}T${a.time}`.localeCompare(`${b.date}T${b.time}`),
      );
    const used = new Set(upcoming.map((a) => String(a.id)));
    const others = appointments
      .filter((a) => !used.has(String(a.id)))
      .sort((a, b) =>
        `${b.date || ""}T${b.time || ""}`.localeCompare(
          `${a.date || ""}T${a.time || ""}`,
        ),
      );
    return [...upcoming, ...others];
  }, [appointments]);
  return (
    <section
      className="csd-v30-overview-extras csd-v33-overview-activity-only"
      aria-label="Today's note and my activities"
    >
      <article className="csd-v30-activity-panel">
        <div className="csd-v30-overview-panel-head">
          <div>
            <span className="csd-kicker">CONNECTED TO YOUR WORK</span>
            <h2>
              My activities<span className="csd-wave">.</span>
            </h2>
          </div>
          <span className="csd-v30-panel-icon">
            <Icon name="layers" size={20} />
          </span>
        </div>
        <p className="csd-v30-panel-caption">
          Your actual consultation appointments and meeting details, when
          provided.
        </p>
        <div className="csd-v30-activity-feed">
          {activity.length ? (
            activity.slice(0, expanded ? 8 : 3).map((a) => {
              const url = safeMeetingUrl(a);
              return (
                <div className="csd-v30-activity-item" key={a.id}>
                  <span className="csd-v30-activity-icon">
                    <Icon
                      name={
                        a.status === "Approved" ? "check-circle" : "calendar"
                      }
                      size={19}
                    />
                  </span>
                  <span className="csd-v30-activity-text">
                    <strong>{a.topic || "Academic consultation"}</strong>
                    <small>
                      {a.facultyName || "Faculty member"} · {dateLabel(a.date)}{" "}
                      at {timeLabel(a.time)}
                    </small>
                    <em>{a.status || "Consultation"}</em>
                  </span>
                  <span className="csd-v32-activity-actions">
                    {url && <a className="csd-v30-activity-link" target="_blank" rel="noopener noreferrer" href={url}>Join <Icon name="arrow-up-right" size={15} /></a>}
                    <button type="button" className="csd-v30-activity-link" onClick={() => onOpenAppointment?.(a)}>Details <Icon name="arrow-right" size={15} /></button>
                  </span>
                </div>
              );
            })
          ) : (
            <div className="csd-v30-activity-empty">
              <Icon name="calendar" size={25} />
              <strong>No activity yet</strong>
              <span>
                Your faculty consultations will appear here after you request a
                slot.
              </span>
              <button type="button" onClick={onBook}>
                Book a consultation <Icon name="arrow-right" size={16} />
              </button>
            </div>
          )}
        </div>
        <div className="csd-v30-activity-bottom">
          {activity.length > 3 && <button type="button" onClick={() => setExpanded(v => !v)} aria-expanded={expanded}>
            <Icon name={expanded ? "chevron-up" : "chevron-down"} size={16} /> {expanded ? "Show fewer" : `Show more (${activity.length})`}
          </button>}
          <button type="button" onClick={onCalendar}>
            <Icon name="calendar" size={16} /> Open calendar
          </button>
          <button type="button" onClick={onCalendar}>
            All activities in calendar <Icon name="arrow-right" size={16} />
          </button>
        </div>
      </article>
    </section>
  );
}
