import test from 'node:test';
import assert from 'node:assert/strict';
import {handlePostgresAdmin} from '../admin-v38-postgres.mjs';
const url=new URL('https://example.com/api/admin/user-records/stu-1');
const call=(role,pool)=>handlePostgresAdmin({method:'GET',url,user:{role},pool});
test('individual profile records require administrator permission',async()=>{for(const role of ['student','faculty'])assert.equal((await call(role,{query(){throw Error('No database access allowed');}})).status,403);});
test('profile lookup and audit use exact account ID, not name',async()=>{const queries=[];const profile={id:'stu-1',role:'student',firstName:'Same name'};const event={id:'audit-1'};const result=await call('admin',{async query(q,p){queries.push([q,p]);return {rows:q.includes('FROM ct_users')?[profile]:[event]};}});assert.deepEqual(result.data,{user:profile,events:[event]});assert.equal(queries.length,2);assert.deepEqual(queries.map(q=>q[1]),[['stu-1'],['stu-1']]);assert.match(queries[1][0],/student_id=\$1 OR faculty_id=\$1/);assert.doesNotMatch(queries[0][0],/password_hash/);});
test('unknown individual record returns not found without fetching logs',async()=>{let queries=0;const result=await call('admin',{async query(){queries++;return {rows:[]};}});assert.equal(result.status,404);assert.equal(queries,1);});
