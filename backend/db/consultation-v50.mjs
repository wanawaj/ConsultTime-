import crypto from 'node:crypto';
export const ACTIVE=['Pending','Approved'];
export const fail=(status,message)=>Object.assign(new Error(message),{status});
export function campusDate(now=Date.now()){return new Date(Number(now)+8*3600000).toISOString().slice(0,10);}
export function validSlot(date,time,now=Date.now()){
 return typeof date==='string' && /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date+'T12:00:00Z')) && new Date(date+'T12:00:00Z').toISOString().slice(0,10)===date && date>campusDate(now) && typeof time==='string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(time);
}
export function meetingLink(value){if(!value)return '';try{const u=new URL(value);if(u.protocol==='https:'&&!u.username&&!u.password&&(u.hostname==='meet.google.com'||u.hostname==='zoom.us'||u.hostname.endsWith('.zoom.us'))&&value.length<=500)return u.href;}catch{}throw fail(400,'Use a valid HTTPS Google Meet or Zoom link.');}
export async function transaction(pool,fn){const c=await pool.connect();try{await c.query('BEGIN');const result=await fn(c);await c.query('COMMIT');return result;}catch(e){await c.query('ROLLBACK').catch(()=>{});throw e;}finally{c.release();}}
export async function bookingLocks(c,student,faculty){for(const key of [`student-booking:${student}`,`faculty-schedule:${faculty}`])await c.query('SELECT pg_advisory_xact_lock(hashtext($1))',[key]);}
export async function enforceActiveLimit(c,student){const {rows}=await c.query("SELECT count(*)::int AS n FROM ct_appointments WHERE student_id=$1 AND status IN ('Pending','Approved')",[student]);if(rows[0].n>=2)throw fail(409,'You already have two active consultations. Complete or cancel one before booking again.');}
export function canTransition(role,from,to){return role==='student'?ACTIVE.includes(from)&&to==='Cancelled':role==='faculty'&&((from==='Pending'&&['Approved','Declined','Cancelled'].includes(to))||(from==='Approved'&&['Completed','Cancelled','No-show'].includes(to)));}
export async function releaseWaitlist(c,appt,scheduleFor,notify){
 if(!validSlot(appt.date,appt.time))return;
 const offered=(await scheduleFor(appt.facultyId,c)).slots.some(s=>s.date===appt.date&&s.time===appt.time);if(!offered)return;
 const {rowCount}=await c.query("SELECT 1 FROM ct_appointments WHERE faculty_id=$1 AND slot_date=$2 AND slot_time=$3 AND status IN ('Pending','Approved')",[appt.facultyId,appt.date,appt.time]);if(rowCount)return;
 const {rows}=await c.query(`UPDATE ct_waitlist w SET notified_at=NOW() FROM ct_users u WHERE w.student_id=u.id AND u.account_status='active' AND u.email_verified_at IS NOT NULL AND w.faculty_id=$1 AND w.slot_date=$2 AND w.slot_time=$3 AND w.notified_at IS NULL RETURNING w.id,w.student_id`,[appt.facultyId,appt.date,appt.time]);
 for(const w of rows)await notify(w.student_id,'consultation.waitlist','A consultation slot is open',`${appt.date} at ${appt.time} is available again. Book it from your student dashboard; availability is first come, first served.`, 'schedule',appt.facultyId,`waitlist:${w.id}`,c);
}
export async function reminders(pool,recipient=null){await pool.query(`INSERT INTO ct_notifications(id,recipient_id,event_key,event_type,title,message,entity_type,entity_id)
 SELECT md5('reminder:'||a.id||':'||a.slot_date||':'||a.slot_time||':'||r.id),r.id,'reminder:'||a.id||':'||a.slot_date||':'||a.slot_time||':'||r.id,'consultation.reminder','Upcoming consultation','Your consultation "'||left(a.topic,120)||'" is scheduled for '||a.slot_date||' at '||a.slot_time||' (Philippine time).','consultation',a.id
 FROM ct_appointments a CROSS JOIN LATERAL (VALUES(a.student_id),(a.faculty_id)) r(id) WHERE a.status='Approved' AND ($1::text IS NULL OR r.id=$1) AND (a.slot_date+a.slot_time::time) AT TIME ZONE 'Asia/Manila' BETWEEN NOW() AND NOW()+INTERVAL '24 hours' ON CONFLICT(event_key) DO NOTHING`,[recipient]);}
