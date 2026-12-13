import {Children,useEffect,useId,useRef,useState} from 'react';
import Icon from './Icon.jsx';
import '../styles/consultation-v51.css';

// Keep form validation and the original controlled-select contract while rendering a themed menu.
export function GlassSelectV51({children,value,onChange,required,disabled,'aria-label':ariaLabel}){
 const options=Children.toArray(children).filter(o=>o?.type==='option').map(o=>({value:String(o.props.value??o.props.children),label:o.props.children,disabled:o.props.disabled}));
 const [open,setOpen]=useState(false),root=useRef(null),trigger=useRef(null),menu=useRef(null),id=useId();
 const current=String(value??'');
 useEffect(()=>{if(!open)return;const close=e=>{if(!root.current?.contains(e.target))setOpen(false);};document.addEventListener('pointerdown',close);return()=>document.removeEventListener('pointerdown',close);},[open]);
 useEffect(()=>{if(open) (menu.current?.querySelector('[aria-selected="true"]:not(:disabled)')||menu.current?.querySelector('button:not(:disabled)'))?.focus();},[open]);
 function choose(v){onChange?.({target:{value:v}});setOpen(false);trigger.current?.focus();}
 function keys(e){if(e.key==='Escape'&&open){e.preventDefault();e.stopPropagation();setOpen(false);trigger.current?.focus();}else if(e.key==='Tab'){setOpen(false);}else if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){e.preventDefault();if(!open){setOpen(true);return;}const items=[...menu.current.querySelectorAll('button:not(:disabled)')];if(!items.length)return;const i=items.indexOf(document.activeElement);items[e.key==='Home'?0:e.key==='End'?items.length-1:(i+(e.key==='ArrowDown'?1:-1)+items.length)%items.length]?.focus();}}
 return <div className="ct51-select" ref={root} onKeyDown={keys}>
  <select className="ct51-native" aria-hidden="true" tabIndex={-1} required={required} disabled={disabled} value={current} onChange={onChange} onInvalid={()=>trigger.current?.focus()}>{children}</select>
  <button ref={trigger} type="button" className="ct51-trigger" disabled={disabled} aria-label={ariaLabel} aria-haspopup="listbox" aria-expanded={open} aria-controls={id} onClick={()=>setOpen(v=>!v)}><span>{options.find(o=>o.value===current)?.label??current??'Choose'}</span><Icon name="chevron-down" size={16}/></button>
  {open&&<div className="ct51-menu" role="listbox" id={id} ref={menu} aria-label={ariaLabel||'Options'}>{options.map(o=><button type="button" role="option" key={o.value} aria-selected={current===o.value} disabled={o.disabled} onClick={()=>choose(o.value)}><span>{o.label}</span>{o.value===current&&<Icon name="check" size={15}/>}</button>)}</div>}
 </div>;
}
export function GlassMonthV51({value,onChange}){
 const now=new Date(),year=Number(value?.slice(0,4))||now.getFullYear(),month=value?.slice(5,7)||'01';
 return <div className="ct51-month"><GlassSelectV51 aria-label="Report month" value={month} onChange={e=>onChange({target:{value:`${year}-${e.target.value}`}})}>{Array.from({length:12},(_,i)=><option key={i} value={String(i+1).padStart(2,'0')}>{new Date(2020,i,1).toLocaleDateString('en-PH',{month:'long'})}</option>)}</GlassSelectV51><GlassSelectV51 aria-label="Report year" value={String(year)} onChange={e=>onChange({target:{value:`${e.target.value}-${month}`}})}>{Array.from({length:Math.max(now.getFullYear()+2,year)-Math.min(2000,year)+1},(_,i)=>Math.min(2000,year)+i).reverse().map(y=><option key={y} value={String(y)}>{y}</option>)}</GlassSelectV51></div>;
}
export function useGlassConfirmV51(){
 const [request,setRequest]=useState(null),ref=useRef(null);
 useEffect(()=>{if(request&&!ref.current?.open)ref.current?.showModal();},[request]);
 const ask=(message,action)=>setRequest({message,action});
 const close=()=>{ref.current?.close();setRequest(null);};
 const dialog=request&&<dialog ref={ref} className="ct51-dialog" aria-labelledby="ct51-confirm-heading" onCancel={e=>{e.preventDefault();close();}} onClick={e=>{if(e.target===e.currentTarget)close();}}><div className="ct51-dialog-inner"><span className="ct51-dialog-icon"><Icon name="alert-circle" size={24}/></span><h2 id="ct51-confirm-heading">Confirm changes</h2><p>{request.message}</p><div className="ct51-actions"><button type="button" autoFocus onClick={close}>Cancel</button><button type="button" className="ct51-primary" onClick={()=>{const action=request.action;close();action();}}>Confirm</button></div></div></dialog>;
 return [ask,dialog];
}
