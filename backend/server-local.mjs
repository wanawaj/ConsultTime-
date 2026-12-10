import {handleLocalAdmin,handleLocalAdminOtp,startLocalAdminChallenge} from './admin-v38-local.mjs';
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import crypto from 'node:crypto'
import { promisify } from 'node:util'
import { validPassword } from '../src/utils/passwordRules.js'
import { validStudentId } from '../src/utils/studentId.js'
import { validWmsuProgram } from '../src/data/wmsuPrograms.js'

// This server is a LOCAL development reference, not a production auth service.
const scrypt = promisify(crypto.scrypt)
const dirname = path.dirname(fileURLToPath(import.meta.url))
const dataDir = path.join(dirname, 'data')
const dataPath = path.join(dataDir, 'dev-db.json')
const port = Number(process.env.API_PORT || 3001)
fs.mkdirSync(dataDir, { recursive: true })

async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex')
  const hash = (await scrypt(password, salt, 64)).toString('hex')
  return `${salt}:${hash}`
}
async function verifyPassword(password, stored) {
  const [salt, hash] = (stored || '').split(':')
  if (!salt || !hash) return false
  const check = await scrypt(password, salt, 64)
  const expected = Buffer.from(hash, 'hex')
  return expected.length === check.length && crypto.timingSafeEqual(expected, check)
}
const isoDay = (d) => d.toISOString().slice(0, 10)
function buildSlots() {
  const dates = []
  for (let i = 1; i <= 24; i++) {
    const d = new Date(Date.now() + i * 86400000)
    if (d.getUTCDay() === 0 || d.getUTCDay() === 6) continue
    dates.push(isoDay(d))
  }
  return dates.flatMap(date => ['09:00','10:30','13:00','14:30'].map(time => ({ date, time })))
}
async function seed() {
  const users = [
    { id: 'faculty-1', role: 'faculty', firstName: 'Alex', lastName: 'Reyes', email: 'faculty@consulttime.local', department: 'Computer Science' },
    { id: 'faculty-2', role: 'faculty', firstName: 'Jamie', lastName: 'Santos', email: 'faculty2@consulttime.local', department: 'Information Technology' },
    { id: 'admin-1', role: 'admin', firstName: 'System', lastName: 'Administrator', email: 'admin@consulttime.local' },
  ]
  for (const user of users) user.passwordHash = await hashPassword('DemoPass123!')
  return { version: 1, users, appointments: [], notifications: [], messages: [] }
}
const db = fs.existsSync(dataPath) ? JSON.parse(fs.readFileSync(dataPath, 'utf8')) : await seed()
db.notifications ||= []
db.messages ||= []
db.facultySchedules ||= {}
db.academicHistory ||= [];db.auditLogs ||= [];
function audit(actor,action,targetType,targetId,details){db.auditLogs.unshift({id:crypto.randomUUID(),actorId:actor.id,actorName:`${actor.firstName} ${actor.lastName}`,action,targetType,targetId,details,createdAt:new Date().toISOString()});save();}

