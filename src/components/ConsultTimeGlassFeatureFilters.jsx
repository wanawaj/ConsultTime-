import { useEffect, useId, useMemo, useRef, useState } from "react";
import Icon from "./Icon.jsx";

const TOPICS = ["Scheduling", "Requests", "Calendar", "Tracking", "Communication", "Dashboard", "Analytics"];
const ROLES = [
  { id: "student", label: "Students" },
  { id: "faculty", label: "Faculty" },
  { id: "admin", label: "Administrators" },
];
const STATUSES = [
  { id: "available", label: "In the demo" },
  { id: "planned", label: "Planned" },
];
const roleLabels = { student: "Student", faculty: "Faculty", admin: "Admin" };

/** Original, project-native UI. No licensed React Bits component code is included. */
export default function ConsultTimeGlassFeatureFilters({
  search,
  onSearchChange,
  selectedSkills,
  onSelectedSkillsChange,
  selectedRoles,
  onSelectedRolesChange,
  selectedStatuses,
  onSelectedStatusesChange,
  results,
  allFeatures,
  onReset,
}) {
  const [typedTopic, setTypedTopic] = useState("");
  const [sort, setSort] = useState("relevance");
  const [expanded, setExpanded] = useState(null);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const inputId = useId();
  const [sortOpen, setSortOpen] = useState(false);
  const sortRef = useRef(null);
  const SORT_OPTIONS = [
    {value: "relevance", label: "Best match"},
    {value: "alpha", label: "Name A–Z"},
    {value: "available", label: "Available first"},
    {value: "group", label: "By category"},
  ];
  useEffect(() => {
    if (!sortOpen) return;
    const onPointer = (event) => { if (!sortRef.current?.contains(event.target)) setSortOpen(false); };
    const onKey = (event) => { if (event.key === "Escape") setSortOpen(false); };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("pointerdown", onPointer); document.removeEventListener("keydown", onKey); };
  }, [sortOpen]);
  const railRef = useRef(null);

  const addTopic = (value) => {
    const topic = value.trim();
    if (topic && !selectedSkills.some((item) => item.toLowerCase() === topic.toLowerCase())) {
      onSelectedSkillsChange([...selectedSkills, topic]);
    }
    setTypedTopic("");
  };
  const toggle = (values, onChange, value) => onChange(values.includes(value) ? values.filter((v) => v !== value) : [...values, value]);
  const chosen = selectedSkills.map((t) => t.toLowerCase());
  const suggestions = TOPICS.filter((t) => !chosen.includes(t.toLowerCase()));
  const hasFilters = !!(search.trim() || selectedSkills.length || selectedRoles.length || selectedStatuses.length);

  const sorted = useMemo(() => {
    const list = [...results];
    if (sort === "alpha") list.sort((a, b) => a.title.localeCompare(b.title));
    if (sort === "available") list.sort((a, b) => (b.status === "available") - (a.status === "available") || a.title.localeCompare(b.title));
    if (sort === "group") list.sort((a, b) => a.groupIndex - b.groupIndex || a.title.localeCompare(b.title));
    return list;
  }, [results, sort]);
  const countRole = (role) => allFeatures.filter((item) => item.roles.includes(role)).length;
  const countStatus = (status) => allFeatures.filter((item) => item.status === status).length;
  const illuminate = (event) => {
    const rect = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty("--pointer-x", `${event.clientX - rect.left}px`);
    event.currentTarget.style.setProperty("--pointer-y", `${event.clientY - rect.top}px`);
  };
  const reset = () => { onReset(); setTypedTopic(""); setExpanded(null); };

  return (
    <div className="ctf20-browser" aria-label="ConsultTime feature explorer" onPointerMove={illuminate}>
      <header className="ctf20-browser-head">
        <div>
          <h3>Explore ConsultTime features</h3>
          <p aria-live="polite" aria-atomic="true"><strong>{sorted.length}</strong> of {allFeatures.length} features shown</p>
          <div className="ctf21-role-shortcuts" aria-label="Quick filter by workspace">
            {[{id: "all", label: "All"}, ...ROLES].map((role) => {
              const active = role.id === "all" ? selectedRoles.length === 0 : selectedRoles.length === 1 && selectedRoles[0] === role.id;
              return <button key={role.id} type="button" aria-pressed={active} className={active ? "is-active" : ""}
                onClick={() => onSelectedRolesChange(role.id === "all" ? [] : [role.id])}>{role.label}</button>;
            })}
          </div>
        </div>
        <div className="ctf20-browser-tools">
          <button type="button" className="ctf20-mobile-toggle" aria-expanded={mobileFiltersOpen} aria-controls={`${inputId}-filters`} onClick={() => setMobileFiltersOpen((v) => !v)}>
            <Icon name="sliders" size={16} /> Filters {hasFilters ? "• Active" : ""}
          </button>
          <div className="ctf21-sort-wrap" ref={sortRef}>
            <button type="button" className="ctf21-sort-trigger" aria-label="Sort features"
              aria-expanded={sortOpen} aria-haspopup="listbox" aria-controls={`${inputId}-sort-options`}
              onClick={() => setSortOpen((open) => !open)}>
              <span className="ctf21-sort-hint">Sort</span>
              <span>{SORT_OPTIONS.find((item) => item.value === sort)?.label}</span>
              <Icon name="chevron-down" size={15}/>
            </button>
            {sortOpen && (
              <div id={`${inputId}-sort-options`} className="ctf21-sort-popover" role="listbox" aria-label="Sort order">
                {SORT_OPTIONS.map((item) => (
                  <button key={item.value} type="button" role="option" aria-selected={sort === item.value}
                    className={sort === item.value ? "is-selected" : ""} onPointerMove={illuminate}
                    onClick={() => { setSort(item.value); setSortOpen(false); }}>
                    <span>{item.label}</span>{sort === item.value && <Icon name="check" size={14}/>}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </header>

      <div className="ctf20-browser-grid">
        <aside ref={railRef} id={`${inputId}-filters`} className={`ctf20-filter-rail${mobileFiltersOpen ? " is-open" : ""}`} aria-label="Filter features">
          <div className="ctf20-filter-section">
            <div className="ctf20-filter-heading"><span>Search & topics</span><Icon name="search" size={15} /></div>
            <label htmlFor={`${inputId}-search`} className="ctf20-search-field">
              <Icon name="search" size={16} />
              <input id={`${inputId}-search`} type="search" value={search} onChange={(event) => onSearchChange(event.target.value)} placeholder="Search features..." />
            </label>
            <label htmlFor={`${inputId}-topic`} className="ctf20-topic-label">Topics <small>Press Enter to add</small></label>
            <div className="ctf20-token-field">
              {selectedSkills.map((term) => <button key={term} type="button" className="ctf20-chosen-topic" aria-label={`Remove ${term}`} onClick={() => onSelectedSkillsChange(selectedSkills.filter((item) => item !== term))}>{term} <span aria-hidden="true">×</span></button>)}
              <input id={`${inputId}-topic`} value={typedTopic} onChange={(event) => setTypedTopic(event.target.value)} onKeyDown={(event) => {
                if (event.key === "Enter") { event.preventDefault(); addTopic(typedTopic); }
                if (event.key === "Backspace" && !typedTopic && selectedSkills.length) onSelectedSkillsChange(selectedSkills.slice(0, -1));
              }} placeholder="e.g. scheduling" />
            </div>
            <div className="ctf20-suggested-topics" aria-label="Suggested topics">{suggestions.map((topic) => <button type="button" key={topic} onClick={() => addTopic(topic)}>{topic}</button>)}</div>
          </div>

          <fieldset className="ctf20-filter-section">
            <legend>Workspace</legend>
            {ROLES.map((role) => (
              <label className="ctf20-check-row" key={role.id} onPointerMove={illuminate}>
                <input type="checkbox" checked={selectedRoles.includes(role.id)} onChange={() => toggle(selectedRoles, onSelectedRolesChange, role.id)} />
                <span className="ctf20-check-box" aria-hidden="true"><Icon name="check" size={13}/></span>
                <span className="ctf20-check-label">{role.label}</span>
                <span className="ctf20-check-count">{countRole(role.id)}</span>
              </label>
            ))}
          </fieldset>
          <fieldset className="ctf20-filter-section">
            <legend>Availability</legend>
            {STATUSES.map((status) => (
              <label className="ctf20-check-row" key={status.id} onPointerMove={illuminate}>
                <input type="checkbox" checked={selectedStatuses.includes(status.id)} onChange={() => toggle(selectedStatuses, onSelectedStatusesChange, status.id)} />
                <span className="ctf20-check-box" aria-hidden="true"><Icon name="check" size={13}/></span>
                <span className="ctf20-check-label">{status.label}</span>
                <span className="ctf20-check-count">{countStatus(status.id)}</span>
              </label>
            ))}
          </fieldset>
          <div className="ctf20-rail-bottom"><button type="button" disabled={!hasFilters} onClick={reset}><Icon name="refresh-cw" size={15} /> Clear all filters</button></div>
        </aside>

        <div className="ctf21-results" role="region" aria-label="Filtered feature results">
          {sorted.length ? sorted.map((feature) => (
            <article key={feature.id} className={`ctf21-result${expanded === feature.id ? " is-expanded" : ""}`} onPointerMove={illuminate}>
              <button className="ctf21-result-main" type="button" aria-expanded={expanded === feature.id} onClick={() => setExpanded(expanded === feature.id ? null : feature.id)}>
                <span className="ctf21-result-avatar"><Icon name={feature.icon} size={19}/></span>
                <span className="ctf21-result-copy">
                  <span className="ctf21-result-title">{feature.title}</span>
                  <span className="ctf21-result-group">{feature.groupTitle}</span>
                  <span className="ctf21-result-tags">{feature.roles.map((role) => <span key={role}>{roleLabels[role]}</span>)}</span>
                </span>
                <span className="ctf21-result-end">
                  <span className={`ctf21-result-status ${feature.status === "available" ? "is-available" : "is-planned"}`}><i aria-hidden="true" />{feature.status === "available" ? "In the demo" : "Planned"}</span>
                  <span className="ctf21-result-open"><Icon name="chevron-down" size={17}/></span>
                </span>
              </button>
              {expanded === feature.id && <div className="ctf21-result-detail"><p>{feature.text}</p><span>Relevant to {feature.roles.map((role) => roleLabels[role]).join(", ")}</span></div>}
            </article>
          )) : (
            <div className="ctf21-no-results"><Icon name="search" size={28}/><h4>No matching features</h4><p>Try removing a topic, role, or availability filter.</p><button type="button" onClick={reset}>Show all features <Icon name="refresh-cw" size={15}/></button></div>
          )}
        </div>
      </div>
    </div>
  );
}
