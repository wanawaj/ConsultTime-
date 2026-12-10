import crypto from 'node:crypto';
import { academicInput,clean,validateAccount,publicCatalog,otpRecord,hashAdminCode,equalHash,isOtpValid,mailAdminCode } from './admin-v38-shared.mjs';
import { hashPassword,hashToken } from './db/auth.mjs';
import { validPassword } from '../src/utils/passwordRules.js';
import { userById } from './db/users.mjs';

const cols=`id,role,first_name AS "firstName",last_name AS "lastName",middle_name AS "middleName",email,
 college,program,student_id AS "studentId",year_level AS "yearLevel",department,position,
 account_status AS "accountStatus",email_verified_at AS "emailVerifiedAt",created_at AS "createdAt"`;
const error=(status,message)=>({status,error:message});
const userRows=async(pool)=> (await pool.query(`SELECT ${cols} FROM ct_users ORDER BY last_name,first_name LIMIT 2000`)).rows;
export async function logAudit(pool,actor,action,targetType='',targetId='',details=''){
 await pool.query('INSERT INTO ct_activity_audit(id,actor_id,actor_name,action,target_type,target_id,details) VALUES($1,$2,$3,$4,$5,$6,$7)',[crypto.randomUUID(),actor.id,`${actor.firstName} ${actor.lastName}`,action,targetType,targetId,details]);
}
export async function beginPostgresAdminOtp(pool,user){
 const rec=otpRecord(user.email);
 await pool.query('INSERT INTO ct_admin_login_otps(id,user_id,code_hash,expires_at) VALUES($1,$2,$3,$4)',[rec.id,user.id,rec.codeHash,rec.expiresAt]);
 try{await mailAdminCode(user.email,rec.code);}catch(err){await pool.query('DELETE FROM ct_admin_login_otps WHERE id=$1',[rec.id]);throw err;}
 return {requiresAdminOtp:true,challengeId:rec.id,email:user.email,expiresIn:300};
}
export async function handlePostgresAdminOtp({method,url,body,pool,cookieBase}){
 if(method!=='POST'||!['/api/admin/otp/verify','/api/admin/otp/resend'].includes(url.pathname))return null;
 const data=await body(),id=String(data.challengeId||'');
 if(!/^[a-f0-9-]{36}$/.test(id))return error(400,'Code expired or unavailable. Sign in again.');
 if(url.pathname.endsWith('resend')){
   const {rows}=await pool.query(`SELECT o.*,u.email,u.account_status FROM ct_admin_login_otps o JOIN ct_users u ON u.id=o.user_id WHERE o.id=$1`,[id]);
   const rec=rows[0];if(!rec||rec.account_status==='suspended'||new Date(rec.expires_at)<=new Date()||rec.resends>=3||Date.now()-new Date(rec.last_sent_at)<60_000)return error(429,'Please wait before requesting another code or sign in again.');
   const next=otpRecord(rec.email);
   const updated=await pool.query(`UPDATE ct_admin_login_otps SET id=$2,code_hash=$3,expires_at=$4,attempts=0,resends=resends+1,last_sent_at=NOW()
     WHERE id=$1 AND expires_at>NOW() AND resends<3 AND last_sent_at<=NOW()-INTERVAL '60 seconds' RETURNING id`,[id,next.id,next.codeHash,next.expiresAt]);
   if(!updated.rowCount)return error(429,'Please wait before requesting another code.');
   try{await mailAdminCode(rec.email,next.code);}catch(err){await pool.query('DELETE FROM ct_admin_login_otps WHERE id=$1',[next.id]);return error(503,'Unable to send the administrator code.');}
   return {status:200,data:{requiresAdminOtp:true,challengeId:next.id,email:rec.email,expiresIn:300}};
 }
 const client=await pool.connect();let person;
 try{
  await client.query('BEGIN');
  const {rows}=await client.query(`SELECT o.*,u.email,u.account_status,u.role FROM ct_admin_login_otps o JOIN ct_users u ON u.id=o.user_id WHERE o.id=$1 FOR UPDATE OF o`,[id]);
  const rec=rows[0];
  if(!rec||rec.consumed_at||rec.role!=='admin'||rec.account_status==='suspended'||new Date(rec.expires_at)<=new Date()||rec.attempts>=5){await client.query('COMMIT');return error(400,'Code expired or unavailable. Sign in again.');}
  const valid=isOtpValid({id:rec.id,codeHash:rec.code_hash,expiresAt:rec.expires_at,attempts:rec.attempts,resends:rec.resends},String(data.code||''),rec.email);
  if(!valid){await client.query('UPDATE ct_admin_login_otps SET attempts=attempts+1 WHERE id=$1',[id]);await client.query('COMMIT');return error(401,'Incorrect or expired code.');}
  await client.query('UPDATE ct_admin_login_otps SET consumed_at=NOW() WHERE id=$1',[id]);
  const token=crypto.randomBytes(32).toString('hex');
  await client.query("INSERT INTO ct_sessions(token_hash,user_id,expires_at,admin_otp_verified_at) VALUES($1,$2,NOW()+INTERVAL '24 hours',NOW())",[hashToken(token),rec.user_id]);
  await client.query('COMMIT');person={id:rec.user_id,token};
 }catch(err){await client.query('ROLLBACK');throw err;}finally{client.release();}
 const user=await userById(pool,person.id);
 await logAudit(pool,user,"admin.login.otp_verified","user",user.id,"Administrator signed in with email OTP");
 return {status:200,data:{user},headers:{'Set-Cookie':`consulttime_session=${person.token}; ${cookieBase}`}};
}
export async function handlePostgresAdmin({method,url,user,body,pool}){
 if(!url.pathname.startsWith('/api/admin/'))return null;
 if(user.role!=='admin')return error(403,'Administrator access required.');
 if(method==='GET'&&url.pathname==='/api/admin/catalog')return {status:200,data:publicCatalog()};
 if(method==='GET'&&url.pathname==='/api/admin/users')return {status:200,data:{users:await userRows(pool)}};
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
  const data=await body(),role=clean(data.role,20),entry=validateAccount(data,role);
  if(!validPassword(data.password))return error(400,'Set a secure temporary password matching password requirements.');
  const id=crypto.randomUUID();
  try{
   await pool.query(`INSERT INTO ct_users(id,role,first_name,last_name,middle_name,email,college,program,student_id,year_level,department,position,password_hash,account_status,email_verified_at)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'active',$14)`,[id,role,entry.firstName,entry.lastName,entry.middleName,entry.email,role==='student'?entry.college:null,role==='student'?entry.program:null,role==='student'?entry.studentId:null,role==='student'?entry.yearLevel:null,role==='faculty'?entry.department:null,role==='faculty'?entry.position:null,await hashPassword(data.password),data.verified===true?new Date():null]);
  }catch(err){if(err.code==='23505')return error(409,'Email or student ID is already registered.');throw err;}
  await logAudit(pool,user,'user.created','user',id,`Created ${role} account`);
  return {status:201,data:{user:(await pool.query(`SELECT ${cols} FROM ct_users WHERE id=$1`,[id])).rows[0]}};
 }
 const match=url.pathname.match(/^\/api\/admin\/users\/([^/]+)$/);
 if(method==='PATCH'&&match){
  const id=decodeURIComponent(match[1]),data=await body();
  const existing=(await pool.query(`SELECT ${cols} FROM ct_users WHERE id=$1`,[id])).rows[0];
  if(!existing)return error(404,'User not found.');
  if(existing.role==='admin')return error(403,'Administrator accounts require the secure staff procedure.');
  if(data.action==='suspend'||data.action==='activate'){
   const next=data.action==='suspend'?'suspended':'active';
   await pool.query('UPDATE ct_users SET account_status=$2 WHERE id=$1',[id,next]);
   if(next==='suspended')await pool.query('DELETE FROM ct_sessions WHERE user_id=$1',[id]);
   await logAudit(pool,user,`user.${next}`,'user',id,`Account ${next}`);
  } else if(data.action==='verify'){
   await pool.query('UPDATE ct_users SET email_verified_at=COALESCE(email_verified_at,NOW()) WHERE id=$1',[id]);
   await logAudit(pool,user,'user.verified','user',id,'Account verified administratively');
  } else if(data.action==='edit'){
   const entry=validateAccount({...existing,...data},existing.role);
   try{await pool.query(`UPDATE ct_users SET first_name=$2,last_name=$3,middle_name=$4,email=$5,college=$6,program=$7,
    student_id=$8,year_level=$9,department=$10,position=$11 WHERE id=$1`,[id,entry.firstName,entry.lastName,entry.middleName,entry.email,existing.role==='student'?entry.college:null,existing.role==='student'?entry.program:null,existing.role==='student'?entry.studentId:null,existing.role==='student'?entry.yearLevel:null,existing.role==='faculty'?entry.department:null,existing.role==='faculty'?entry.position:null]);}
   catch(err){if(err.code==='23505')return error(409,'Email or student ID is already registered.');throw err;}
   await logAudit(pool,user,'user.updated','user',id,'User details updated');
  }else return error(400,'Invalid user action.');
  return {status:200,data:{user:(await pool.query(`SELECT ${cols} FROM ct_users WHERE id=$1`,[id])).rows[0]}};
 }
 return null;
}
