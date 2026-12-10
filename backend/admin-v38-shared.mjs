import crypto from 'node:crypto';
import nodemailer from 'nodemailer';
import { WMSU_PROGRAMS, validWmsuProgram } from '../src/data/wmsuPrograms.js';
import { validPassword } from '../src/utils/passwordRules.js';
import { validStudentId } from '../src/utils/studentId.js';

export const POSITIONS = ['Instructor','Assistant Professor','Associate Professor','Professor','University Professor','Department Chair','Program Coordinator','Dean','Associate Dean','Administrative Staff','Other'];
export const YEAR_RX = /^20\d{2}-20\d{2}$/;
export const EMAIL_RX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const clean = (x,max=160)=>String(x??'').trim().slice(0,max);
export function academicInput(body){
  const year=clean(body.schoolYear,9),semester=clean(body.semester,30);
  const years=year.split('-').map(Number);
  if(!YEAR_RX.test(year) || years[1]!==years[0]+1 || !['1st Semester','2nd Semester','Summer'].includes(semester)) throw Object.assign(new Error('Choose a valid academic year and semester.'),{status:400});
  return {schoolYear:year,semester};
}
export function validateAccount(body,role){
  const data={firstName:clean(body.firstName,80),lastName:clean(body.lastName,80),middleName:clean(body.middleName,80),email:clean(body.email,160).toLowerCase(),college:clean(body.college,120),program:clean(body.program,160),studentId:clean(body.studentId,40),yearLevel:clean(body.yearLevel,20),department:clean(body.department,120),position:clean(body.position,120)};
  if(!['faculty','student'].includes(role))throw Object.assign(new Error('Only student and faculty accounts can be managed here.'),{status:400});
  if(!data.firstName||!data.lastName||!EMAIL_RX.test(data.email))throw Object.assign(new Error('First name, last name, and a valid email are required.'),{status:400});
  if(role==='student'){
    if(!data.email.endsWith('@wmsu.edu.ph'))throw Object.assign(new Error('Student accounts require WMSU email.'),{status:400});
    if(!validStudentId(data.studentId))throw Object.assign(new Error('Student ID must be 0000-00000.'),{status:400});
    if(!validWmsuProgram(data.college,data.program))throw Object.assign(new Error('Choose a valid program under the selected WMSU college.'),{status:400});
    if(!['1st Year','2nd Year','3rd Year','4th Year','5th Year','6th Year'].includes(data.yearLevel))throw Object.assign(new Error('Choose a valid year level.'),{status:400});
  } else {
    if(!POSITIONS.includes(data.position))throw Object.assign(new Error('Select a faculty position from the list.'),{status:400});
    if(!data.department)throw Object.assign(new Error('Faculty department is required.'),{status:400});
  }
  return data;
}
export const accountView=u=>({id:u.id,role:u.role,firstName:u.firstName,lastName:u.lastName,middleName:u.middleName||'',email:u.email,college:u.college||'',program:u.program||'',studentId:u.studentId||'',yearLevel:u.yearLevel||'',department:u.department||'',position:u.position||'',accountStatus:u.accountStatus||'active',emailVerifiedAt:u.emailVerifiedAt||null,createdAt:u.createdAt||null});
export const publicCatalog=()=>({colleges:WMSU_PROGRAMS,positions:POSITIONS});

export function hashAdminCode(email,challengeId,code){
  const secret=process.env.OTP_HMAC_SECRET;
  if(!secret || Buffer.byteLength(secret,'utf8')<32)throw Object.assign(new Error('Administrator OTP requires a 32+ character OTP_HMAC_SECRET.'),{status:503});
  return crypto.createHmac('sha256',secret).update(JSON.stringify([email,challengeId,code])).digest('hex');
}
export const newCode=()=>String(crypto.randomInt(0,1_000_000)).padStart(6,'0');
export const equalHash=(a,b)=>typeof a==='string'&&typeof b==='string'&&/^[a-f0-9]{64}$/.test(a)&&/^[a-f0-9]{64}$/.test(b)&&crypto.timingSafeEqual(Buffer.from(a,'hex'),Buffer.from(b,'hex'));
export async function mailAdminCode(email,code){
  const user=process.env.SMTP_USER,pass=process.env.SMTP_APP_PASSWORD;
  if(!user||!pass)throw Object.assign(new Error('Admin OTP email requires SMTP_USER and SMTP_APP_PASSWORD.'),{status:503});
  const transport=nodemailer.createTransport({service:'gmail',auth:{user,pass}});
  await transport.sendMail({from:{name:'ConsultTime Security',address:user},to:email,subject:'ConsultTime administrator sign-in code',text:`Your administrator sign-in code is ${code}. It expires in 5 minutes. Never share this code. If you did not sign in, contact your system administrator.`});
}
export function otpRecord(email){const id=crypto.randomUUID(),code=newCode();return {id,code,codeHash:hashAdminCode(email,id,code),expiresAt:new Date(Date.now()+5*60_000).toISOString(),lastSentAt:new Date().toISOString()};}
export const isOtpValid=(record,code,email)=>record&&record.attempts<5&&record.resends<=3&&new Date(record.expiresAt)>new Date()&&/^\d{6}$/.test(String(code))&&equalHash(hashAdminCode(email,record.id,code),record.codeHash);
