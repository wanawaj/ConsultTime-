import {GlassSelectV51} from "./GlassControlsV51.jsx";
import { useMemo, useState } from "react";
import Icon from "./Icon.jsx";

const FILTERS = ["All", "Unread", "Read", "Archived"];
const eventIcon = (type) => type?.startsWith("message") ? "mail" : type?.startsWith("profile") ? "user" : type?.startsWith("security") ? "shield" : "calendar";
const niceDate = (value) => {const d = new Date(value);return Number.isNaN(d.getTime()) ? "Recently" : d.toLocaleString("en-PH",{month:"short",day:"numeric",year:"numeric",hour:"numeric",minute:"2-digit"});};
export default function StudentNotificationsV31({ notifications = [], busy = false, soundEnabled = true,
  onSoundChange, onAction, onReadAll, onRefresh, onOpen, loading = false, error = "" }) {
  const [query,setQuery] = useState("");
  const [filter,setFilter] = useState("All");
  const unread = notifications.filter(n=>!n.readAt && !n.archivedAt).length;
  const filtered = useMemo(()=>notifications.filter(n=>{
    if(filter==="All" && n.archivedAt) return false;
    if(filter==="Unread" && (n.readAt || n.archivedAt)) return false;
    if(filter==="Read" && (!n.readAt || n.archivedAt)) return false;
    if(filter==="Archived" && !n.archivedAt) return false;
    return `${n.title} ${n.message} ${n.eventType}`.toLowerCase().includes(query.trim().toLowerCase());
  }),[notifications,filter,query]);
  return <section className="csd-v31-notifications" aria-label="Account notifications">
    <header className="csd-v31-notification-header"><div><span className="csd-kicker">STAY IN THE LOOP</span><h1>Notifications<span className="csd-wave">.</span></h1>
      <p>Consultations, messages, profile changes and account activity — all in one place.</p></div>
      <div className="csd-v31-notification-summary"><Icon name="bell" size={20}/><span><strong>{unread}</strong><small>Unread notifications</small></span></div>
    </header>
    <div className="csd-v31-notification-toolbar csd-v34-notification-toolbar">
      <label className="csd-v31-notification-search"><Icon name="search" size={17}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search your notifications" aria-label="Search notifications"/></label>
      <label className="csd-v34-filter">Show <GlassSelectV51 aria-label="Filter notifications" value={filter} onChange={e=>setFilter(e.target.value)}>{FILTERS.map(f=><option key={f}>{f}</option>)}</GlassSelectV51></label>
      <button type="button" className="csd-v31-notification-refresh" onClick={onRefresh} disabled={busy}><Icon name="refresh-cw" size={16}/> Refresh</button>
      <button type="button" className="csd-v31-notification-refresh" onClick={onReadAll} disabled={busy || unread===0}>Mark all read</button>
      <button type="button" className="csd-v31-notification-refresh" onClick={()=>onSoundChange(!soundEnabled)} aria-pressed={soundEnabled} title="Notification sound preference"><Icon name={soundEnabled ? "volume-2":"volume-x"} size={16}/>{soundEnabled ? "Sound on":"Muted"}</button>
    </div>
    {error && <p className="csd-v34-notif-error" role="alert">{error}</p>}
    <div className="csd-v31-notification-feed" role="list" aria-busy={loading}>
      {filtered.map(n=><article role="listitem" key={n.id} className={`csd-v31-notification csd-v34-notification${n.readAt ? " is-read":" is-unread"}`}>
        <span className="csd-v31-notification-icon"><Icon name={eventIcon(n.eventType)} size={21}/></span>
        <div className="csd-v31-notification-body"><div className="csd-v31-notification-meta"><span className="csd-v31-notification-type">{n.eventType?.replaceAll("."," · ").toUpperCase()}</span><time dateTime={n.createdAt}>{niceDate(n.createdAt)}</time></div>
          <h2>{n.title}</h2><p>{n.message}</p><span className={`csd-v31-notification-badge ${n.readAt?"is-read":"is-unread"}`}>{n.archivedAt ? "Archived":n.readAt ? "Read":"New"}</span></div>
        <div className="csd-v31-notification-actions csd-v34-notif-actions">
          {n.entityType && <button type="button" onClick={()=>{onOpen(n);if(!n.readAt)onAction(n.id,"read");}}><Icon name="arrow-right" size={14}/> Open</button>}
          <button type="button" onClick={()=>onAction(n.id,n.readAt ? "unread":"read")}>{n.readAt ? "Mark unread":"Mark read"}</button>
          <button type="button" onClick={()=>onAction(n.id,n.archivedAt?"unarchive":"archive")}>{n.archivedAt ? "Restore":"Archive"}</button>
          <button type="button" className="is-danger" onClick={()=>{if(window.confirm("Delete this notification?"))onAction(n.id,"delete");}}>Delete</button>
        </div>
      </article>)}
      {!filtered.length && <div className="csd-v31-notification-empty"><Icon name="bell" size={27}/><h2>{loading ? "Loading notifications…":"Nothing to show"}</h2><p>{filter === "Archived" ? "You haven't archived any notifications.":"New account updates will appear here."}</p></div>}
    </div><p className="csd-v31-notification-disclaimer">Notifications are private to your account. Archived items can be restored; deleted items are hidden permanently.</p>
  </section>;
}
