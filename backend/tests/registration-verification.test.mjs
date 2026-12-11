// Regression tests using a simulated PostgreSQL pool. No live DB or emails.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startRegistration, completeRegistration } from '../db/pending-registration.mjs';
import { hashPassword } from '../db/auth.mjs';
process.env.OTP_HMAC_SECRET = 'test-only-secret-for-registration-regression-123456';
const profile = {
  firstName: 'Sample', lastName: 'Student', middleName: '', studentId: '2099-00001',
  email: 'registration.test@wmsu.edu.ph', college: 'Sample college', program: 'Sample program',
  yearLevel: '1st Year', passwordHash: await hashPassword('TestOnly123!'),
};
function simulatedPool() {
  const users = [], challenges = new Map();
  const result = (rows = []) => ({rows, rowCount: rows.length});
  const query = async (sql, args = []) => {
    const s = sql.replace(/\s+/g, ' ').trim();
    if (['BEGIN','COMMIT','ROLLBACK'].includes(s)) return result();
    if (s.startsWith('SELECT 1 FROM ct_users')) return result(users.filter(u=>u.email===args[0]||u.studentId===args[1]));
    if (s.startsWith('DELETE FROM ct_registration_otps WHERE expires_at')) {
      for (const [key,r] of challenges) if (+r.expires_at<=Date.now()) challenges.delete(key);
      return result();
    }
    if (s.startsWith('INSERT INTO ct_registration_otps')) {
      const [key,id,hash]=args, old=challenges.get(key);
      if (old && Date.now()-old.last_sent_at<60000) return result();
      challenges.set(key,{id,code_hash:hash,expires_at:new Date(Date.now()+300000),last_sent_at:Date.now(),delivered:false,attempts:0});
      return result([{id}]);
    }
    const r=challenges.get(args[0]);
    if (s.startsWith('UPDATE ct_registration_otps SET delivered=true')) {
      if(!r||r.id!==args[1]) return result(); r.delivered=true; return result([{id:r.id}]);
    }
    if (s.startsWith('SELECT * FROM ct_registration_otps')) return result(r&&r.id===args[1]?[r]:[]);
    if (s.startsWith('UPDATE ct_registration_otps SET attempts=')) { if(r&&r.id===args[1]) r.attempts++; return result(); }
    if (s.startsWith('DELETE FROM ct_registration_otps WHERE email_key')) { if(r&&r.id===args[1])challenges.delete(args[0]); return result(); }
    if (s.startsWith('INSERT INTO ct_users')) {
      const [id,,,,studentId,email]=args;
      if(users.some(u=>u.email===email||u.studentId===studentId))return result();
      assert.match(s,/NOW\(\),'active'/);
      users.push({id,email,studentId,verified:true}); return result([{id}]);
    }
    throw new Error('Unexpected SQL: '+s);
  };
  return {users,challenges,query,connect:async()=>({query,release(){}})};
}
async function begin(pool) {
  let code;
  const response=await startRegistration(pool,profile,async (_email,otp)=>{code=otp;assert.equal(pool.users.length,0);});
  return {code, token:response.registrationToken};
}
const wrong=code=>code==='000000'?'111111':'000000';
test('failed delivery leaves no user or challenge',async()=>{
  const pool=simulatedPool();
  await assert.rejects(startRegistration(pool,profile,async()=>{throw Error('simulated delivery failure');}),{status:503});
  assert.equal(pool.users.length,0);assert.equal(pool.challenges.size,0);
});
test('delivery alone and abandoned registration store no student',async()=>{
  const pool=simulatedPool();await begin(pool);assert.equal(pool.users.length,0);
  const metadata=JSON.stringify([...pool.challenges]);assert.ok(!metadata.includes(profile.email));assert.ok(!metadata.includes(profile.studentId));assert.ok(!metadata.includes(profile.passwordHash));
});
test('wrong OTP stores no student, correct OTP inserts once, replay rejected',async()=>{
  const pool=simulatedPool();const {code,token}=await begin(pool);
  assert.equal(await completeRegistration(pool,profile.email,wrong(code),token),null);assert.equal(pool.users.length,0);
  assert.ok(await completeRegistration(pool,profile.email,code,token));assert.equal(pool.users.length,1);assert.equal(pool.users[0].verified,true);
  assert.equal(await completeRegistration(pool,profile.email,code,token),null);assert.equal(pool.users.length,1);
});
test('expired OTP stores no student',async()=>{
  const pool=simulatedPool();const {code,token}=await begin(pool);for(const r of pool.challenges.values()) r.expires_at=new Date(0);
  assert.equal(await completeRegistration(pool,profile.email,code,token),null);assert.equal(pool.users.length,0);
});
test('five wrong attempts block the correct OTP',async()=>{
  const pool=simulatedPool();const {code,token}=await begin(pool);
  for(let i=0;i<5;i++)assert.equal(await completeRegistration(pool,profile.email,wrong(code),token),null);
  assert.equal(await completeRegistration(pool,profile.email,code,token),null);assert.equal(pool.users.length,0);
});
test('a duplicate student ID is rejected before email sending',async()=>{
  const pool=simulatedPool();pool.users.push({email:'existing@wmsu.edu.ph',studentId:profile.studentId});
  await assert.rejects(startRegistration(pool,profile,async()=>assert.fail('Should not send')),{status:409});assert.equal(pool.users.length,1);
});
