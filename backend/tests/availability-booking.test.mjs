import {attendeeNames} from '../db/consultation-v52.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import crypto from 'node:crypto';
import {validSlot,campusDate,transaction,bookingLocks,enforceActiveLimit,fail} from '../db/consultation-v50.mjs';
import { facultyList, isBookableFaculty } from '../db/users.mjs';

// Run the production slot and appointment handlers against simulated PostgreSQL.
const source = readFileSync(new URL('../server-postgres.mjs', import.meta.url), 'utf8');
const AsyncFunction = Object.getPrototypeOf(async function(){}).constructor;
function extract(from,to,args) {
  const start=source.indexOf(from), end=source.indexOf(to,start+1);
  assert.ok(start>=0 && end>start);
  return new AsyncFunction(...args,source.slice(start,end));
}
const getSlots=extract('    if (method === "GET" && url.pathname === "/api/slots")','    if (method === "GET" && url.pathname === "/api/appointments")',['method','url','pool','isBookableFaculty','bad','send','res','scheduleFor','validSlot']);
const book=extract('    if (method === "POST" && url.pathname === "/api/appointments")','    const match = url.pathname.match',['method','url','user','req','res','pool','isBookableFaculty','bad','send','bodyJSON','textField','scheduleFor','crypto','logAudit','notify','appointmentById','validSlot','transaction','bookingLocks','enforceActiveLimit','fail','attendeeNames']);
const date=new Date(Date.now()+2*86400000).toISOString().slice(0,10);
const past=new Date(Date.now()-2*86400000).toISOString().slice(0,10);
const offered=[{date,time:'09:00'},{date,time:'10:30'},{date:past,time:'09:00'}];
function fixture({role='faculty',status='active',email='demo@example.com',verified=null,booked=[],slots=offered,conflict=false,active=0}={}) {
  const person={id:'faculty-1',role,account_status:status,email,email_verified_at:verified};
  const writes=[];
  const pool={query:async(q,args)=>{
    if(q==='BEGIN'||q==='COMMIT'||q==='ROLLBACK'||q.includes('pg_advisory_xact_lock')||q.includes('DELETE FROM ct_waitlist'))return {rowCount:1,rows:[]};
    if(q.includes('count(*)::int AS n'))return {rows:[{n:active}]};
    if(q.includes('FROM ct_users')) {
      // The same eligibility condition must be used by directory and booking.
      assert.match(q,/role = 'faculty' AND account_status='active'/);
      assert.doesNotMatch(q,/email_verified_at|wmsu/);
      const eligible=person.role==='faculty'&&person.account_status==='active'&&(!args||args[0]===person.id);
      return {rowCount:eligible?1:0,rows:eligible?[person]:[]};
    }
    if(q.includes('SELECT slot_date')) return {rows:booked};
    if(q.includes('INSERT INTO ct_appointments')) { if(conflict) throw Object.assign(Error('duplicate'),{code:'23505'}); writes.push(args); return {rowCount:1}; }
    throw Error('Unexpected query: '+q);
  }};
  pool.connect=async()=>({...pool,release(){}});
  const bad=(_,error,status=400)=>({status,error}),send=(_,status,body)=>({status,body});
  const scheduleFor=async id=>{assert.equal(id,person.id);return {slots,customized:true};};
  return {pool,writes, list:()=>facultyList(pool),get:()=>getSlots('GET',{pathname:'/api/slots',searchParams:new URLSearchParams({facultyId:person.id})},pool,isBookableFaculty,bad,send,{},scheduleFor,validSlot),book:(data={},studentRole='student')=>book('POST',{pathname:'/api/appointments'},{id:'student-1',role:studentRole,firstName:'Demo',lastName:'Student'},{},{},pool,isBookableFaculty,bad,send,async()=>({facultyId:person.id,date,time:'09:00',topic:'Test',...data}),(v,n)=>String(v??'').trim().slice(0,n),scheduleFor,crypto,async()=>{},async()=>{},async id=>({id}),validSlot,transaction,bookingLocks,enforceActiveLimit,fail,attendeeNames).catch(e=>{if(e.status)return {status:e.status,error:e.message};throw e;})};
}
test('private faculty without verified email appears in directory and exposes saved slots',async()=>{const f=fixture();assert.equal((await f.list()).length,1);const r=await f.get();assert.equal(r.status,200);assert.deepEqual(r.body.slots,offered.slice(0,2));});
test('unverified WMSU faculty can be booked without student-style email OTP',async()=>{const f=fixture({email:'staff@wmsu.edu.ph'});assert.equal((await f.book()).status,201);assert.equal(f.writes.length,1);});
test('reserved and past slots are excluded from availability',async()=>{const f=fixture({booked:[offered[0]]});assert.deepEqual((await f.get()).body.slots,[offered[1]]);});
test('custom empty availability stays empty rather than falling back',async()=>{const f=fixture({slots:[]});assert.deepEqual((await f.get()).body.slots,[]);assert.equal((await f.book()).status,400);});
test('inactive or nonfaculty recipients cannot be listed or booked',async()=>{for(const config of [{status:'suspended'},{role:'student'},{role:'admin'}]){const f=fixture(config);assert.equal((await f.list()).length,0);assert.equal((await f.get()).status,400);assert.equal((await f.book()).status,400);assert.equal(f.writes.length,0);}});
test('unoffered slots and duplicate active bookings remain rejected',async()=>{const f=fixture();assert.equal((await f.book({time:'15:00'})).status,400);assert.equal((await f.book({date:past})).status,400);assert.equal((await fixture({conflict:true}).book()).status,409);assert.equal(f.writes.length,0);});
test('faculty cannot submit student bookings',async()=>{const f=fixture();assert.equal((await f.book({},'faculty')).status,403);assert.equal(f.writes.length,0);});

test('same-day booking rejected at Philippine midnight',async()=>{const today=campusDate();const f=fixture({slots:[{date:today,time:'09:00'}]});assert.equal((await f.get()).body.slots.length,0);assert.equal((await f.book({date:today})).status,400);assert.equal(f.writes.length,0);});
test('two active bookings prevent a third',async()=>{const f=fixture({active:2});assert.equal((await f.book()).status,409);assert.equal(f.writes.length,0);});
test('one active booking permits a second',async()=>{const f=fixture({active:1});assert.equal((await f.book()).status,201);});

test('group booking persists primary and additional names on one appointment',async()=>{const f=fixture();assert.equal((await f.book({attendees:['Second Student','Third Student']})).status,201);assert.equal(f.writes.length,1);assert.deepEqual(JSON.parse(f.writes[0][7]),['Demo Student','Second Student','Third Student']);});
test('group booking rejects nine attendees and duplicate names before writes',async()=>{const f=fixture();assert.equal((await f.book({attendees:Array.from({length:8},(_,i)=>`Guest ${i}`)})).status,400);assert.equal((await f.book({attendees:['demo student']})).status,400);assert.equal(f.writes.length,0);});
