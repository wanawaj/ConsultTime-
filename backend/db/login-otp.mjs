import crypto from 'node:crypto';
import { generateOtp, hashOtp, verifyOtp } from './otp.mjs';
import { hashToken, hashPassword } from './auth.mjs';
import { isWmsuEmail } from './email-policy.mjs';
import { sendOtpEmail } from './email.mjs';
import { USER_COLUMNS } from './users.mjs';
import { validPassword } from '../../src/utils/passwordRules.js';
const fail=(status,message)=>Object.assign(new Error(message),{status});
const unavailable=()=>fail(400,'Code expired or unavailable. Start again.');
const eligible=(u,purpose)=>!!(u && u.account_status==='active' && isWmsuEmail(u.email) && (u.role==='student' && ['login','reset'].includes(purpose) || ['faculty','admin'].includes(u.role) && (purpose==='staff-recovery' || purpose==='reset' && u.staff_recovery_email===u.email)));
const validChallenge=id=>typeof id==='string' && /^[0-9a-f-]{36}$/.test(id);
function record(email){
 if(Buffer.byteLength(process.env.OTP_HMAC_SECRET||'','utf8')<32)throw fail(503,'OTP service is not configured. Contact the administrator.');
 const id=crypto.randomUUID(),code=generateOtp();
 return {id,code,hash:hashOtp(email,code,id,process.env.OTP_HMAC_SECRET)};
}
async function transaction(pool,fn){const c=await pool.connect();try{await c.query('BEGIN');const result=await fn(c);await c.query('COMMIT');return result;}catch(e){await c.query('ROLLBACK').catch(()=>{});throw e;}finally{c.release();}}
async function deliver(pool,row,purpose){
 try{await sendOtpEmail(row.email,row.code,purpose);}catch(e){console.error('OTP delivery failed:',e.message);await pool.query('DELETE FROM ct_login_otps WHERE id=$1 AND consumed_at IS NULL',[row.id]);throw fail(503,'Unable to send the verification code. Check email service configuration or try again.');}
 return {requiresLoginOtp:purpose==='login',challengeId:row.id,expiresIn:300};
}
export async function issueLoginOtp(pool,identity,purpose='login'){
 const row=await transaction(pool,async c=>{
  const u=(await c.query('SELECT id,email,role,password_hash,account_status,staff_recovery_email FROM ct_users WHERE id=$1 FOR UPDATE',[identity.id])).rows[0];
  if(!eligible(u,purpose)||(purpose==='login'&&u.role!=='student')||u.email!==identity.email||u.password_hash!==identity.password_hash)throw fail(403,'Account unavailable. Sign in again.');
  const prior=(await c.query('SELECT * FROM ct_login_otps WHERE user_id=$1 AND purpose=$2 FOR UPDATE',[u.id,purpose])).rows[0];
  if(prior&&!prior.consumed_at&&Date.now()-new Date(prior.last_sent_at)<60000)throw fail(429,'A code was recently sent. Wait 60 seconds before signing in again.');
  const r=record(u.email);
  await c.query(`INSERT INTO ct_login_otps(id,user_id,purpose,email,credential_fingerprint,code_hash,expires_at) VALUES($1,$2,$3,$4,$5,$6,NOW()+INTERVAL '5 minutes') ON CONFLICT(user_id,purpose) DO UPDATE SET id=EXCLUDED.id,email=EXCLUDED.email,credential_fingerprint=EXCLUDED.credential_fingerprint,code_hash=EXCLUDED.code_hash,expires_at=EXCLUDED.expires_at,attempts=0,resends=0,consumed_at=NULL,last_sent_at=NOW()`,[r.id,u.id,purpose,u.email,hashToken(u.password_hash),r.hash]);
  return {...r,email:u.email};
 });
 return deliver(pool,row,purpose);
}
async function lockedChallenge(c,id,purpose){
 const found=(await c.query('SELECT user_id FROM ct_login_otps WHERE id=$1 AND purpose=$2',[id,purpose])).rows[0];
 if(!found)return null;
 const u=(await c.query('SELECT id,email,role,password_hash,account_status,staff_recovery_email FROM ct_users WHERE id=$1 FOR UPDATE',[found.user_id])).rows[0];
 const o=(await c.query('SELECT * FROM ct_login_otps WHERE id=$1 AND purpose=$2 FOR UPDATE',[id,purpose])).rows[0];
 if(!eligible(u,purpose)||(purpose==='login'&&u.role!=='student')||!o||o.consumed_at||o.email!==u.email||o.credential_fingerprint!==hashToken(u.password_hash)||new Date(o.expires_at)<=new Date())return null;
 return {u,o};
}
export async function resendLoginOtp(pool,id,purpose='login'){
 if(!validChallenge(id))throw unavailable();
 const row=await transaction(pool,async c=>{
  const rec=await lockedChallenge(c,id,purpose);if(!rec)throw unavailable();
  const {u,o}=rec;
  if(o.resends>=3||Date.now()-new Date(o.last_sent_at)<60000)throw fail(429,'Wait 60 seconds before resending, or sign in again.');
  const r=record(u.email);
  await c.query(`UPDATE ct_login_otps SET id=$2,code_hash=$3,expires_at=NOW()+INTERVAL '5 minutes',attempts=0,resends=resends+1,last_sent_at=NOW() WHERE id=$1`,[id,r.id,r.hash]);
  return {...r,email:u.email};
 });
 return deliver(pool,row,purpose);
}
export async function completeLoginOtp(pool,id,code,purpose='login',newPassword,expectedUserId=null){
 if(!validChallenge(id)||typeof code!=='string'||!/^\d{6}$/.test(code))throw unavailable();
 if(purpose==='reset'&&!validPassword(newPassword))throw fail(400,'New password must meet the password requirements.');
 const result=await transaction(pool,async c=>{
  const rec=await lockedChallenge(c,id,purpose);if(!rec||rec.o.attempts>=5)return null;
  const {u,o}=rec;
  if(purpose==='staff-recovery'&&u.id!==expectedUserId)return null;
  if(!verifyOtp({email:u.email,code,challengeId:o.id,codeHash:o.code_hash,expiresAt:o.expires_at,attempts:o.attempts,consumedAt:o.consumed_at,secret:process.env.OTP_HMAC_SECRET})){
   await c.query('UPDATE ct_login_otps SET attempts=attempts+1 WHERE id=$1',[id]);return null;
  }
  await c.query('UPDATE ct_login_otps SET consumed_at=NOW() WHERE id=$1',[id]);
  if(purpose==='staff-recovery'){await c.query('UPDATE ct_users SET staff_recovery_email=email,email_verified_at=NOW() WHERE id=$1',[u.id]);return {ok:true};}
  await c.query('UPDATE ct_users SET email_verified_at=COALESCE(email_verified_at,NOW()) WHERE id=$1',[u.id]);
  if(purpose==='reset'){
   await c.query('UPDATE ct_users SET password_hash=$2 WHERE id=$1',[u.id,await hashPassword(newPassword)]);
   await c.query('DELETE FROM ct_sessions WHERE user_id=$1',[u.id]);
   await c.query('DELETE FROM ct_login_otps WHERE user_id=$1',[u.id]);
   await c.query('DELETE FROM ct_email_otps WHERE user_id=$1',[u.id]);
   return {ok:true};
  }
  const token=crypto.randomBytes(32).toString('hex');
  await c.query(`INSERT INTO ct_sessions(token_hash,user_id,expires_at,login_otp_verified_at) VALUES($1,$2,NOW()+INTERVAL '24 hours',NOW())`,[hashToken(token),u.id]);
  const user=(await c.query(`SELECT ${USER_COLUMNS} FROM ct_users WHERE id=$1`,[u.id])).rows[0];
  return {user,token};
 });
 if(!result)throw fail(401,'Incorrect or expired code. Request a new code if needed.');
 return result;
}
