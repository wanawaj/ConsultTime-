import crypto from 'node:crypto';
import { academicInput,clean,validateAccount,publicCatalog } from './admin-v38-shared.mjs';
import { hashPassword } from './db/auth.mjs';
import { validPassword } from '../src/utils/passwordRules.js';
import { permanentlyDeleteAccount } from './db/account-deletion-v53.mjs';

const cols=`id,role,first_name AS "firstName",last_name AS "lastName",middle_name AS "middleName",email,
 college,program,student_id AS "studentId",year_level AS "yearLevel",department,position,
 account_status AS "accountStatus",email_verified_at AS "emailVerifiedAt",created_at AS "createdAt"`;
const error=(status,message)=>({status,error:message});
const userRows=async(pool)=> (await pool.query(`SELECT ${cols} FROM ct_users ORDER BY last_name,first_name LIMIT 2000`)).rows;
export async function logAudit(pool,actor,action,targetType='',targetId='',details=''){
 await pool.query('INSERT INTO ct_activity_audit(id,actor_id,actor_name,action,target_type,target_id,details) VALUES($1,$2,$3,$4,$5,$6,$7)',[crypto.randomUUID(),actor.id,`${actor.firstName} ${actor.lastName}`,action,targetType,targetId,details]);
}
export async function handlePostgresAdmin({method,url,user,body,pool,releaseSlot}){
 if(!url.pathname.startsWith('/api/admin/'))return null;
 if(user.role!=='admin')return error(403,'Administrator access required.');
 if(method==='GET'&&url.pathname==='/api/admin/catalog')return {status:200,data:publicCatalog()};
 if(method==='GET'&&url.pathname==='/api/admin/users')return {status:200,data:{users:await userRows(pool)}};
 const recordMatch=url.pathname.match(/^\/api\/admin\/user-records\/([^/]+)$/);
 if(method==='GET'&&recordMatch){
  const id=decodeURIComponent(recordMatch[1]);
  const {rows:[profile]}=await pool.query(`SELECT ${cols},profile_photo AS "profilePhoto",subjects,office FROM ct_users WHERE id=$1 AND role IN ('faculty','student')`,[id]);
  if(!profile)return error(404,'User record not found.');
  const {rows:events}=await pool.query(`SELECT id,actor_id AS "actorId",actor_name AS "actorName",action,target_type AS "targetType",target_id AS "targetId",details,created_at AS "createdAt" FROM ct_activity_audit WHERE actor_id=$1 OR (target_type IN ('user','account','faculty') AND target_id=$1) OR (target_type='consultation' AND target_id IN (SELECT id FROM ct_appointments WHERE student_id=$1 OR faculty_id=$1)) ORDER BY created_at DESC LIMIT 500`,[id]);
  return {status:200,data:{user:profile,events}};
 }
 if(method==='GET'&&url.pathname==='/api/admin/audit'){
  const {rows}=await pool.query(`SELECT id,actor_id AS "actorId",actor_name AS "actorName",action,target_type AS "targetType",target_id AS "targetId",details,created_at AS "createdAt" FROM ct_activity_audit ORDER BY created_at DESC LIMIT 500`);
  return {status:200,data:{events:rows}};
 }
 if(method==='GET'&&url.pathname==='/api/admin/academic'){
  const a=await pool.query('SELECT school_year AS "schoolYear",semester,updated_at AS "changedAt" FROM ct_academic_settings WHERE id=$1',['active']);
  const h=await pool.query('SELECT id,school_year AS "schoolYear",semester,changed_by AS "changedBy",changed_at AS "changedAt" FROM ct_academic_history ORDER BY changed_at DESC LIMIT 100');
  return {status:200,data:{active:a.rows[0]||null,history:h.rows}};
 }
 if(method==='PUT'&&url.pathname==='/api/admin/academic'){
  const data=academicInput(await body());const client=await pool.connect();
  try{
   await client.query('BEGIN');
   const prior=await client.query('SELECT school_year,semester FROM ct_academic_settings WHERE id=$1 FOR UPDATE',['active']);
   if(prior.rows[0]?.school_year!==data.schoolYear||prior.rows[0]?.semester!==data.semester){
    await client.query(`INSERT INTO ct_academic_settings(id,school_year,semester,updated_by) VALUES('active',$1,$2,$3)
       ON CONFLICT(id) DO UPDATE SET school_year=$1,semester=$2,updated_by=$3,updated_at=NOW()`,[data.schoolYear,data.semester,user.id]);
    await client.query('INSERT INTO ct_academic_history(id,school_year,semester,changed_by) VALUES($1,$2,$3,$4)',[crypto.randomUUID(),data.schoolYear,data.semester,user.id]);
    await logAudit(client,user,'academic.term.updated','academic',data.schoolYear,`${data.schoolYear} ${data.semester}`);
   }
   await client.query('COMMIT');
  }catch(err){await client.query('ROLLBACK');throw err;}finally{client.release();}
  return {status:200,data:{active:data}};
 }
 if(method==='POST'&&url.pathname==='/api/admin/users'){
  const data=await body(),role=clean(data.role,20);
  if(role==='student')return error(403,'Students must create their own account through WMSU email OTP verification.');
  const entry=validateAccount(data,role);
  if(!validPassword(data.password))return error(400,'Set a secure temporary password matching password requirements.');
  const id=crypto.randomUUID();
  try{
   await pool.query(`INSERT INTO ct_users(id,role,first_name,last_name,middle_name,email,college,program,student_id,year_level,department,position,password_hash,account_status,email_verified_at)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'active',$14)`,[id,role,entry.firstName,entry.lastName,entry.middleName,entry.email,role==='student'?entry.college:null,role==='student'?entry.program:null,role==='student'?entry.studentId:null,role==='student'?entry.yearLevel:null,role==='faculty'?entry.department:null,role==='faculty'?entry.position:null,await hashPassword(data.password),null]);
  }catch(err){if(err.code==='23505')return error(409,'Email or student ID is already registered.');throw err;}
  await logAudit(pool,user,'user.created','user',id,`Created ${role} account`);
  return {status:201,data:{user:(await pool.query(`SELECT ${cols} FROM ct_users WHERE id=$1`,[id])).rows[0]}};
 }
 const match=url.pathname.match(/^\/api\/admin\/users\/([^/]+)$/);
 if(method==='DELETE'&&match){
  const data=await permanentlyDeleteAccount(pool,user,decodeURIComponent(match[1]),await body(),{audit:logAudit,releaseSlot});
  return {status:200,data};
 }
 if(method==='PATCH'&&match){
  const id=decodeURIComponent(match[1]),data=await body();
  const existing=(await pool.query(`SELECT ${cols} FROM ct_users WHERE id=$1`,[id])).rows[0];
  if(!existing)return error(404,'User not found.');
  if(existing.role==='admin')return error(403,'Administrator accounts require the secure staff procedure.');
  if(data.action==='suspend'||data.action==='activate'){
   const next=data.action==='suspend'?'suspended':'active';
   const c=await pool.connect();
   try{await c.query('BEGIN');await c.query('UPDATE ct_users SET account_status=$2 WHERE id=$1',[id,next]);
   if(next==='suspended'){await c.query('DELETE FROM ct_sessions WHERE user_id=$1',[id]);await c.query('DELETE FROM ct_login_otps WHERE user_id=$1',[id]);await c.query('DELETE FROM ct_email_otps WHERE user_id=$1',[id]);}
   await logAudit(c,user,`user.${next}`,'user',id,`Account ${next}`);await c.query('COMMIT');}catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
  } else if(data.action==='verify'){
   return error(400,'Email ownership must be verified by the account holder using OTP.');
  } else if(data.action==='edit'){
   const entry=validateAccount({...existing,...data},existing.role);
   const c=await pool.connect();
   try{await c.query('BEGIN');const prior=(await c.query('SELECT email FROM ct_users WHERE id=$1 FOR UPDATE',[id])).rows[0];
   await c.query(`UPDATE ct_users SET first_name=$2,last_name=$3,middle_name=$4,email=$5,college=$6,program=$7,
    student_id=$8,year_level=$9,department=$10,position=$11, email_verified_at=CASE WHEN email<>$5 THEN NULL ELSE email_verified_at END, staff_recovery_email=CASE WHEN email<>$5 THEN '' ELSE staff_recovery_email END WHERE id=$1`,[id,entry.firstName,entry.lastName,entry.middleName,entry.email,existing.role==='student'?entry.college:null,existing.role==='student'?entry.program:null,existing.role==='student'?entry.studentId:null,existing.role==='student'?entry.yearLevel:null,existing.role==='faculty'?entry.department:null,existing.role==='faculty'?entry.position:null]);
   if(prior.email!==entry.email){await c.query('DELETE FROM ct_sessions WHERE user_id=$1',[id]);await c.query('DELETE FROM ct_login_otps WHERE user_id=$1',[id]);await c.query('DELETE FROM ct_email_otps WHERE user_id=$1',[id]);}
   await logAudit(c,user,'user.updated','user',id,'User details updated');await c.query('COMMIT');
   }catch(err){await c.query('ROLLBACK');if(err.code==='23505')return error(409,'Email or student ID is already registered.');throw err;}finally{c.release();}
  }else return error(400,'Invalid user action.');
  return {status:200,data:{user:(await pool.query(`SELECT ${cols} FROM ct_users WHERE id=$1`,[id])).rows[0]}};
 }
 return null;
}
