import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {hashPassword} from '../db/auth.mjs';
import {handlePostgresAdmin} from '../admin-v38-postgres.mjs';

process.env.OTP_HMAC_SECRET='unit-test-only-secret-for-account-deletion-53';
const password='DemoTestOnly!123';
const password_hash=await hashPassword(password);
const actor={id:'admin-1',role:'admin',firstName:'Test',lastName:'Admin'};
const data={confirmEmail:'target@example.com',currentPassword:password};
const slot={facultyId:'faculty-1',date:'2099-01-01',time:'09:00'};
function mock({role='student',missing=false,active=true,count=2,deleteCount=1,failAudit=false}={}){
 const calls=[];let released=false;
 const target={id:'target',role,email:'target@example.com',account_status:'active'};
 const client={async query(q,p=[]){calls.push([q,p]);
  if(q.includes("role='admin' AND account_status='active' FOR UPDATE"))return {rows:active?[{id:actor.id,password_hash}]:[]};
  if(q.startsWith('SELECT id,role FROM'))return {rows:missing?[]:[target]};
  if(q.startsWith('SELECT DISTINCT faculty_id'))return {rows:[{faculty_id:slot.facultyId}]};
  if(q.startsWith('SELECT id,role,email'))return {rows:[target]};
  if(q.startsWith('SELECT count(*)'))return {rows:[{n:count}]};
  if(q.startsWith('SELECT faculty_id AS'))return {rows:role==='student'?[slot]:[]};
  if(q.startsWith('DELETE FROM ct_users'))return {rowCount:deleteCount};
  if(q.startsWith('INSERT INTO ct_activity_audit')&&failAudit)throw Error('Simulated audit failure');
  return {rows:[],rowCount:1};
 },release(){released=true;}};
 return {calls,pool:{async connect(){return client;}},get released(){return released;}};
}
const call=(m,{user=actor,id='target',input=data,releaseSlot=async()=>{}}={})=>handlePostgresAdmin({method:'DELETE',url:new URL(`https://example.com/api/admin/users/${id}`),user,body:async()=>input,pool:m.pool,releaseSlot});
const writes=m=>m.calls.filter(([q])=>/^(DELETE|UPDATE|INSERT)/.test(q));

test('student and faculty cannot delete accounts; self deletion is blocked before DB access',async()=>{
 for(const role of ['student','faculty']){const m=mock();assert.equal((await call(m,{user:{...actor,role}})).status,403);assert.equal(m.calls.length,0);}
 const m=mock();await assert.rejects(call(m,{id:actor.id}),e=>e.status===403);assert.equal(m.calls.length,0);
});
test('current admin password and matching confirmation email are enforced on the server',async()=>{
 for(const input of [{...data,currentPassword:'incorrect'},{...data,confirmEmail:'someone@example.com'}]){const m=mock();await assert.rejects(call(m,{input}),e=>[400,403].includes(e.status));assert.equal(writes(m).length,0);assert.equal(m.calls.at(-1)[0],'ROLLBACK');assert.equal(m.released,true);}
});
test('revoked admin cannot delete even with a previously authenticated request',async()=>{
 const m=mock({active:false});await assert.rejects(call(m),e=>e.status===403);assert.equal(writes(m).length,0);
});
test('unknown target and last active admin are protected',async()=>{
 for(const [opts,status] of [[{missing:true},404],[{role:'admin',count:1},409]]){const m=mock(opts);await assert.rejects(call(m),e=>e.status===status);assert.equal(writes(m).length,0);assert.equal(m.calls.at(-1)[0],'ROLLBACK');}
});
test('student deletion cleans linked notifications, redacts audit, revokes challenge and deletes by exact ID',async()=>{
 const m=mock(),opened=[];
 const r=await call(m,{releaseSlot:async(c,s)=>{opened.push(s);assert.equal(m.calls.at(-1)[0],'DELETE FROM ct_users WHERE id=$1 RETURNING id');}});
 assert.deepEqual(r,{status:200,data:{ok:true,deleted:true}});assert.deepEqual(opened,[slot]);assert.equal(m.released,true);
 const w=writes(m);assert.match(w[0][0],/entity_type='consultation'/);assert.match(w[0][0],/entity_type='message'/);assert.deepEqual(w[0][1],['target']);
 assert.match(w[1][0],/actor_name=CASE/);assert.match(w[1][0],/target_id=''/);
 assert.match(w[2][0],/ct_registration_otps/);assert.match(w[2][1][0],/^[a-f0-9]{64}$/);
 assert.deepEqual(w[3],['DELETE FROM ct_users WHERE id=$1 RETURNING id',['target']]);
 assert.match(w[4][0],/ct_activity_audit/);assert.equal(w[4][1][3],'user.deleted');assert.equal(w[4][1][5],'');assert.doesNotMatch(JSON.stringify(w[4][1]),/target@example.com/);
 assert.equal(m.calls.at(-1)[0],'COMMIT');
 assert.deepEqual(m.calls.filter(([q])=>q.includes('pg_advisory')).map(([,p])=>p[0]),['admin-account-delete-v53','student-booking:target','faculty-schedule:faculty-1']);
});
test('faculty and other administrators can be permanently deleted without releasing their own schedules',async()=>{
 for(const role of ['faculty','admin']){const m=mock({role});assert.equal((await call(m,{releaseSlot:async()=>{throw Error('Must not release slots of deleted faculty');}})).data.deleted,true);assert.equal(m.calls.at(-1)[0],'COMMIT');}
});
test('failed deletion, notification or audit rolls back and never reports success',async()=>{
 for(const [opts,releaseSlot] of [[{deleteCount:0},async()=>{}],[{failAudit:true},async()=>{}],[{},async()=>{throw Error('Simulated waitlist failure');}]]){const m=mock(opts);await assert.rejects(call(m,{releaseSlot}));assert.equal(m.calls.at(-1)[0],'ROLLBACK');assert.ok(!m.calls.some(([q])=>q==='COMMIT'));assert.equal(m.released,true);}
});
test('existing V52 foreign keys cascade account-owned data; academic metadata retains no deleted user reference',async()=>{
 const files=await Promise.all(['schema.sql','otp-migration.sql','consultation-v50.sql'].map(f=>readFile(new URL('../db/'+f,import.meta.url),'utf8')));
 const sql=files.join('\n');
 const tables={ct_sessions:['user_id'],ct_appointments:['student_id','faculty_id'],ct_notifications:['recipient_id'],ct_messages:['sender_id','recipient_id'],ct_faculty_schedule:['faculty_id'],ct_email_otps:['user_id'],ct_admin_login_otps:['user_id'],ct_login_otps:['user_id'],ct_waitlist:['student_id','faculty_id']};
 for(const [table,columns] of Object.entries(tables)){const body=sql.match(new RegExp(`CREATE TABLE IF NOT EXISTS ${table}\\s*\\(([\\s\\S]*?)\\n\\);`,'i'))?.[1];assert.ok(body,table);for(const column of columns)assert.match(body,new RegExp(`${column}\\s+TEXT[^,]*REFERENCES ct_users\\(id\\) ON DELETE CASCADE`,'i'));}
 assert.match(sql,/updated_by TEXT REFERENCES ct_users\(id\) ON DELETE SET NULL/);assert.match(sql,/changed_by TEXT REFERENCES ct_users\(id\) ON DELETE SET NULL/);
});