function save() {
  const tmp = `${dataPath}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2), { mode: 0o600 })
  fs.renameSync(tmp, dataPath)
}
if (!fs.existsSync(dataPath)) save()
const sessions = new Map()
function cleanUser(user) {
  if (!user) return null
  const { passwordHash, ...safe } = user
  return safe
}
function getCookie(req, key) {
  return (req.headers.cookie || '').split(';').map(x => x.trim()).find(x => x.startsWith(`${key}=`))?.slice(key.length + 1)
}
function currentUser(req) {
  const token = getCookie(req, 'consulttime_session')
  const session = sessions.get(token)
  if (!session) return null
  if (session.expiration < Date.now()) { sessions.delete(token); return null }
  const person=db.users.find(x => x.id === session.userId) || null
  return person?.accountStatus==='suspended' ? null : person
}
function send(res, status, value, headers={}) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers })
  res.end(JSON.stringify(value))
}
const bad = (res, message, code=400) => send(res, code, { error: message })
async function bodyJSON(req) {
  let chunks = []
  let total = 0
  for await (const chunk of req) {
    total += chunk.length
    if (total > 650_000) throw new Error('Request too large.')
    chunks.push(chunk)
  }
  const raw = Buffer.concat(chunks).toString('utf8')
  if (!raw) return {}
  try { return JSON.parse(raw) }
  catch { throw new Error('Invalid request data.') }
}
const validEmail = (text) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text || '') && text.length <= 160
const textField = (v, max=200) => String(v || '').trim().slice(0,max)

// Student profile images are compressed client-side and restricted to raster data URLs.
function profileImage(value, maxLength) {
  if (value == null || value === "") return "";
  if (typeof value !== "string" || value.length > maxLength || !/^data:image\/(?:webp|png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(value)) {
    throw Object.assign(new Error("Choose a smaller PNG, JPEG or WebP photo."), { status: 400 });
  }
  return value;
}
function profileUpdate(data, email) {
  const phoneNumber = textField(data.phoneNumber, 25);
  const backupEmail = textField(data.backupEmail, 160).toLowerCase();
  if (phoneNumber && !/^(?:09\d{9}|\+639\d{9})$/.test(phoneNumber.replace(/[\s-]/g, "")))
    throw Object.assign(new Error("Enter a valid phone number."), { status: 400 });
  if (backupEmail && (!validEmail(backupEmail) || backupEmail === String(email).toLowerCase()))
    throw Object.assign(new Error("Enter a different, valid backup email address."), { status: 400 });
  return {
    phoneNumber: phoneNumber.replace(/[\s-]/g, "").replace(/^09/, "+639"),
    backupEmail,
    aboutMe: textField(data.aboutMe, 480),
    profilePhoto: profileImage(data.profilePhoto, 98000),
    coverPhoto: profileImage(data.coverPhoto, 165000),
  };
}

function notify(recipientId,eventType,title,message,entityType="",entityId="") {
  db.notifications.push({id:crypto.randomUUID(),recipientId,eventType,title,message,entityType,entityId,createdAt:new Date().toISOString(),readAt:null,archivedAt:null,deletedAt:null});
  save();
}
// V37: retain existing faculty consultation history in their private activity feed.
if(!db.facultyHistoryV37Backfilled){
  for(const a of db.appointments){
    const type=`consultation.${String(a.status||'Pending').toLowerCase()}`;
    if(db.notifications.some(n=>n.recipientId===a.facultyId&&n.entityId===a.id&&n.eventType===type))continue;
    const verb=a.status==='Approved'?'accepted':a.status==='Declined'?'declined':a.status==='Completed'?'completed':'received';
    db.notifications.push({id:crypto.randomUUID(),recipientId:a.facultyId,eventType:type,
      title:verb==='received'?'New consultation request':`You ${verb} a consultation`,
      message:`${verb==='received'?'You received':'You '+verb} the consultation "${a.topic||'Consultation'}".`,
      entityType:'consultation',entityId:a.id,createdAt:a.updatedAt||a.createdAt||new Date().toISOString(),readAt:null,archivedAt:null,deletedAt:null});
  }
  db.facultyHistoryV37Backfilled=true;save();
}
const messageView = (m) => ({id:m.id, threadId:m.threadId, senderId:m.senderId, recipientId:m.recipientId,
  subject:m.subject,body:m.body,createdAt:m.createdAt,attachmentName:m.attachmentName||"",
  senderName: [db.users.find(u=>u.id===m.senderId)?.firstName,db.users.find(u=>u.id===m.senderId)?.lastName].filter(Boolean).join(" "),
  recipientName: [db.users.find(u=>u.id===m.recipientId)?.firstName,db.users.find(u=>u.id===m.recipientId)?.lastName].filter(Boolean).join(" ")});
// V37: faculty-owned, persistent availability. Only valid future slots are accepted.
function validateFacultySlots(slots) {
  if (!Array.isArray(slots) || slots.length > 300) throw Object.assign(new Error('Maximum 300 availability slots per faculty member.'), {status:400});
  const today = isoDay(new Date());
  const maxDay = isoDay(new Date(Date.now() + 180 * 86400000));
  const unique = new Set();
  for (const entry of slots) {
    const date = entry?.date, time = entry?.time;
    if (typeof date !== 'string' || typeof time !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        !/^([01]\d|2[0-3]):[0-5]\d$/.test(time) || !Number.isFinite(Date.parse(date+'T12:00:00Z')) ||
        isoDay(new Date(date+'T12:00:00Z')) !== date || date < today || date > maxDay) {
      throw Object.assign(new Error('Select real dates within 180 days and valid 24-hour times.'), {status:400});
    }
    unique.add(`${date} ${time}`);
  }
  return [...unique].sort().map(key => ({date:key.slice(0,10),time:key.slice(11)}));
}
function scheduleFor(facultyId) {
  return Object.prototype.hasOwnProperty.call(db.facultySchedules,facultyId) ? db.facultySchedules[facultyId] : buildSlots();
}
function activeBookings(facultyId) {
  return db.appointments.filter(a=>a.facultyId===facultyId&&['Pending','Approved'].includes(a.status));
}
const getFaculty = () => db.users.filter(u => u.role === 'faculty').map(u=>({ id:u.id,role:u.role,firstName:u.firstName,lastName:u.lastName,email:u.email,department:u.department,profilePhoto:u.profilePhoto||'' }))
const getAppointments = user => db.appointments.filter(a => user.role === 'admin' || (user.role === 'faculty' ? a.facultyId === user.id : a.studentId === user.id)).map(a => {
  const faculty = db.users.find(u=>u.id===a.facultyId)
  const student = db.users.find(u=>u.id===a.studentId)
  return { ...a, studentProfilePhoto: student?.profilePhoto || '', facultyName: faculty ? `${faculty.firstName} ${faculty.lastName}` : 'Faculty', studentName: student ? `${student.firstName} ${student.lastName}` : 'Student' }
}).sort((a,b) => b.createdAt.localeCompare(a.createdAt))
const loginAttempts = new Map()

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`)
  const method = req.method
  if (method === 'OPTIONS') return bad(res, 'Not supported.', 405)
  if (!url.pathname.startsWith('/api/')) return bad(res, 'API routes begin with /api.', 404)
  // Prevent cross-site form submissions; Vite development proxy shares the page origin.
  if (['POST','PUT','PATCH','DELETE'].includes(method) && req.headers.origin && new URL(req.headers.origin).host !== req.headers.host) return bad(res, 'Cross-origin request rejected.', 403)
  try {
    if (method === 'GET' && url.pathname === '/api/health') return send(res, 200, { ok: true, mode: 'local-development' })
    if (method === 'GET' && url.pathname === '/api/me') return send(res, 200, { user: cleanUser(currentUser(req)) })

    if (method === 'POST' && url.pathname === '/api/register') {
      const data = await bodyJSON(req)
      const firstName=textField(data.firstName,80), lastName=textField(data.lastName,80)
      const studentId=textField(data.studentId,40), email=textField(data.email,160).toLowerCase()
      const college = textField(data.college, 120), program = textField(data.program, 160), yearLevel = textField(data.yearLevel, 20)
      if (!firstName || !lastName || !studentId || !validEmail(email) || !college || !program || !yearLevel) return bad(res, 'Please complete the required registration details.')
      if (!validStudentId(studentId)) return bad(res, 'Student ID must contain exactly four digits, a hyphen, and five digits (0000-00000).')
      if (!validWmsuProgram(college, program)) return bad(res, 'Choose a program under its WMSU college.')
      if (!['1st Year','2nd Year','3rd Year','4th Year','5th Year','6th Year'].includes(yearLevel)) return bad(res, 'Choose a valid year level.')
      if (!validPassword(data.password)) return bad(res, 'Password needs 8–128 characters, uppercase and lowercase letters, a number, a special character, and no spaces.')
      if (db.users.some(u=>u.email===email || (u.studentId && u.studentId.toLowerCase()===studentId.toLowerCase()))) return bad(res, 'This email or student ID is already registered.',409)
      const user = { id: crypto.randomUUID(), role:'student',firstName,lastName,middleName:textField(data.middleName,80),studentId,email,college,program,yearLevel,passwordHash:await hashPassword(data.password) }
      db.users.push(user); save()
      const token = crypto.randomBytes(32).toString('hex'); sessions.set(token,{userId:user.id,expiration:Date.now()+86400000})
      return send(res,201,{user:cleanUser(user)}, {'Set-Cookie': `consulttime_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=86400${process.env.NODE_ENV==='production' ? '; Secure' : ''}`})
    }
    if (method === 'POST' && url.pathname === '/api/login') {
      const data = await bodyJSON(req)
      const email=textField(data.email,160).toLowerCase()
      const tries = loginAttempts.get(email) || { count: 0, start: Date.now() }
      if (Date.now()-tries.start > 10*60_000) { tries.count=0; tries.start=Date.now() }
      if (tries.count >= 15) return bad(res,'Too many attempts. Try again later.',429)
      const user=db.users.find(u=>u.email===email)
      if(user?.accountStatus==='suspended') return bad(res,'This account is suspended.',403)
      if (!user || !await verifyPassword(String(data.password || ''),user.passwordHash)) { tries.count++; loginAttempts.set(email,tries); return bad(res,'Incorrect email or password.',401) }
      loginAttempts.delete(email)
      if(user.role==='admin')return send(res,200,await startLocalAdminChallenge(user))
      const token=crypto.randomBytes(32).toString('hex');sessions.set(token,{userId:user.id,expiration:Date.now()+86400000})
      return send(res,200,{user:cleanUser(user)}, {'Set-Cookie': `consulttime_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=86400${process.env.NODE_ENV==='production' ? '; Secure' : ''}`})
    }
    const adminOtpResult=await handleLocalAdminOtp({method,url,body:()=>bodyJSON(req),db,save,send,bad,sessions,cleanUser});
    if(adminOtpResult){if(adminOtpResult.error)return bad(res,adminOtpResult.error,adminOtpResult.status);return send(res,adminOtpResult.status,adminOtpResult.data,adminOtpResult.headers||{});}
    if (method === 'POST' && url.pathname === '/api/logout') {
      sessions.delete(getCookie(req,'consulttime_session'))
      return send(res,200,{ok:true},{'Set-Cookie':'consulttime_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0'})
    }
    const user = currentUser(req)
    if (!user) return bad(res, 'Please sign in first.', 401)
    const adminResult=await handleLocalAdmin({method,url,user,body:()=>bodyJSON(req),db,save,hashPassword});
    if(adminResult){if(adminResult.error)return bad(res,adminResult.error,adminResult.status);return send(res,adminResult.status,adminResult.data);}
    if(method==='GET' && url.pathname==='/api/notifications') return send(res,200,{notifications:db.notifications.filter(n=>n.recipientId===user.id&&!n.deletedAt).sort((a,b)=>b.createdAt.localeCompare(a.createdAt)).slice(0,300)});
    if(method==='POST' && url.pathname==='/api/notifications/read-all') {db.notifications.filter(n=>n.recipientId===user.id&&!n.deletedAt).forEach(n=>n.readAt ||= new Date().toISOString());save();return send(res,200,{ok:true});}
    const notifMatch=url.pathname.match(/^\/api\/notifications\/([^/]+)$/);
    if(method==='PATCH' && notifMatch) {
      const n=db.notifications.find(n=>n.id===notifMatch[1]&&n.recipientId===user.id&&!n.deletedAt);
      if(!n)return bad(res,'Notification not found.',404);
      const action=(await bodyJSON(req)).action;
      if(!['read','unread','archive','unarchive','delete'].includes(action))return bad(res,'Invalid notification action.');
      const key={read:'readAt',unread:'readAt',archive:'archivedAt',unarchive:'archivedAt',delete:'deletedAt'}[action];
      n[key]=['unread','unarchive'].includes(action)?null:new Date().toISOString();save();return send(res,200,{ok:true});
    }
    if(method==='GET' && url.pathname==='/api/message-contacts'){
      const people=user.role==='faculty' ? [...new Set(db.appointments.filter(a=>a.facultyId===user.id).map(a=>a.studentId))].map(id=>db.users.find(u=>u.id===id)).filter(Boolean) : db.users.filter(u=>u.role==='faculty');
      return send(res,200,{contacts:people.map(u=>({id:u.id,email:u.email,firstName:u.firstName,lastName:u.lastName,role:u.role}))});
    }
    if(method==='GET' && url.pathname==='/api/messages')return send(res,200,{messages:db.messages.filter(m=>m.senderId===user.id||m.recipientId===user.id).map(messageView).sort((a,b)=>b.createdAt.localeCompare(a.createdAt)).slice(0,400)});
    const attachmentMatch=url.pathname.match(/^\/api\/messages\/([^/]+)\/attachment$/);
    if(method==='GET'&&attachmentMatch){const m=db.messages.find(m=>m.id===attachmentMatch[1]&&(m.senderId===user.id||m.recipientId===user.id));if(!m?.attachmentData)return bad(res,'Attachment not found.',404);return send(res,200,{name:m.attachmentName,type:m.attachmentType,data:m.attachmentData});}
    if(method==='POST'&&url.pathname==='/api/messages'){
      if(!['student','faculty'].includes(user.role))return bad(res,'Messaging is for students and faculty.',403);
      const data=await bodyJSON(req);const recipient=db.users.find(u=>u.id===data.recipientId);
      if(!recipient||recipient.role===user.role||!['student','faculty'].includes(recipient.role))return bad(res,'Choose an authorized recipient.',403);
      const subject=textField(data.subject,160),body=textField(data.body,3000);
      if(!subject||!body)return bad(res,'Add a subject and message.');
      if(user.role==='faculty'&&!db.appointments.some(a=>a.facultyId===user.id&&a.studentId===recipient.id))return bad(res,'You may message students with a consultation request.',403);
      let threadId=String(data.threadId||'');
      if(threadId){const previous=db.messages.find(m=>m.threadId===threadId);if(!previous||![previous.senderId,previous.recipientId].includes(user.id)||![previous.senderId,previous.recipientId].includes(recipient.id))return bad(res,'You cannot reply in this conversation.',403);}
      else threadId=crypto.randomUUID();
      const attachment=data.attachment||null;
      if(attachment && (!['application/pdf','image/png','image/jpeg','text/plain','application/vnd.openxmlformats-officedocument.wordprocessingml.document'].includes(attachment.type)||typeof attachment.data!=='string'||!/^[A-Za-z0-9+/]+={0,2}$/.test(attachment.data)||Buffer.from(attachment.data,'base64').length>350000))return bad(res,'Invalid attachment.');
      const id=crypto.randomUUID();db.messages.push({id,threadId,senderId:user.id,recipientId:recipient.id,subject,body,attachmentName:attachment?textField(attachment.name,100):'',attachmentType:attachment?.type||'',attachmentData:attachment?.data||'',createdAt:new Date().toISOString()});save();
      audit(user,'message.sent','message',threadId,'Sent private message');
      notify(recipient.id,'message.new','New message',`You received a message about ${subject}.`,'message',threadId);
      return send(res,201,{threadId,message:{id,threadId}});
    }
    if (method === 'PATCH' && url.pathname === '/api/profile') {
      const data = await bodyJSON(req);
      let info;
      try { info = profileUpdate(data,user.email); }
      catch (err) { return bad(res,err.message,err.status||400); }
      const changes=[];
      if(info.phoneNumber!==user.phoneNumber||info.backupEmail!==user.backupEmail||info.aboutMe!==user.aboutMe) changes.push("personal details");
      if(info.profilePhoto!==user.profilePhoto) changes.push("profile photo");
      if(info.coverPhoto!==user.coverPhoto) changes.push("cover photo");
      if(user.role==='faculty'&&textField(data.position,120)!==String(user.position||''))changes.push("faculty position");
      Object.assign(user,info);if(user.role==='faculty')user.position=textField(data.position,120);save();
      if(changes.length) notify(user.id,"profile.updated","Profile updated",`Changed: ${changes.join(", ")}.`,"profile",user.id);
      return send(res,200,{user:cleanUser(user)});
    }
    if (method === 'POST' && url.pathname === '/api/profile/change-password') {
      const data = await bodyJSON(req);
      const currentPassword = String(data.currentPassword||'');
      const newPassword = String(data.newPassword||'');
      if (!currentPassword || !validPassword(newPassword) || currentPassword === newPassword)
        return bad(res,'Your new password must meet the password rules and differ from the current one.');
      if (!await verifyPassword(currentPassword,user.passwordHash)) return bad(res,'Your current password is incorrect.',403);
      user.passwordHash = await hashPassword(newPassword); save();
      const currentToken = getCookie(req,'consulttime_session');
      for (const [token, session] of sessions) if (session.userId === user.id && token !== currentToken) sessions.delete(token);
      audit(user,'security.password_changed','user',user.id,'Password changed');
      notify(user.id,"security.password","Password changed","Your account password was changed successfully.","profile",user.id);
      return send(res,200,{ok:true});
    }
    if (method === 'GET' && url.pathname === '/api/faculty') return send(res,200,{faculty:getFaculty()})
    const studentProfileMatch = url.pathname.match(/^\/api\/students\/([^/]+)$/);
    if(method==='GET'&&studentProfileMatch){
      const id=decodeURIComponent(studentProfileMatch[1]);
      if(user.role!=='admin' && !(user.role==='faculty'&&db.appointments.some(a=>a.facultyId===user.id&&a.studentId===id)))return bad(res,'You may only view students assigned to your consultations.',403);
      const student=db.users.find(u=>u.id===id&&u.role==='student');
      if(!student)return bad(res,'Student not found.',404);
      const {firstName,lastName,middleName,studentId,email,college,program,yearLevel,aboutMe,profilePhoto,coverPhoto,phoneNumber}=student;
      return send(res,200,{student:{id,firstName,lastName,middleName,studentId,email,college,program,yearLevel,aboutMe,profilePhoto,coverPhoto,phoneNumber}});
    }
    if(url.pathname==='/api/faculty/availability'){
      if(user.role!=='faculty')return bad(res,'Only faculty members can manage their availability.',403);
      if(method==='GET')return send(res,200,{slots:scheduleFor(user.id).filter(s=>s.date>=isoDay(new Date())),customized:Object.prototype.hasOwnProperty.call(db.facultySchedules,user.id),booked:activeBookings(user.id).map(a=>({date:a.date,time:a.time}))});
      if(method==='PUT'||method==='DELETE'){
        let slots;
        try{slots=method==='PUT'?validateFacultySlots((await bodyJSON(req)).slots):buildSlots();}
        catch(e){return bad(res,e.message,e.status||400);}
        const keys=new Set(slots.map(s=>`${s.date} ${s.time}`));
        if(activeBookings(user.id).some(a=>a.date>=isoDay(new Date())&&!keys.has(`${a.date} ${a.time}`)))return bad(res,'Booked or pending consultation slots cannot be removed. Resolve those requests first.',409);
        if(method==='DELETE')delete db.facultySchedules[user.id]; else db.facultySchedules[user.id]=slots;
        save();audit(user,'schedule.updated','faculty',user.id,method==='PUT'?'Availability updated':'Availability reset');notify(user.id,'schedule.updated','Availability updated',method==='DELETE'?'Your default schedule was restored.':`Your calendar now offers ${slots.length} time slots.`, 'schedule',user.id);
        return send(res,200,{slots:scheduleFor(user.id),customized:method==='PUT'});
      }
    }
    if (method === 'GET' && url.pathname === '/api/slots') {
      const facultyId=url.searchParams.get('facultyId')
      if (!db.users.some(u=>u.id===facultyId&&u.role==='faculty')) return bad(res,'Choose a faculty member.')
      const booked=new Set(activeBookings(facultyId).map(a=>`${a.date} ${a.time}`))
      return send(res,200,{slots:scheduleFor(facultyId).filter(s=>s.date>=isoDay(new Date())&&!booked.has(`${s.date} ${s.time}`))})
    }
    if (method === 'GET' && url.pathname === '/api/appointments') return send(res,200,{appointments:getAppointments(user)})
    if (method === 'POST' && url.pathname === '/api/appointments') {
      if (user.role!=='student') return bad(res,'Only students may request a consultation.',403)
      const data=await bodyJSON(req)
      const facultyId=textField(data.facultyId,80),date=textField(data.date,20),time=textField(data.time,10)
      const topic=textField(data.topic,120),notes=textField(data.notes,800)
      if (!db.users.some(u=>u.id===facultyId&&u.role==='faculty')) return bad(res,'Choose a valid faculty member.')
      if (!scheduleFor(facultyId).some(s=>s.date===date&&s.time===time&&s.date>=isoDay(new Date()))) return bad(res,'That time is not offered by this faculty member.')
      if (!topic) return bad(res,'Please enter a consultation topic.')
      if (db.appointments.some(a=>a.facultyId===facultyId&&a.date===date&&a.time===time&&!['Declined','Cancelled'].includes(a.status))) return bad(res,'That time has already been booked.',409)
      const appointment={id:crypto.randomUUID(),studentId:user.id,facultyId,date,time,topic,notes,status:'Pending',createdAt:new Date().toISOString()}
      db.appointments.push(appointment);save();
      audit(user,'consultation.created','consultation',appointment.id,'New consultation submitted');
      notify(user.id,"consultation.submitted","Consultation requested",`Your request for ${topic} was submitted.`,"consultation",appointment.id);
      notify(facultyId,"consultation.received","New consultation request",`A student requested a consultation about ${topic}.`,"consultation",appointment.id);
      return send(res,201,{appointment})
    }
    const statusPath=url.pathname.match(/^\/api\/appointments\/([^/]+)$/)
    if (method==='PATCH' && statusPath) {
      const data=await bodyJSON(req)
      const appt=db.appointments.find(x=>x.id===statusPath[1]);if(!appt) return bad(res,'Consultation not found.',404)
      const status=textField(data.status,20)
      if (user.role==='student') {
        if (appt.studentId!==user.id||status!=='Cancelled'||!['Pending','Approved'].includes(appt.status)) return bad(res,'You cannot change this consultation.',403)
      } else {
        if (user.role!=='faculty') return bad(res,'Only faculty can review consultations.',403);
        if (user.role==='faculty'&&appt.facultyId!==user.id) return bad(res,'This consultation belongs to another faculty member.',403)
        if (!((appt.status==='Pending'&&['Approved','Declined'].includes(status))||(appt.status==='Approved'&&status==='Completed'))) return bad(res,'Only pending requests can be reviewed, or approved requests marked completed.')
      }
      appt.status=status;appt.updatedAt=new Date().toISOString();save();
      audit(user,'consultation.status','consultation',appt.id,`Status changed to ${status}`);
      const recipient=user.id===appt.studentId?appt.facultyId:appt.studentId;
      notify(recipient,`consultation.${status.toLowerCase()}`,`Consultation ${status.toLowerCase()}`,`Consultation "${appt.topic}" is now ${status.toLowerCase()}.`,"consultation",appt.id);
      if(user.role==="student")notify(user.id,"consultation.cancelled","Consultation cancelled",`You cancelled "${appt.topic}".`,"consultation",appt.id);
      else notify(user.id,`consultation.${status.toLowerCase()}`,`You ${status==='Approved'?'accepted':status==='Declined'?'declined':'completed'} a consultation`,`You ${status==='Approved'?'accepted':status==='Declined'?'declined':'completed'} the consultation "${appt.topic}".`,"consultation",appt.id);
      return send(res,200,{appointment:appt})
    }
    if (method==='GET' && url.pathname==='/api/admin/summary') {
      if (user.role!=='admin') return bad(res,'Administrator access required.',403)
      return send(res,200,{ students:db.users.filter(u=>u.role==='student').length, faculty:db.users.filter(u=>u.role==='faculty').length, consultations:db.appointments.length, pending:db.appointments.filter(a=>a.status==='Pending').length })
    }
    return bad(res,'Endpoint not found.',404)
  } catch (error) {
    if(error.status)return bad(res,error.message,error.status);
    if (/Request too large|Invalid request/.test(error.message)) return bad(res,error.message)
    console.error('Request error:',error)
    return bad(res,'The server could not complete your request.',500)
  }
})
server.listen(port, '127.0.0.1', () => console.log(`ConsultTime local API: http://127.0.0.1:${port}`))
