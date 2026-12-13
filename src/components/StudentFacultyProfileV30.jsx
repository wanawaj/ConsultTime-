import { useEffect, useMemo, useState } from "react";
import Icon from "./Icon.jsx";

const fullName = (person) =>
  [person?.firstName, person?.lastName].filter(Boolean).join(" ") ||
  "Faculty member";
const displayDate = (date) => {
  if (!date) return "Date not set";
  const d = new Date(`${String(date).slice(0, 10)}T12:00:00`);
  return Number.isNaN(d.getTime())
    ? String(date)
    : d.toLocaleDateString("en-PH", {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
};
const displayTime = (value) => {
  const match = /^(\d{1,2}):(\d{2})/.exec(String(value || ""));
  if (!match) return value || "Time not set";
  const h = Number(match[1]);
  return `${h % 12 || 12}:${match[2]} ${h >= 12 ? "PM" : "AM"}`;
};

export default function StudentFacultyProfileV30({
  faculty,
  appointments = [],
  activeConsultationId = null,
  onBook,
  onHistory,
  onMessages,
  onBack,
}) {
  const [tab, setTab] = useState(activeConsultationId ? "consultations" : "overview");
  const [expandedRecordId, setExpandedRecordId] = useState(activeConsultationId ? String(activeConsultationId) : null);
  useEffect(() => {
    if (activeConsultationId != null) { setTab("consultations"); setExpandedRecordId(String(activeConsultationId)); }
  }, [activeConsultationId]);
  const name = fullName(faculty);
  const initials =
    [faculty?.firstName?.[0], faculty?.lastName?.[0]]
      .filter(Boolean)
      .join("")
      .toUpperCase() || "FC";
  const records = useMemo(
    () =>
      [...appointments]
        .filter(
          (a) =>
            String(a.facultyId) === String(faculty?.id) ||
            (!a.facultyId && a.facultyName === name),
        )
        .sort((a, b) =>
          `${b.date || ""}T${b.time || ""}`.localeCompare(
            `${a.date || ""}T${a.time || ""}`,
          ),
        ),
    [appointments, faculty?.id, name],
  );
  const approved = records.filter((a) => a.status === "Approved").length;
  const department =
    faculty?.department || faculty?.college || "Department not provided";
  const email = faculty?.email || "";
  const tabs = [
    { id: "overview", title: "Overview" },
    { id: "details", title: "Academic information" },
    { id: "consultations", title: `Consultations (${records.length})` },
  ];
  return (
    <div className="csd-v30-profile-page">
      <header className="csd-v30-profile-topline">
        <div>
          <span className="csd-kicker">FACULTY DIRECTORY / PROFILE</span>
          <h1 className="csd-v29-name-gradient">{name}</h1>
          <p>Faculty information and your consultation history in one place.</p>
        </div>
        <button type="button" className="csd-v30-quiet" onClick={onBack}>
          <Icon name="arrow-right" size={16} /> Dashboard
        </button>
      </header>
      <div className="csd-v30-profile-layout">
        <aside
          className="csd-v30-profile-rail"
          aria-label={`${name} profile summary`}
        >
          <div className="csd-v30-profile-cover">
            <span className="csd-kicker">WMSU FACULTY</span>
            <div className="csd-v30-faculty-photo">
              <span aria-label={`Initials ${initials}`}>{initials}</span>
              <Icon name="graduation" size={27} />
            </div>
          </div>
          <div className="csd-v30-profile-railbody">
            <span className="csd-v30-online-label">
              <i /> CONSULTATION PROFILE
            </span>
            <h2 className="csd-v29-name-gradient">{name}</h2>
            <p>{department}</p>
            <div className="csd-v30-profile-chips">
              <span>
                <Icon name="graduation" size={14} /> Faculty
              </span>
              <span>
                <Icon name="shield" size={14} /> WMSU
              </span>
            </div>
            <div className="csd-v30-profile-divider" />
            <div className="csd-v30-faculty-railinfo">
              <span>Academic department</span>
              <strong>{department}</strong>
              {faculty?.subjects&&<p>Subjects: {faculty.subjects}</p>}
              {faculty?.office&&<p>Office: {faculty.office}</p>}
            </div>
            <div className="csd-v30-faculty-railinfo">
              <span>Faculty email</span>
              <strong>{email || "Not provided"}</strong>
            </div>
            <div className="csd-v30-profile-divider" />
            <div className="csd-v30-profile-metrics">
              <div>
                <strong>{records.length}</strong>
                <small>Your requests</small>
              </div>
              <div>
                <strong>{approved}</strong>
                <small>Approved</small>
              </div>
            </div>
            <button
              type="button"
              className="csd-v30-main-action"
              onClick={onBook}
            >
              Book consultation <Icon name="arrow-right" size={17} />
            </button>
            <button
              type="button"
              className="csd-v30-secondary-action"
              onClick={onMessages}
            >
              <Icon name="message-square" size={16} /> Open faculty messages
            </button>
          </div>
        </aside>
        <main className="csd-v30-profile-body">
          <div
            className="csd-v30-profile-tabs"
            role="tablist"
            aria-label="Faculty profile sections"
          >
            {tabs.map((t) => (
              <button
                type="button"
                key={t.id}
                role="tab"
                aria-selected={tab === t.id}
                className={tab === t.id ? "active" : ""}
                onClick={() => setTab(t.id)}
              >
                {t.title}
              </button>
            ))}
          </div>
          {tab === "overview" && (
            <div className="csd-v30-profile-tabpanel" role="tabpanel">
              <div className="csd-v30-profile-section-head">
                <span className="csd-kicker">WELCOME TO THE PROFILE</span>
                <h2>Learn more. Connect better.</h2>
                <p>
                  Explore the faculty's available information and start a
                  consultation request when you're ready.
                </p>
              </div>
              <div className="csd-v30-profile-info-grid">
                <article>
                  <span className="csd-v30-detail-icon">
                    <Icon name="graduation" size={20} />
                  </span>
                  <small>DEPARTMENT</small>
                  <h3>{department}</h3>
                  <p>Academic unit listed in the faculty directory.</p>
                </article>
                <article>
                  <span className="csd-v30-detail-icon">
                    <Icon name="mail" size={20} />
                  </span>
                  <small>CONTACT</small>
                  <h3>{email || "Not provided"}</h3>
                  <p>
                    {email
                      ? "Contact address on the faculty record."
                      : "No public email is available in the faculty record."}
                  </p>
                </article>
              </div>
              <div className="csd-v30-profile-appointment">
                <span>
                  <Icon name="calendar" size={22} />
                </span>
                <div>
                  <h3>Plan your next conversation</h3>
                  <p>
                    Only available dates and times offered through ConsultTime
                    can be requested. Faculty approval is required.
                  </p>
                </div>
                <button type="button" onClick={onBook}>
                  Find a schedule <Icon name="arrow-right" size={16} />
                </button>
              </div>
              <div className="csd-v30-profile-snapshot">
                <div>
                  <span className="csd-kicker">YOUR CONNECTION</span>
                  <h3>
                    {records.length
                      ? `${records.length} consultation request${records.length === 1 ? "" : "s"}`
                      : "Your first conversation starts here"}
                  </h3>
                  <p>
                    {records.length
                      ? "Review your own requests with this faculty member."
                      : "You have not booked a consultation with this faculty member yet."}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={
                    records.length ? () => setTab("consultations") : onBook
                  }
                >
                  {records.length
                    ? "Review consultations"
                    : "Book a consultation"}{" "}
                  <Icon name="arrow-right" size={15} />
                </button>
              </div>
            </div>
          )}
          {tab === "details" && (
            <div className="csd-v30-profile-tabpanel" role="tabpanel">
              <div className="csd-v30-profile-section-head">
                <span className="csd-kicker">ACADEMIC INFORMATION</span>
                <h2>Faculty details</h2>
                <p>
                  Details below come from the registered faculty directory—not
                  sample biographies or placeholder credentials.
                </p>
              </div>
              <dl className="csd-v30-profile-detail-list">
                <div>
                  <dt>Full name</dt>
                  <dd>{name}</dd>
                </div>
                <div>
                  <dt>Department / college</dt>
                  <dd>{department}</dd>
                </div>
                <div>
                  <dt>Institution</dt>
                  <dd>Western Mindanao State University</dd>
                </div>
                <div>
                  <dt>Role</dt>
                  <dd>Faculty member</dd>
                </div>
                <div>
                  <dt>University email</dt>
                  <dd>
                    {email ? (
                      <a href={`mailto:${email}`}>{email}</a>
                    ) : (
                      "Not provided"
                    )}
                  </dd>
                </div>
              </dl>
              <div className="csd-v30-profile-snapshot">
                <div>
                  <h3>Need a consultation?</h3>
                  <p>
                    Choose a real available faculty time through the student
                    booking form.
                  </p>
                </div>
                <button type="button" onClick={onBook}>
                  View offered slots <Icon name="arrow-right" size={15} />
                </button>
              </div>
            </div>
          )}
          {tab === "consultations" && (
            <div className="csd-v30-profile-tabpanel" role="tabpanel">
              <div className="csd-v30-profile-section-head">
                <span className="csd-kicker">CONSULTATION ACTIVITY</span>
                <h2>Your shared consultations</h2>
                <p>
                  Only consultation records belonging to your student account
                  are displayed.
                </p>
              </div>
              <div className="csd-v30-profile-records">
                {records.length ? (
                  records.map((a) => (
                    <div key={a.id} className={`csd-v32-consultation-item${String(expandedRecordId) === String(a.id) ? ' is-expanded' : ''}`}>
                    <button type="button" onClick={() => setExpandedRecordId(String(expandedRecordId) === String(a.id) ? null : String(a.id))}
                      aria-expanded={String(expandedRecordId) === String(a.id)} className="csd-v30-profile-record">
                      <span className="csd-v30-detail-icon">
                        <Icon name="calendar" size={19} />
                      </span>
                      <span>
                        <strong>{a.topic || "Faculty consultation"}</strong>
                        <small>
                          {displayDate(a.date)} · {displayTime(a.time)}
                        </small>
                      </span>
                      <em
                        className={`csd-v30-record-status status-${String(a.status || "").toLowerCase()}`}
                      >
                        {a.status || "Unknown"}
                      </em>
                      <Icon name="chevron-down" size={16} />
                    </button>
                    {String(expandedRecordId) === String(a.id) && (
                      <div className="csd-v32-consultation-details">
                        <div className="csd-v32-consultation-info-grid">
                          <div><span>Faculty</span><strong>{name}</strong></div>
                          <div><span>Scheduled</span><strong>{displayDate(a.date)} · {displayTime(a.time)}</strong></div>
                          <div><span>Status</span><strong>{a.status || 'Not provided'}</strong></div>
                          <div><span>Topic</span><strong>{a.topic || 'Not provided'}</strong></div>
                        </div>
                        {a.notes && <section><h3>Student agenda / notes</h3><p>{a.notes}</p></section>}
                        <section className="csd-v32-feedback">
                          <h3><Icon name="message-square" size={16}/> Faculty feedback</h3>
                          <p>{a.facultyFeedback || a.facultyComment || a.feedback || a.facultyNotes || a.responseNote || 'No faculty feedback has been provided for this consultation.'}</p>
                        </section>
                        <p className="csd-v32-data-caption">Details reflect your consultation record. No faculty remarks are generated by ConsultTime.</p>
                      </div>
                    )}
                    </div>
                  ))
                ) : (
                  <div className="csd-v30-profile-no-records">
                    <Icon name="calendar" size={26} />
                    <strong>No consultation requests yet</strong>
                    <p>
                      Once you send a request, its current status will appear
                      here.
                    </p>
                    <button type="button" onClick={onBook}>
                      Book your first consultation
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
