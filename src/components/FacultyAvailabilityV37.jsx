import { useEffect, useMemo, useState } from "react";
import { StudentGlassDatePickerV31 as DatePicker } from "./StudentGlassPickersV31.jsx";
import { FacultyTimePicker } from "./FacultyGlassControls.jsx";
import Icon from "./Icon.jsx";
import { api } from "../services/api.js";

const isoLocal = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
const today = () => isoLocal(new Date());
const future = () => {const d=new Date();d.setDate(d.getDate()+180);return isoLocal(d);};
const slotKey = s => `${s.date} ${s.time}`;
const displayDate = s => new Date(`${s}T12:00:00`).toLocaleDateString("en-PH",{weekday:"short",month:"short",day:"numeric",year:"numeric"});
const displayTime = t => {const [h,m]=t.split(":").map(Number);return `${h%12||12}:${String(m).padStart(2,"0")} ${h<12?"AM":"PM"}`;};
const DAY_OPTIONS = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];

export default function FacultyAvailabilityV37({ onSaved, initialDate }) {
  const [slots,setSlots]=useState([]);
  const [booked,setBooked]=useState([]);
  const [custom,setCustom]=useState(false);
  const [loading,setLoading]=useState(true);
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState("");
  const [success,setSuccess]=useState("");
  const [dirty,setDirty]=useState(false);
  const [date,setDate]=useState(()=>initialDate && initialDate>=today() && initialDate<=future()?initialDate:today());
  const [time,setTime]=useState("09:00");
  const [start,setStart]=useState(today);
  const [end,setEnd]=useState(()=>{const d=new Date();d.setDate(d.getDate()+28);return isoLocal(d);});
  const [weekdays,setWeekdays]=useState([1,2,3,4,5]);
  const [bulkTimes,setBulkTimes]=useState(["09:00", "10:30", "13:00", "14:30"]);
  const [bulkTime,setBulkTime]=useState("09:00");
  const repeatCount=useMemo(()=>{if(!start||!end||start>end||start<today()||end>future())return 0;let n=0;const d=new Date(`${start}T12:00:00`),last=new Date(`${end}T12:00:00`);while(d<=last){if(weekdays.includes(d.getDay()))n++;d.setDate(d.getDate()+1);}return n*bulkTimes.length;},[start,end,weekdays,bulkTimes]);
  const busy=loading||saving;
  const bookedKeys=useMemo(()=>new Set(booked.map(slotKey)),[booked]);
  const rows=useMemo(()=>[...slots].sort((a,b)=>slotKey(a).localeCompare(slotKey(b))),[slots]);
  const openCount=rows.filter(x=>!bookedKeys.has(slotKey(x))).length;
  async function reload(){setLoading(true);setError("");try{const result=await api("/faculty/availability");setSlots(result.slots||[]);setBooked(result.booked||[]);setCustom(!!result.customized);setDirty(false);}catch(e){setError(e.message||"Unable to load schedule.");}finally{setLoading(false);}}
  useEffect(()=>{reload();},[]);
  const addSlots=items=>{setError("");setSuccess("");const list=[...slots,...items], unique=new Map(list.map(s=>[slotKey(s),s]));if(unique.size>300){setError("A faculty member can configure up to 300 slots. Reduce the date range or times.");return;}setSlots([...unique.values()].sort((a,b)=>slotKey(a).localeCompare(slotKey(b))));setDirty(true);};
  function addSingle(e){e.preventDefault();if(!date||!time||date<today()||date>future())return setError("Select a date within the next 180 days.");addSlots([{date,time}]);}
  function addRecurring(e){e.preventDefault();const times=bulkTimes;if(!times.length||times.some(v=>!/^([01]\d|2[0-3]):[0-5]\d$/.test(v)))return setError("Add at least one valid time.");if(!weekdays.length)return setError("Select at least one weekday.");if(!start||!end||start>end||start<today()||end>future())return setError("Choose a future date range within 180 days.");const dates=[];const current=new Date(`${start}T12:00:00`),last=new Date(`${end}T12:00:00`);while(current<=last){if(weekdays.includes(current.getDay()))for(const t of times)dates.push({date:isoLocal(current),time:t});current.setDate(current.getDate()+1);}addSlots(dates);}
  function remove(item){if(bookedKeys.has(slotKey(item)))return;setSlots(v=>v.filter(s=>slotKey(s)!==slotKey(item)));setDirty(true);setSuccess("");}
  async function save(){if(!dirty)return;setSaving(true);setError("");setSuccess("");try{await api("/faculty/availability",{method:"PUT",body:{slots}});setCustom(true);setDirty(false);setSuccess("Faculty availability saved. New student bookings will follow this schedule.");onSaved?.();await reload();setSuccess("Your updated availability is saved.");}catch(e){setError(e.message||"Could not save availability.");}finally{setSaving(false);}}
  async function reset(){if(!window.confirm("Restore your default office hours? Existing pending and approved bookings must remain scheduled."))return;setSaving(true);setError("");try{await api("/faculty/availability",{method:"DELETE"});await reload();setSuccess("Default office hours restored.");onSaved?.();}catch(e){setError(e.message||"Unable to restore defaults.");}finally{setSaving(false);}}
  return <section className="ct-faculty-v37-scheduler">
    <div className="ct-faculty-page-title"><div><span className="ct-faculty-section-overline">YOUR TIME, YOUR RULES</span><h1>Manage availability<span className="csd-wave">.</span></h1><p>Add, remove, and repeat office-hour slots. Students can book only the times you offer.</p></div><span className="ct-faculty-count-chip">{openCount} available · {bookedKeys.size} booked</span></div>
    <div className="ct-v37-schedule-summary"><div><Icon name="shield" size={21}/><span><strong>Faculty-controlled schedule</strong><small>Only your signed-in faculty account can edit these hours.</small></span></div><div className="ct-v37-schedule-actions"><button type="button" onClick={reload} disabled={busy}><Icon name="refresh-cw" size={15}/> Refresh</button><button type="button" onClick={reset} disabled={busy}>Restore defaults</button><button type="button" className="ct-v37-primary" disabled={busy||!dirty} onClick={save}><Icon name="save" size={15}/>{saving?"Saving…":dirty?"Save schedule":"Saved"}</button></div></div>
    {error&&<p className="ct-v37-error" role="alert">{error}</p>}{success&&<p className="ct-v37-success" role="status">{success}</p>}
    <div className="ct-v37-schedule-grid"><div className="ct-faculty-panel ct-v37-scheduler-editor">
      <span className="ct-faculty-section-overline">INDIVIDUAL HOURS</span><h2>Add a vacant consultation slot</h2>
      <form className="ct-v37-add-row" onSubmit={addSingle}><div className="ct48-field"><span>Date</span><DatePicker label="Date" min={today()} max={future()} value={date} onChange={setDate}/></div><div className="ct48-field"><span>Time</span><FacultyTimePicker value={time} onChange={setTime}/></div><button className="ct-v37-primary" type="submit" disabled={busy}><Icon name="plus" size={16}/> Add slot</button></form>
      <span className="ct-faculty-section-overline">REPEAT WEEKLY</span><h2>Set a repeating schedule</h2><p>Choose the dates, days of the week, and times you want to offer.</p>
      <form onSubmit={addRecurring}><div className="ct-v37-add-row"><div className="ct48-field"><span>1. Start date</span><DatePicker label="Start date" min={today()} max={future()} value={start} onChange={v=>{setStart(v);if(v>end)setEnd(v);}}/></div><div className="ct48-field"><span>End date</span><DatePicker label="End date" min={start} max={future()} value={end} onChange={setEnd}/></div></div>
      <strong className="ct48-step">2. Repeat on these days</strong><div className="ct-v37-weekdays">{DAY_OPTIONS.map((d,i)=><label key={d}><input type="checkbox" checked={weekdays.includes(i)} onChange={e=>setWeekdays(v=>e.target.checked?[...v,i]:v.filter(x=>x!==i))}/><span>{d}</span></label>)}</div>
      <div className="ct48-recurring"><strong className="ct48-step">3. Choose consultation times</strong><p>Add each time using the picker. Select × to remove it.</p><div className="ct48-time-add"><FacultyTimePicker value={bulkTime} onChange={setBulkTime}/><button type="button" className="ct-v37-primary" disabled={bulkTimes.includes(bulkTime)} onClick={()=>setBulkTimes(v=>[...v,bulkTime].sort())}>+ Add time</button></div><div className="ct48-time-chips">{bulkTimes.map(t=><button type="button" key={t} onClick={()=>setBulkTimes(v=>v.filter(x=>x!==t))} aria-label={`Remove ${displayTime(t)}`}>{displayTime(t)} <span>×</span></button>)}</div><p className="ct48-preview" role="status">{repeatCount} potential slots before duplicates are removed. Add them, then save your schedule.</p></div><button type="submit" disabled={busy} className="ct-v37-primary"><Icon name="calendar-plus" size={16}/> Add recurring slots</button></form>
    </div><div className="ct-faculty-panel ct-v37-slot-panel"><div className="ct-v37-slot-heading"><div><span className="ct-faculty-section-overline">CURRENT AVAILABILITY</span><h2>{rows.length} scheduled slots</h2><p>{custom?"Custom availability":"Default availability"} · Booked slots cannot be removed.</p></div>{dirty&&<span className="ct-v37-unsaved">Unsaved changes</span>}</div>
      {loading?<p>Loading slots…</p>:rows.length?<div className="ct-v37-slot-list">{rows.map(slot=><div className="ct-v37-slot" key={slotKey(slot)}><span><Icon name="calendar" size={16}/><strong>{displayDate(slot.date)}</strong><small>{displayTime(slot.time)}</small></span>{bookedKeys.has(slotKey(slot))?<em>Reserved</em>:<button type="button" onClick={()=>remove(slot)} disabled={busy} title="Remove this slot" aria-label={`Remove ${displayDate(slot.date)} ${displayTime(slot.time)}`}><Icon name="x" size={16}/></button>}</div>)}</div>:<div className="ct-v37-zero">No hours available yet. Add individual slots or a recurring schedule.</div>}
    </div></div>
    <p className="ct-v37-schedule-tip"><Icon name="info" size={16}/> Availability changes are not applied until you click <strong>Save schedule</strong>. Existing requests remain protected.</p>
  </section>;
}
