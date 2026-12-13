import {verifyPassword} from './auth.mjs';
import {transaction,fail} from './consultation-v50.mjs';
import {removeRegistrationChallenge} from './pending-registration.mjs';

// All statements, including cleanup, audit and slot release, are atomic.
// Do not delete or deactivate accounts from a browser-only operation.
export async function permanentlyDeleteAccount(pool, actor, targetId, input, {audit,releaseSlot}) {
 if(actor?.role!=='admin')throw fail(403,'Administrator access required.');
 if(!targetId||targetId.length>80)throw fail(400,'Invalid account ID.');
 if(actor.id===targetId)throw fail(403,'You cannot delete your own administrator account.');
 if(typeof input?.currentPassword!=='string'||!input.currentPassword||input.currentPassword.length>128||typeof input.confirmEmail!=='string'||input.confirmEmail.length>160)throw fail(400,'Enter your administrator password and the account email.');
 return transaction(pool,async c=>{
  // Serializes admin deletions, including two administrators attempting to delete each other.
  await c.query('SELECT pg_advisory_xact_lock(hashtext($1))',['admin-account-delete-v53']);
  const {rows:[admin]}=await c.query("SELECT id,password_hash FROM ct_users WHERE id=$1 AND role='admin' AND account_status='active' FOR UPDATE",[actor.id]);
  if(!admin||!await verifyPassword(input.currentPassword,admin.password_hash))throw fail(403,'Administrator password is incorrect or account is no longer active.');
  const {rows:[initial]}=await c.query('SELECT id,role FROM ct_users WHERE id=$1',[targetId]);
  if(!initial)throw fail(404,'Account no longer exists.');
  // Follow the existing booking lock order to prevent races with booking/rescheduling.
  if(initial.role==='student'){
   await c.query('SELECT pg_advisory_xact_lock(hashtext($1))',[`student-booking:${targetId}`]);
   const {rows}=await c.query("SELECT DISTINCT faculty_id FROM ct_appointments WHERE student_id=$1 AND status IN ('Pending','Approved') ORDER BY faculty_id",[targetId]);
   for(const row of rows)await c.query('SELECT pg_advisory_xact_lock(hashtext($1))',[`faculty-schedule:${row.faculty_id}`]);
  }else if(initial.role==='faculty'){
   await c.query('SELECT pg_advisory_xact_lock(hashtext($1))',[`faculty-schedule:${targetId}`]);
  }
  const {rows:[target]}=await c.query('SELECT id,role,email,account_status FROM ct_users WHERE id=$1 FOR UPDATE',[targetId]);
  if(!target)throw fail(404,'Account no longer exists.');
  if(input.confirmEmail.trim().toLowerCase()!==target.email.toLowerCase())throw fail(400,'The confirmation email does not match the selected account.');
  if(target.role==='admin'&&target.account_status==='active'){
   const {rows:[count]}=await c.query("SELECT count(*)::int AS n FROM ct_users WHERE role='admin' AND account_status='active'");
   if(count.n<=1)throw fail(409,'The last active administrator cannot be deleted.');
  }
  const {rows:slots}=await c.query(`SELECT faculty_id AS "facultyId",slot_date::text AS date,slot_time AS time FROM ct_appointments WHERE student_id=$1 AND status IN ('Pending','Approved')`,[targetId]);
  // Notifications on the other participant's account do not have an appointment/message FK.
  await c.query(`DELETE FROM ct_notifications n WHERE n.recipient_id=$1
   OR (n.entity_type='consultation' AND n.entity_id IN (SELECT id FROM ct_appointments WHERE student_id=$1 OR faculty_id=$1))
   OR (n.entity_type='message' AND n.entity_id IN (SELECT thread_id FROM ct_messages WHERE sender_id=$1 OR recipient_id=$1))
   OR (n.entity_type IN ('schedule','profile','user','account','faculty') AND n.entity_id=$1)`,[targetId]);
  // Retain audit event types/timestamps for accountability, without retaining the deleted identity or linked details.
  await c.query(`UPDATE ct_activity_audit SET
   actor_name=CASE WHEN actor_id=$1 THEN 'Deleted account' ELSE actor_name END,
   actor_id=CASE WHEN actor_id=$1 THEN NULL ELSE actor_id END,
   target_id='',details='Related account data permanently deleted.'
   WHERE actor_id=$1 OR (target_type IN ('user','account','faculty') AND target_id=$1)
   OR (target_type='consultation' AND target_id IN (SELECT id FROM ct_appointments WHERE student_id=$1 OR faculty_id=$1))`,[targetId]);
  await removeRegistrationChallenge(c,target.email);
  // FK cascades remove sessions, email/login OTPs, appointments, schedules, messages/attachments and waitlist entries.
  const deleted=await c.query('DELETE FROM ct_users WHERE id=$1 RETURNING id',[targetId]);
  if(deleted.rowCount!==1)throw fail(409,'Account could not be deleted. No changes were saved.');
  if(target.role==='student')for(const slot of slots)await releaseSlot(c,slot);
  await audit(c,actor,'user.deleted','account','',`Permanently deleted a ${target.role} account and its linked records.`);
  return {ok:true,deleted:true};
 });
}
