import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import crypto from 'node:crypto';

// Exercise the actual POST route with a fake PostgreSQL connection (no live writes).
const source=readFileSync(new URL('../server-postgres.mjs',import.meta.url),'utf8');
const start=source.indexOf('    if (method === "POST" && url.pathname === "/api/messages")');
const end=source.indexOf('    if (method === "PATCH" && url.pathname === "/api/profile")',start);
assert.ok(start>=0 && end>start);
const route=new (Object.getPrototypeOf(async function(){}).constructor)('method','url','req','res','user','pool','bodyJSON','textField','bad','send','crypto','permittedAttachment','notify','consumeRateLimit',source.slice(start,end));
async function attempt({role='faculty',recipient={id:'student-1',role:'student'},data={},limited=false,failNotify=false,original=null}={}){
  const events=[],queries=[];
  const client={query:async(q,args)=>{events.push(q.startsWith('INSERT')?'insert':q);if(q.startsWith('INSERT'))assert.equal(args[3],recipient.id);return {rows:[]};},release:()=>events.push('release')};
  const pool={query:async(q,args)=>{queries.push({q,args});if(q.includes('FROM ct_users'))return {rows:recipient?[recipient]:[]};if(q.includes('FROM ct_messages'))return {rows:original?[original]:[]};throw Error(`Unexpected query ${q}`);},connect:async()=>client};
  const send=(_,status,body)=>({status,body});
  const result=await route('POST',{pathname:'/api/messages'},{},{},{id:'faculty-1',role},pool,async()=>({recipientEmail:'  Student@wmsu.edu.ph ',subject:'Hello',body:'Test message',...data}),(v,m)=>String(v??'').trim().slice(0,m),(_,message,status=400)=>({status,message}),send,crypto,()=>({name:'',type:'',payload:''}),async(...args)=>{assert.equal(args.at(-1),client);events.push('notify');if(failNotify)throw Error('notification unavailable');},async()=>({allowed:!limited,retryAfterSeconds:5})).catch(error=>({error}));
  return {result,events,queries};
}
test('faculty can send to exact normalized student email without an appointment',async()=>{const {result,events,queries}=await attempt();assert.equal(result.status,201);assert.deepEqual(events,['BEGIN','insert','notify','COMMIT','release']);assert.deepEqual(queries[0].args,['','student@wmsu.edu.ph']);assert.match(queries[0].q,/email_verified_at IS NOT NULL/);assert.match(queries[0].q,/account_status='active'/);assert.ok(!queries.some(q=>q.q.includes('ct_appointments')));});
test('missing or ineligible recipients rejected before writes',async()=>{const {result,events}=await attempt({recipient:null});assert.equal(result.status,403);assert.deepEqual(events,[]);});
test('same-role recipients rejected',async()=>{const {result,events}=await attempt({recipient:{id:'faculty-2',role:'faculty'}});assert.equal(result.status,403);assert.deepEqual(events,[]);});
test('admin cannot send',async()=>{const {result}=await attempt({role:'admin'});assert.equal(result.status,403);});
test('unauthorized thread rejected',async()=>{const {result,events}=await attempt({data:{threadId:'private-thread'},original:{sender_id:'someone-else',recipient_id:'student-1'}});assert.equal(result.status,403);assert.deepEqual(events,[]);});
test('notification failure rolls back message insert',async()=>{const {result,events}=await attempt({failNotify:true});assert.match(result.error.message,/notification unavailable/);assert.deepEqual(events,['BEGIN','insert','notify','ROLLBACK','release']);});
test('rate limit blocks excessive sends',async()=>{const {result,events}=await attempt({limited:true});assert.equal(result.status,429);assert.deepEqual(events,[]);});
