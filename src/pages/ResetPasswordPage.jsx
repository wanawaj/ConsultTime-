import { useState } from 'react';
import { Link } from 'react-router-dom';
import AuthFrame from '../components/AuthFrame.jsx';
import PasswordField from '../components/PasswordField.jsx';
import { api } from '../services/api.js';
import { validPassword } from '../utils/passwordRules.js';
export default function ResetPasswordPage(){
 const [email,setEmail]=useState(''),[challenge,setChallenge]=useState(''),[code,setCode]=useState(''),[password,setPassword]=useState(''),[confirm,setConfirm]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[done,setDone]=useState(false);
 async function submit(e){e.preventDefault();setBusy(true);setError('');try{
  if(!challenge){const r=await api('/password/reset/request',{method:'POST',body:{email}});setChallenge(r.challengeId);}
  else{if(!validPassword(password)||password!==confirm)throw Error('Passwords must match and meet all password requirements.');await api('/password/reset/verify',{method:'POST',body:{challengeId:challenge,code,newPassword:password}});setDone(true);setPassword('');setConfirm('');}
 }catch(e){setError(e.message);}finally{setBusy(false);}}
 return <AuthFrame title="Password recovery" description="Recover access with your registered WMSU inbox.">{done?<p className="ct-auth-information">Password changed. Sign in again with your new password.</p>:<form className="ct-auth-form" onSubmit={submit}>{!challenge?<label className="ct-field"><span>WMSU email</span><input type="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@wmsu.edu.ph"/></label>:<><p className="ct-auth-information">If eligible, a code was sent to your WMSU inbox. It expires in five minutes.</p><label className="ct-field"><span>Six-digit code</span><input required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,''))}/></label><PasswordField label="New password" id="reset-new" value={password} onChange={e=>setPassword(e.target.value)} autoComplete="new-password"/><PasswordField label="Confirm password" id="reset-confirm" value={confirm} onChange={e=>setConfirm(e.target.value)} autoComplete="new-password"/><p className="ct-auth-information">8–128 characters, upper/lowercase, number, symbol, no spaces.</p><button type="button" className="ct-btn" disabled={busy} onClick={()=>{setChallenge('');setCode('');setError('');}}>Request another code (60-second cooldown)</button></>}{error&&<p className="ct-form-error" role="alert">{error}</p>}<button type="submit" disabled={busy} className="ct-btn ct-btn-primary ct-form-submit">{busy?'Please wait…':challenge?'Reset password':'Send code'}</button></form>}<Link className="ct-btn ct-form-submit" to="/login">Return to Sign In</Link></AuthFrame>;
}
