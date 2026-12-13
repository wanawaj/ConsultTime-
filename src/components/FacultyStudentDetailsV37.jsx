import {ConsultationRecordV51} from "./ConsultationToolsV50.jsx";
import { useEffect, useState } from "react";
import { api } from "../services/api.js";
import Icon from "./Icon.jsx";
const dateNice=s=>s?new Date(`${s}T12:00:00`).toLocaleDateString("en-PH",{weekday:"long",month:"long",day:"numeric",year:"numeric"}):"Not provided";
const label=(text,value)=><div className="ct-v37-detail-row"><dt>{text}</dt><dd>{value||"Not provided"}</dd></div>;
export default function FacultyStudentDetailsV37({studentId,appointment,onClose,onMessage,refresh}){
  const [student,setStudent]=useState(null),[error,setError]=useState(""),[loading,setLoading]=useState(true);
  useEffect(()=>{let mounted=true;setStudent(null);setError("");setLoading(true);api(`/students/${encodeURIComponent(studentId)}`).then(data=>{if(mounted)setStudent(data.student);}).catch(e=>{if(mounted)setError(e.message||"Cannot load student profile.");}).finally(()=>{if(mounted)setLoading(false);});return()=>{mounted=false;};},[studentId]);
  useEffect(()=>{const onKey=e=>{if(e.key==='Escape'&&!e.defaultPrevented)onClose();};window.addEventListener('keydown',onKey);return()=>window.removeEventListener('keydown',onKey);},[onClose]);
  const studentName=student?[student.firstName,student.middleName,student.lastName].filter(Boolean).join(' '):appointment?.studentName||'Student';
  return <div className="ct-v37-modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)onClose();}}><section className="ct-v37-student-modal" role="dialog" aria-modal="true" aria-label="Student profile and consultation details">
    <header className="ct-v37-modal-header"><div><span>CONSULTTIME · STUDENT RECORD</span><h2>{appointment?"Consultation details":"Student profile"}</h2></div><button type="button" onClick={onClose} aria-label="Close details"><Icon name="x" size={20}/></button></header>
    {loading&&<p className="ct-v37-detail-loading">Loading authorized student information…</p>}{error&&<p role="alert" className="ct-v37-error">{error}</p>}
    {(student||appointment)&&<div className="ct-v37-modal-scroll">
      <div className="ct-v37-student-header"><span className="ct-v37-student-avatar">{student?.profilePhoto?<img alt="" src={student.profilePhoto}/>:studentName.slice(0,1)}</span><div><strong>{studentName}</strong><small>{student?.program||"Student"}{student?.yearLevel?` · ${student.yearLevel}`:""}</small></div></div>
      {student&&<><h3>Student information</h3><dl className="ct-v37-detail-grid">{label('Student ID',student.studentId)}{label('University email',student.email)}{label('College',student.college)}{label('Program',student.program)}{label('Year level',student.yearLevel)}{label('Contact number',student.phoneNumber)}</dl>{student.aboutMe&&<div className="ct-v37-detail-notes"><strong>About student</strong><p>{student.aboutMe}</p></div>}</>}
      {appointment&&<><h3>Consultation request</h3><dl className="ct-v37-detail-grid">{label('Topic',appointment.topic)}{label('Attendees',(appointment.attendees?.length?appointment.attendees:[appointment.studentName]).filter(Boolean).join(' · '))}{label('Date',dateNice(appointment.date))}{label('Time',appointment.time)}{label('Current status',appointment.status)}{label('Submitted',appointment.createdAt?new Date(appointment.createdAt).toLocaleString('en-PH'):null)}</dl><div className="ct-v37-detail-notes"><strong>Student's consultation message / notes</strong><p>{appointment.notes||"No additional notes were provided."}</p></div></>}
      {appointment&&<ConsultationRecordV51 key={appointment.id+':'+(appointment.updatedAt||'')} a={appointment} role="faculty" refresh={refresh}/>}
    </div>}
    <footer className="ct-v37-modal-actions"><button type="button" className="ct-v37-secondary" onClick={onClose}>Close</button><button type="button" className="ct-v37-secondary" disabled={!student||loading} onClick={()=>onMessage(student)}><Icon name="message-square" size={16}/> Message student</button></footer>
  </section></div>;
}
