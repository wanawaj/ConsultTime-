import {isWmsuEmail} from './email-policy.mjs';
export function passwordLoginAllowed(u){return !!(u?.account_status==='active' && (['faculty','admin'].includes(u.role) || u.role==='student' && isWmsuEmail(u.email) && u.email_verified_at));}
export function attendeeNames(extra,user){
 const fail=()=>Object.assign(Error('Enter up to seven additional, distinct attendee names (1–120 characters each).'),{status:400});
 const owner=[user.firstName,user.middleName,user.lastName].filter(Boolean).join(' ').trim().replace(/\s+/g,' ') || 'Booking student';
 if(extra===undefined)extra=[];if(!Array.isArray(extra)||extra.length>7)throw fail();
 const names=[owner];const seen=new Set([owner.toLowerCase()]);
 for(const raw of extra){if(typeof raw!=='string'||/[\x00-\x1f\x7f]/.test(raw))throw fail();const name=raw.trim().replace(/\s+/g,' ');if(!name||name.length>120||seen.has(name.toLowerCase()))throw fail();seen.add(name.toLowerCase());names.push(name);}
 return names;
}
