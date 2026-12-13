import test from 'node:test';
import assert from 'node:assert/strict';
import {completeLoginOtp} from '../db/login-otp.mjs';
import {hashOtp} from '../db/otp.mjs';
import {hashToken} from '../db/auth.mjs';
const secret='test-only-secret-not-production-123456789';
process.env.OTP_HMAC_SECRET=secret;
const challenge='aaaa1111-2222-3333-4444-bbbbccccdddd',code='123456';
function fixture({role='faculty',email='faculty@wmsu.edu.ph',recovery='',purpose='staff-recovery'}={}){
 const user={id:'staff1',role,email,account_status:'active',staff_recovery_email:recovery,password_hash:'test-only-hash'};
 const otp={email,attempts:0,consumed_at:null,expires_at:new Date(Date.now()+60000),credential_fingerprint:hashToken(user.password_hash),id:challenge,code_hash:hashOtp(email,code,challenge,secret)};
 const writes=[];const c={query:async(q,p)=>{
 if(q.startsWith('SELECT user_id'))return {rows:p[1]===purpose?[{user_id:user.id}]:[]};
 if(q.startsWith('SELECT id,email'))return {rows:[user]};
 if(q.startsWith('SELECT * FROM ct_login_otps'))return {rows:p[1]===purpose?[otp]:[]};
 writes.push([q,p]);return {rowCount:1,rows:[]};},release(){}};
 return {pool:{connect:async()=>c},writes};
}
test('staff recovery enrollment requires the same authenticated account and OTP',async()=>{const f=fixture();await assert.rejects(completeLoginOtp(f.pool,challenge,code,'staff-recovery',undefined,'other'),e=>e.status===401);assert.ok(!f.writes.some(([q])=>q.includes('staff_recovery_email=email')));assert.deepEqual(await completeLoginOtp(f.pool,challenge,code,'staff-recovery',undefined,'staff1'),{ok:true});assert.ok(f.writes.some(([q])=>q.includes('staff_recovery_email=email')));assert.ok(!f.writes.some(([q])=>q.includes('INSERT INTO ct_sessions')));});
test('staff recovery OTP cannot be used as a login or password reset OTP',async()=>{const f=fixture();await assert.rejects(completeLoginOtp(f.pool,challenge,code,'login'),e=>e.status===401);await assert.rejects(completeLoginOtp(f.pool,challenge,code,'reset','Test!Pass123'),e=>e.status===401);});
test('staff reset is allowed only for the previously verified current WMSU inbox',async()=>{for(const data of [{recovery:''},{recovery:'old@wmsu.edu.ph'},{email:'faculty@example.com',recovery:'faculty@example.com'}]){const f=fixture({...data,purpose:'reset'});await assert.rejects(completeLoginOtp(f.pool,challenge,code,'reset','Test!Pass123'),e=>e.status===401);assert.ok(!f.writes.some(([q])=>q.includes('SET password_hash')));}const f=fixture({role:'admin',recovery:'faculty@wmsu.edu.ph',purpose:'reset'});assert.deepEqual(await completeLoginOtp(f.pool,challenge,code,'reset','Test!Pass123'),{ok:true});assert.ok(f.writes.some(([q])=>q.includes('SET password_hash')));assert.ok(f.writes.some(([q])=>q.includes('DELETE FROM ct_sessions')));});
test('student password recovery remains available with a WMSU inbox',async()=>{const f=fixture({role:'student',purpose:'reset'});assert.deepEqual(await completeLoginOtp(f.pool,challenge,code,'reset','Test!Pass123'),{ok:true});});
