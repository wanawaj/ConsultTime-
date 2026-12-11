import { useEffect, useId, useRef, useState } from "react";
import Icon from "./Icon.jsx";

export function GlassSelect({ label, value, options, onChange }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null), trigger = useRef(null), id = useId();
  useEffect(() => {
    if (!open) return;
    const dismiss = e => { if (!ref.current?.contains(e.target)) setOpen(false); };
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [open]);
  return <div className="ct48-select" ref={ref} onKeyDown={e=>{if(e.key==="Escape" && open){e.stopPropagation();setOpen(false);trigger.current?.focus();}}}>
    <button ref={trigger} type="button" className="ct48-select-trigger" aria-expanded={open} aria-controls={open?id:undefined} onClick={()=>setOpen(v=>!v)}>
      <span>{label && <small>{label}</small>}{options.find(o=>o.value===value)?.label || value}</span><Icon name="chevron-down" size={15}/>
    </button>
    {open && <div id={id} className="ct48-select-menu" role="group" aria-label={label||"Choices"}>
      {options.map(o=><button type="button" key={o.value} aria-pressed={value===o.value} onClick={()=>{onChange(o.value);setOpen(false);trigger.current?.focus();}}>{o.label}{value===o.value && <Icon name="check" size={15}/>}</button>)}
    </div>}
  </div>;
}
const pad=n=>String(n).padStart(2,"0");
export const timeLabel=t=>{const [h,m]=t.split(":").map(Number);return `${h%12||12}:${pad(m)} ${h<12?"AM":"PM"}`;};
export function FacultyTimePicker({ value, onChange }) {
  const [open,setOpen]=useState(false), ref=useRef(null), trigger=useRef(null);
  const [h,m]=value.split(":").map(Number);
  useEffect(()=>{if(!open)return;const close=e=>{if(!ref.current?.contains(e.target))setOpen(false);};document.addEventListener("pointerdown",close);return()=>document.removeEventListener("pointerdown",close);},[open]);
  return <div className="ctv31-picker ct48-time" ref={ref} onKeyDown={e=>{if(e.key==="Escape"&&open){e.stopPropagation();setOpen(false);trigger.current?.focus();}}}>
    <button type="button" ref={trigger} className="ctv31-picker-trigger" aria-expanded={open} onClick={()=>setOpen(v=>!v)}><Icon name="clock" size={16}/><span>{timeLabel(value)}</span><Icon name="chevron-down" size={16}/></button>
    {open&&<div className="ctv31-picker-popup ct48-time-popup" role="group" aria-label="Choose time"><div className="ct48-time-cols">
      {[{label:"Hour",values:Array.from({length:12},(_,i)=>i+1),active:h%12||12,change:n=>onChange(`${pad(n%12+(h>=12?12:0))}:${pad(m)}`)}, {label:"Minute",values:Array.from({length:60},(_,i)=>i),active:m,change:n=>onChange(`${pad(h)}:${pad(n)}`)}, {label:"Period",values:["AM","PM"],active:h<12?"AM":"PM",change:n=>onChange(`${pad(h%12+(n==="PM"?12:0))}:${pad(m)}`)}].map(c=><div key={c.label}><small>{c.label}</small><div className="ct48-time-scroll">{c.values.map(n=><button key={n} type="button" aria-pressed={n===c.active} onClick={()=>c.change(n)}>{typeof n==="number"?pad(n):n}</button>)}</div></div>)}
    </div><button type="button" className="ctv31-time-done" onClick={()=>{setOpen(false);trigger.current?.focus();}}>Done · {timeLabel(value)}</button></div>}
  </div>;
}
