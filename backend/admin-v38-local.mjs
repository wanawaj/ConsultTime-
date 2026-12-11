import crypto from 'node:crypto';
import { academicInput,accountView,clean,publicCatalog,validateAccount,otpRecord,isOtpValid,mailAdminCode } from './admin-v38-shared.mjs';
import { validPassword } from '../src/utils/passwordRules.js';

export const adminChallenges=new Map();
export async function startLocalAdminChallenge(user){
  const record=otpRecord(user.email);
  adminChallenges.set(record.id,{...record,userId:user.id,email:user.email,attempts:0,resends:0});
  try {await mailAdminCode(user.email,record.code);}catch(err){adminChallenges.delete(record.id);throw err;}
  return {requiresAdminOtp:true,challengeId:record.id,email:user.email,expiresIn:300};
}
export async function handleLocalAdminOtp({method,url,body,db,save,send,bad,sessions,cleanUser}){
  if(!['/api/admin/otp/verify','/api/admin/otp/resend'].includes(url.pathname)||method!=='POST')return false;
  const data=await body(),record=adminChallenges.get(String(data.challengeId||''));
  if(!record||new Date(record.expiresAt)<=new Date()||record.attempts>=5)return {status:400,error:'Code expired or unavailable. Sign in again.'};
  const person=db.users.find(u=>u.id===record.userId&&u.role==='admin'&&u.accountStatus!=='suspended');
  if(!person)return {status:403,error:'Account unavailable.'};
  if(url.pathname.endsWith('resend')){
    if(Date.now()-new Date(record.lastSentAt).getTime()<60_000||record.resends>=3)return {status:429,error:'Please wait before requesting another code.'};
    const next=otpRecord(person.email);
    try{await mailAdminCode(person.email,next.code);}catch(err){return {status:503,error:'Unable to send administrator code.'};}
    adminChallenges.delete(record.id);adminChallenges.set(next.id,{...next,userId:person.id,email:person.email,attempts:0,resends:record.resends+1});
    return {status:200,data:{requiresAdminOtp:true,challengeId:next.id,email:person.email,expiresIn:300}};
  }
  if(!isOtpValid(record,String(data.code||''),person.email)){
    record.attempts+=1;return {status:401,error:'Incorrect or expired code.'};
  }
  adminChallenges.delete(record.id);
  db.auditLogs ||= [];db.auditLogs.unshift({id:crypto.randomUUID(),actorId:person.id,actorName:`${person.firstName} ${person.lastName}`,action:"admin.login.otp_verified",targetType:"user",targetId:person.id,details:"Administrator signed in with email OTP",createdAt:new Date().toISOString()});save();
  const token=crypto.randomBytes(32).toString('hex');sessions.set(token,{userId:person.id,expiration:Date.now()+86400000});
  return {status:200,data:{user:cleanUser(person)},headers:{'Set-Cookie':`consulttime_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=86400${process.env.NODE_ENV==='production'?'; Secure':''}`}};
}

export async function handleLocalAdmin({method,url,user,body,db,save,hashPassword}){
  if(!url.pathname.startsWith('/api/admin/'))return null;
  if(user.role!=='admin')return {status:403,error:'Administrator access required.'};
  db.auditLogs||=[];db.academicHistory||=[];
  const audit=(action,targetType='',targetId='',details='')=>{
    db.auditLogs.unshift({id:crypto.randomUUID(),actorId:user.id,actorName:`${user.firstName} ${user.lastName}`,action,targetType,targetId,details,createdAt:new Date().toISOString()});save();
  };
  if(method==='GET'&&url.pathname==='/api/admin/catalog')return {status:200,data:publicCatalog()};
  if(method==='GET'&&url.pathname==='/api/admin/users')return {status:200,data:{users:db.users.map(accountView).sort((a,b)=>a.lastName.localeCompare(b.lastName))}};
  if(method==='GET'&&url.pathname==='/api/admin/audit')return {status:200,data:{events:db.auditLogs.slice(0,500)}};
  if(method==='GET'&&url.pathname==='/api/admin/academic')return {status:200,data:{active:db.academicSetting||null,history:db.academicHistory.slice(0,100)}};
  if(method==='PUT'&&url.pathname==='/api/admin/academic'){
    const data=academicInput(await body());const changed=JSON.stringify(data)!==JSON.stringify({schoolYear:db.academicSetting?.schoolYear,semester:db.academicSetting?.semester});
    if(changed){const event={...data,changedBy:user.id,changedAt:new Date().toISOString()};db.academicHistory.unshift({id:crypto.randomUUID(),...event});db.academicSetting={...event};audit('academic.term.updated','academic',data.schoolYear,`${data.schoolYear} ${data.semester}`);}
    return {status:200,data:{active:db.academicSetting}};
  }
  if(method==='POST'&&url.pathname==='/api/admin/users'){
    const data=await body(),role=clean(data.role,20);
    if(role==='student')return {status:403,error:'Students must register through WMSU email OTP verification using the PostgreSQL backend.'};
    const entry=validateAccount(data,role);
    if(!validPassword(data.password))return {status:400,error:'Set a secure temporary password matching password requirements.'};
    if(db.users.some(u=>u.email?.toLowerCase()===entry.email||role==='student'&&u.studentId?.toLowerCase()===entry.studentId.toLowerCase()))return {status:409,error:'Email or student ID is already registered.'};
    const account={...entry,id:crypto.randomUUID(),role,accountStatus:'active',emailVerifiedAt:data.verified===true?new Date().toISOString():null,passwordHash:await hashPassword(data.password),createdAt:new Date().toISOString()};
    db.users.push(account);audit('user.created','user',account.id,`Created ${role} account`);
    return {status:201,data:{user:accountView(account)}};
  }
  const match=url.pathname.match(/^\/api\/admin\/users\/([^/]+)$/);
  if(method==='PATCH'&&match){
    const target=db.users.find(u=>u.id===decodeURIComponent(match[1]));if(!target)return {status:404,error:'User not found.'};
    if(target.role==='admin')return {status:403,error:'Administrator accounts must be managed through the secure staff procedure.'};
    const data=await body(),action=data.action;
    if(action==='suspend'||action==='activate'){
      const next=action==='suspend'?'suspended':'active';if(target.accountStatus===next)return {status:200,data:{user:accountView(target)}};
      target.accountStatus=next;audit(`user.${next}`,'user',target.id,`Account ${next}`);
    }else if(action==='verify'){
      target.emailVerifiedAt ||= new Date().toISOString();audit('user.verified','user',target.id,'Account verified administratively');
    }else if(action==='edit'){
      const patch=validateAccount({...target,...data},target.role);
      if(db.users.some(u=>u.id!==target.id&&(u.email.toLowerCase()===patch.email||target.role==='student'&&u.studentId?.toLowerCase()===patch.studentId.toLowerCase())))return {status:409,error:'Email or student ID is already registered.'};
      Object.assign(target,patch);audit('user.updated','user',target.id,'User details updated');
    }else return {status:400,error:'Invalid user action.'};
    return {status:200,data:{user:accountView(target)}};
  }
  return null;
}
