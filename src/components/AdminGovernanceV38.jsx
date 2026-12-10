import {useEffect,useMemo,useState} from 'react';
import {api} from '../services/api.js';
import Icon from './Icon.jsx';
import {WMSU_PROGRAMS} from '../data/wmsuPrograms.js';
import '../styles/consulttime-admin-v38.css';
const POSITIONS=['Instructor','Assistant Professor','Associate Professor','Professor','University Professor','Department Chair','Program Coordinator','Dean','Associate Dean','Administrative Staff','Other'];
const blank={role:'student',firstName:'',lastName:'',middleName:'',email:'',studentId:'',college:'',program:'',yearLevel:'1st Year',department:'',position:'Instructor',password:'',verified:false};
const YEARS=['1st Year','2nd Year','3rd Year','4th Year','5th Year','6th Year'];
const safeDate=t=>t?new Date(t).toLocaleString('en-PH',{year:'numeric',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}):'—';
function Confirmation({description,onConfirm,onCancel,working}){return <div className="ctv38-scrim" onMouseDown={e=>{if(e.target===e.currentTarget)onCancel();}}><section className="ctv38-confirm" role="dialog" aria-modal="true" aria-labelledby="ctv38-confirm-title"><span className="ctv38-confirm-icon"><Icon name="shield" size={24}/></span><h2 id="ctv38-confirm-title">Confirm administrative action</h2><p>{description}</p><div className="ctv38-actions"><button type="button" onClick={onCancel} disabled={working}>Cancel</button><button type="button" className="ctv38-primary" disabled={working} onClick={onConfirm}>{working?'Applying…':'Confirm action'}</button></div></section></div>}
function AccountFields({value,onChange,isEdit}){
  const change=(field,val)=>onChange(v=>({...v,[field]:val,...(field==='college'?{program:''}:{})}));
  return <div className="ctv38-fields">
    {!isEdit&&<label>Account role<select value={value.role} onChange={e=>change('role',e.target.value)}><option value="student">Student</option><option value="faculty">Faculty</option></select></label>}
    <label>First name<input required value={value.firstName} maxLength={80} onChange={e=>change('firstName',e.target.value)}/></label>
    <label>Last name<input required value={value.lastName} maxLength={80} onChange={e=>change('lastName',e.target.value)}/></label>
    <label>Middle name<input value={value.middleName||''} maxLength={80} onChange={e=>change('middleName',e.target.value)}/></label>
    <label>University email<input required type="email" maxLength={160} value={value.email} onChange={e=>change('email',e.target.value)}/></label>
    {value.role==='student'?<>
      <label>Student ID<input required placeholder="0000-00000" pattern="[0-9]{4}-[0-9]{5}" value={value.studentId||''} onChange={e=>change('studentId',e.target.value)}/></label>
      <label>College<select required value={value.college||''} onChange={e=>change('college',e.target.value)}><option value="">Choose college</option>{Object.keys(WMSU_PROGRAMS).map(c=><option key={c} value={c}>{c}</option>)}</select></label>
      <label>Program<select required disabled={!value.college} value={value.program||''} onChange={e=>change('program',e.target.value)}><option value="">Choose program</option>{(WMSU_PROGRAMS[value.college]||[]).map(p=><option key={p} value={p}>{p}</option>)}</select></label>
      <label>Year level<select value={value.yearLevel||'1st Year'} onChange={e=>change('yearLevel',e.target.value)}>{YEARS.map(y=><option key={y}>{y}</option>)}</select></label>
    </>:<>
      <label>Department<input required value={value.department||''} maxLength={120} onChange={e=>change('department',e.target.value)}/></label>
      <label>Faculty position<select value={value.position||'Instructor'} onChange={e=>change('position',e.target.value)}>{POSITIONS.map(p=><option key={p} value={p}>{p}</option>)}</select></label>
    </>}
    {!isEdit&&<><label>Temporary password<input required type="password" autoComplete="new-password" minLength={8} value={value.password} onChange={e=>change('password',e.target.value)}/><small>8+ characters; upper/lowercase, number and symbol.</small></label><label className="ctv38-check"><input type="checkbox" checked={!!value.verified} onChange={e=>change('verified',e.target.checked)}/> Mark email verified (administrator attestation)</label></>}
  </div>;
}
export default function AdminGovernanceV38({view}){
  const [users,setUsers]=useState([]),[audit,setAudit]=useState([]),[term,setTerm]=useState(null),[history,setHistory]=useState([]);
  const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState('');
  const [query,setQuery]=useState(''),[filter,setFilter]=useState('all'),[editor,setEditor]=useState(null),[draft,setDraft]=useState(blank),[confirm,setConfirm]=useState(null);
  const [year,setYear]=useState(`${new Date().getFullYear()}-${new Date().getFullYear()+1}`),[semester,setSemester]=useState('1st Semester');
  const load=async()=>{setLoading(true);setError('');try{
    if(view==='accounts'){const r=await api('/admin/users');setUsers(r.users||[]);}
    else if(view==='academic'){const r=await api('/admin/academic');setTerm(r.active);setHistory(r.history||[]);if(r.active){setYear(r.active.schoolYear);setSemester(r.active.semester);}}
    else if(view==='audit'){const r=await api('/admin/audit');setAudit(r.events||[]);}
  }catch(e){setError(e.message);}finally{setLoading(false);}};
  useEffect(()=>{load();},[view]);
  const visible=useMemo(()=>users.filter(u=>(filter==='all'||u.role===filter||u.accountStatus===filter)&&[u.firstName,u.lastName,u.email,u.studentId,u.college,u.program,u.department,u.position].join(' ').toLowerCase().includes(query.toLowerCase())).slice(0,300),[users,query,filter]);
  const startAdd=()=>{setDraft({...blank});setEditor('new');setError('');setMessage('');};
  const startEdit=u=>{setDraft({...u});setEditor(u.id);setError('');setMessage('');};
  const saveAccount=async e=>{e.preventDefault();setBusy(true);setError('');try{
    if(editor==='new')await api('/admin/users',{method:'POST',body:draft});
    else await api(`/admin/users/${encodeURIComponent(editor)}`,{method:'PATCH',body:{...draft,action:'edit'}});
    setEditor(null);setMessage(editor==='new'?'Account created.':'Account updated.');await load();
  }catch(e){setError(e.message);}finally{setBusy(false);}};
  const action=(u,action)=>setConfirm({description:`${action==='suspend'?'Suspend':action==='activate'?'Activate':'Verify'} ${u.firstName} ${u.lastName} (${u.email})? This action is recorded in the audit log.`,run:()=>api(`/admin/users/${encodeURIComponent(u.id)}`,{method:'PATCH',body:{action}})});
  const applyConfirmed=async()=>{if(!confirm)return;setBusy(true);setError('');try{await confirm.run();setConfirm(null);setMessage('Changes saved and logged.');await load();}catch(e){setError(e.message);setConfirm(null);}finally{setBusy(false);}};
  const saveTerm=e=>{e.preventDefault();setConfirm({description:`Set ${year}, ${semester} as the active academic term? Historical consultation records will be preserved.`,run:()=>api('/admin/academic',{method:'PUT',body:{schoolYear:year,semester}})});};
  return <div className="ctv38-root">
    <div className="ctv38-heading"><div><span>ADMINISTRATION · {view.toUpperCase()}</span><h2>{view==='accounts'?'Account management':view==='academic'?'Academic year & semester':'Activity audit log'}</h2><p>{view==='accounts'?'Create, update, verify, activate and suspend registered users.':view==='academic'?'Set the active term without deleting earlier records.':'Review significant administrator actions and their timestamps.'}</p></div><button type="button" onClick={load} disabled={loading||busy}><Icon name="refresh-cw" size={16}/> Refresh</button></div>
    {error&&<div role="alert" className="ctv38-notice error">{error}</div>}{message&&<div role="status" className="ctv38-notice">{message}</div>}
    {view==='accounts'&&<>
      <div className="ctv38-summary"><div><small>Accounts</small><strong>{users.length}</strong></div><div><small>Students</small><strong>{users.filter(u=>u.role==='student').length}</strong></div><div><small>Faculty</small><strong>{users.filter(u=>u.role==='faculty').length}</strong></div><div><small>Suspended</small><strong>{users.filter(u=>u.accountStatus==='suspended').length}</strong></div></div>
      <div className="ctv38-toolbar"><input type="search" placeholder="Search name, email, ID, department…" value={query} onChange={e=>setQuery(e.target.value)}/><select aria-label="Filter users" value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">All accounts</option><option value="student">Students</option><option value="faculty">Faculty</option><option value="active">Active</option><option value="suspended">Suspended</option></select><button type="button" className="ctv38-primary" onClick={startAdd}><Icon name="plus" size={16}/> Add account</button></div>
      <div className="ctv38-table-wrap"><table><thead><tr><th>Account</th><th>Details</th><th>Status</th><th>Actions</th></tr></thead><tbody>{visible.map(u=><tr key={u.id}><td><div className="ctv38-user"><span>{u.firstName?.[0]}{u.lastName?.[0]}</span><div><strong>{u.firstName} {u.lastName}</strong><small>{u.email}</small></div></div></td><td>{u.role==='faculty'?<>{u.position||'Faculty'} · {u.department||'—'}</>:u.role==='student'?<>{u.program||'Student'}<small>{u.studentId}</small></>:'Administrator'}</td><td><span className={`ctv38-pill ${u.accountStatus==='suspended'?'warning':'success'}`}>{u.accountStatus||'active'}</span><small>{u.emailVerifiedAt?'Verified':'Unverified'}</small></td><td><div className="ctv38-row-actions">{u.role!=='admin'&&<><button type="button" onClick={()=>startEdit(u)}>Edit</button>{!u.emailVerifiedAt&&<button type="button" onClick={()=>action(u,'verify')}>Verify</button>}<button type="button" onClick={()=>action(u,u.accountStatus==='suspended'?'activate':'suspend')}>{u.accountStatus==='suspended'?'Activate':'Suspend'}</button></>}</div></td></tr>)}</tbody></table>{!loading&&!visible.length&&<p className="ctv38-empty">No matching accounts.</p>}{loading&&<p className="ctv38-empty">Loading accounts…</p>}</div>
    </>}
    {view==='academic'&&<div className="ctv38-two-col"><section className="ctv38-panel"><span className="ctv38-overline">ACTIVE TERM</span><h3>{term?`${term.schoolYear} · ${term.semester}`:'No active term configured'}</h3><form onSubmit={saveTerm} className="ctv38-form"><label>School year (YYYY-YYYY)<input value={year} required pattern="20[0-9]{2}-20[0-9]{2}" onChange={e=>setYear(e.target.value)}/></label><label>Semester<select value={semester} onChange={e=>setSemester(e.target.value)}><option>1st Semester</option><option>2nd Semester</option><option>Summer</option></select></label><button type="submit" className="ctv38-primary" disabled={busy}>Set active academic term</button></form></section><section className="ctv38-panel"><span className="ctv38-overline">HISTORICAL SETTINGS</span><h3>Previous academic terms</h3>{history.length?history.map(h=><div className="ctv38-history" key={h.id}><strong>{h.schoolYear} · {h.semester}</strong><small>{safeDate(h.changedAt)}</small></div>):<p>No historical academic terms yet.</p>}</section></div>}
    {view==='audit'&&<section className="ctv38-panel"><div className="ctv38-audit-heading"><span className="ctv38-overline">SECURITY AND ADMINISTRATIVE HISTORY</span><strong>{audit.length} entries</strong></div>{audit.length?<div className="ctv38-audit-list">{audit.map(event=><article key={event.id}><span className="ctv38-audit-icon"><Icon name="shield" size={17}/></span><div><strong>{event.action.replaceAll('.',' · ')}</strong><p>{event.details||event.targetType||'System activity'}</p><small>Performed by {event.actorName||'System'} · {safeDate(event.createdAt)}</small></div></article>)}</div>:<div className="ctv38-empty">{loading?'Loading activity…':'No audit entries yet.'}</div>}</section>}
    {editor&&<div className="ctv38-scrim"><section className="ctv38-editor" role="dialog" aria-modal="true" aria-labelledby="ctv38-editor-title"><header><div><span className="ctv38-overline">ACCOUNT DETAILS</span><h2 id="ctv38-editor-title">{editor==='new'?'Create new account':'Edit registered account'}</h2></div><button type="button" onClick={()=>setEditor(null)} aria-label="Close editor"><Icon name="x" size={19}/></button></header><form onSubmit={saveAccount}><AccountFields value={draft} onChange={setDraft} isEdit={editor!=='new'}/><div className="ctv38-actions"><button type="button" onClick={()=>setEditor(null)}>Cancel</button><button className="ctv38-primary" disabled={busy}>{busy?'Saving…':'Save account'}</button></div></form></section></div>}
    {confirm&&<Confirmation description={confirm.description} onCancel={()=>setConfirm(null)} working={busy} onConfirm={applyConfirmed}/>}
  </div>;
}
