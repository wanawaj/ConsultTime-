import {useGlassConfirmV51} from "./GlassControlsV51.jsx";
import { useEffect, useRef, useState } from "react";
import Icon from "./Icon.jsx";
import ImageCropper from "./ImageCropper.jsx";
import { api } from "../services/api.js";
import { useAuth } from "../context/AuthContext.jsx";

const nameOf = u => [u?.firstName,u?.middleName,u?.lastName].filter(Boolean).join(" ")||"Student";
const initialsOf = u => [u?.firstName?.[0],u?.lastName?.[0]].filter(Boolean).join("").toUpperCase()||"ST";
const makeDraft = u => ({phoneNumber:u?.phoneNumber||"",backupEmail:u?.backupEmail||"",aboutMe:u?.aboutMe||"",profilePhoto:u?.profilePhoto||"",coverPhoto:u?.coverPhoto||""});
const normalizePhone = value => String(value||"").replace(/[\s-]/g,"").replace(/^09/,"+639");
const phoneValid = value => !value || /^(?:09\d{9}|\+639\d{9})$/.test(String(value).replace(/[\s-]/g,""));
const emailValid = (value, primary) => !value || (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()) && value.trim().toLowerCase() !== String(primary||"").trim().toLowerCase());
function Field({label,value}) {return <div className="csd-v32-profile-field"><dt>{label}</dt><dd>{value||"Not provided"}</dd></div>;}

export default function StudentProfileV32({user, appointments=[]}) {
  const {refreshUser,signOut} = useAuth();
  const [ask,confirmDialog]=useGlassConfirmV51();
  const [tab,setTab] = useState("personal");
  const [draft,setDraft] = useState(()=>makeDraft(user));
  const [editing,setEditing] = useState(false);
  const [saving,setSaving] = useState(false);
  const [notice,setNotice] = useState(null);
  const [crop,setCrop] = useState(null);
  const [challenge,setChallenge]=useState("");
  const [code,setCode]=useState("");
  const [passwords,setPasswords] = useState({current:"",next:"",confirm:""});
  const profileInput=useRef(null),coverInput=useRef(null);
  const saved=makeDraft(user);
  const dirty=Object.keys(saved).some(key=>draft[key]!==saved[key]);
  useEffect(()=>{if(!editing)setDraft(makeDraft(user));},[user?.id,user?.phoneNumber,user?.backupEmail,user?.aboutMe,user?.profilePhoto,user?.coverPhoto,editing]);
  useEffect(()=>{if(!editing||!dirty)return;const warn=e=>{e.preventDefault();e.returnValue="";};window.addEventListener("beforeunload",warn);return()=>window.removeEventListener("beforeunload",warn);},[editing,dirty]);
  useEffect(()=>()=>{if(crop?.src) URL.revokeObjectURL(crop.src);},[crop]);
  const name=nameOf(user),initials=initialsOf(user),verified=Boolean(user?.emailVerifiedAt);
  const phoneError=editing&&!phoneValid(draft.phoneNumber);
  const emailError=editing&&!emailValid(draft.backupEmail,user?.email);
  const edit=(key,value)=>{if(!editing)return;setDraft(prev=>({...prev,[key]:value}));setNotice(null);};
  const cancelEdit=()=>{const apply=()=>{setDraft(makeDraft(user));setEditing(false);setNotice(null);};if(dirty)ask("Discard unsaved profile changes?",apply);else apply();};
  const changeTab=next=>{const apply=()=>{setDraft(makeDraft(user));setEditing(false);setTab(next);setNotice(null);};if(editing&&dirty)ask("Discard unsaved profile changes?",apply);else apply();};
  function selectPhoto(event,kind){const file=event.target.files?.[0];event.target.value="";if(!file)return;
    if(!["image/png","image/jpeg","image/webp"].includes(file.type)){setNotice({kind:"error",text:"Choose a PNG, JPG or WebP image."});return;}
    if(file.size>6*1024*1024){setNotice({kind:"error",text:"Choose a photo smaller than 6 MB."});return;}
    setCrop({src:URL.createObjectURL(file),kind});
  }
  function removeImage(key){ask(`Remove your ${key==="profilePhoto"?"profile picture":"cover photo"}?`,()=>edit(key,""));}
  async function saveProfile(e){e.preventDefault();setNotice(null);
    if(phoneError||emailError){setNotice({kind:"error",text:"Please correct the highlighted fields."});return;}
    setSaving(true);
    try{await api("/profile",{method:"PATCH",body:{...draft,phoneNumber:normalizePhone(draft.phoneNumber),backupEmail:draft.backupEmail.trim().toLowerCase()}});
      await refreshUser();setEditing(false);setNotice({kind:"success",text:"Your updated profile has been saved."});
    }catch(err){setNotice({kind:"error",text:err.message});}finally{setSaving(false);}
  }
  async function changePassword(e){e.preventDefault();setNotice(null);
    if(passwords.next!==passwords.confirm)return setNotice({kind:"error",text:"New passwords do not match."});
    if(passwords.next===passwords.current)return setNotice({kind:"error",text:"Choose a different new password."});
    setSaving(true);
    try{
      if(challenge){
        await api("/password/reset/verify",{method:"POST",body:{challengeId:challenge,code,newPassword:passwords.next}});
        setPasswords({current:"",next:"",confirm:""});setChallenge("");setCode("");await signOut();return;
      }
      const r=await api("/profile/change-password",{method:"POST",body:{currentPassword:passwords.current,newPassword:passwords.next}});
      if(!r.requiresPasswordOtp || !r.challengeId)throw Error("Password verification is unavailable. Refresh and try again.");
      setChallenge(r.challengeId);setNotice({kind:"success",text:"Enter the six-digit code sent to your WMSU email. Your password has not changed yet."});
    }catch(err){setNotice({kind:"error",text:err.message});}finally{setSaving(false);}
  }
  return <section className="csd-v32-student-profile csd-v33-student-profile">
    <header className="csd-v32-student-heading"><h1>My student profile<span className="csd-wave">.</span></h1><p>Personalize your campus identity and manage your account securely.</p></header>
    <div className="csd-v32-profile-layout csd-v33-profile-layout">
      <aside className="csd-v32-profile-rail csd-v33-profile-rail">
        <div className="csd-v32-profile-cover csd-v33-profile-cover" style={draft.coverPhoto?{backgroundImage:`linear-gradient(180deg,transparent,rgba(14,9,9,.52)),url("${draft.coverPhoto}")`}:undefined}>
          {editing && <button type="button" className="csd-v33-cover-edit" onClick={()=>coverInput.current?.click()}><Icon name="camera" size={16}/> Change cover</button>}
          {editing&&draft.coverPhoto&&<button type="button" className="csd-v34-cover-remove" title="Remove cover photo" aria-label="Remove cover photo" onClick={()=>removeImage("coverPhoto")}><Icon name="close" size={17}/></button>}
          <div className="csd-v32-profile-avatar csd-v33-profile-avatar">
            {draft.profilePhoto?<img src={draft.profilePhoto} alt="Your profile picture"/>:initials}
            {editing&&<button type="button" onClick={()=>profileInput.current?.click()} title="Change profile picture" aria-label="Change profile picture"><Icon name="camera" size={17}/></button>}
            {editing&&draft.profilePhoto&&<button type="button" className="csd-v34-avatar-remove" title="Remove profile picture" aria-label="Remove profile picture" onClick={()=>removeImage("profilePhoto")}><Icon name="close" size={15}/></button>}
          </div>
          <input ref={profileInput} type="file" accept="image/png,image/jpeg,image/webp" className="csd-v33-file-input" onChange={e=>selectPhoto(e,"profile")}/>
          <input ref={coverInput} type="file" accept="image/png,image/jpeg,image/webp" className="csd-v33-file-input" onChange={e=>selectPhoto(e,"cover")}/>
        </div>
        <div className="csd-v32-profile-identity"><h2 className="csd-v29-name-gradient">{name}</h2><p>{user?.program||user?.college||"Western Mindanao State University"}</p>
          <div className={`csd-v33-verification ${verified?"is-verified":""}`}><Icon name={verified?"check-circle":"shield"} size={16}/>{verified?"WMSU email verified":"Email verification not confirmed"}</div>
          <div className="csd-v32-profile-contact"><Icon name="mail" size={17}/><span>{user?.email||"University email not provided"}</span></div>
          {draft.phoneNumber&&<div className="csd-v32-profile-contact"><Icon name="phone" size={17}/><span>{draft.phoneNumber}</span></div>}
          <div className="csd-v32-profile-contact"><Icon name="graduation" size={17}/><span>{user?.college||"College not provided"}</span></div>
          <div className="csd-v32-profile-metrics"><div><strong>{appointments.length}</strong><span>Requests</span></div><div><strong>{appointments.filter(a=>a.status==="Approved").length}</strong><span>Approved</span></div></div>
          <p className="csd-v33-visibility-note"><Icon name="eye" size={14}/> Your profile photo is visible to authorized faculty.</p>
        </div>
      </aside>
      <main className="csd-v32-profile-main csd-v33-profile-main">
        <nav className="csd-v32-profile-tabs" role="tablist" aria-label="Student profile sections">{[{id:"personal",label:"My profile"},{id:"academic",label:"Academic record"},{id:"security",label:"Security & password"}].map(t=><button key={t.id} type="button" role="tab" aria-selected={tab===t.id} className={tab===t.id?"is-active":""} onClick={()=>changeTab(t.id)}>{t.label}</button>)}</nav>
        {notice&&<div className={`csd-v33-profile-notice is-${notice.kind}`} role={notice.kind==="error"?"alert":"status"}>{notice.text}</div>}
        {tab==="personal"&&<form className="csd-v33-profile-form" role="tabpanel" onSubmit={saveProfile}>
          <div className="csd-v34-profile-edit-head"><div><h2>{editing?"Edit your details":"Your personal details"}</h2><p>{editing?"Make your changes, then save when you're ready.":"Select Edit Profile to change your information and photos."}</p></div>
            {!editing&&<button type="button" className="csd-v34-start-edit" onClick={()=>setEditing(true)}><Icon name="edit" size={16}/> Edit Profile</button>}</div>
          <div className="csd-v33-profile-input-grid">
            <label>Mobile number<input type="tel" inputMode="tel" autoComplete="tel" maxLength={25} readOnly={!editing} aria-invalid={phoneError} placeholder="09171234567 or +639171234567" value={draft.phoneNumber} onChange={e=>edit("phoneNumber",e.target.value)}/>{phoneError&&<small className="csd-v34-field-error">Use 09171234567 or +639171234567.</small>}</label>
            <label>Backup personal email<input type="email" autoComplete="email" maxLength={160} readOnly={!editing} aria-invalid={emailError} placeholder="name@gmail.com" value={draft.backupEmail} onChange={e=>edit("backupEmail",e.target.value)}/>{emailError&&<small className="csd-v34-field-error">Enter a valid email different from your university email.</small>}</label>
          </div>
          <label>About me<textarea rows={5} maxLength={480} readOnly={!editing} placeholder="Share your academic interests and goals." value={draft.aboutMe} onChange={e=>edit("aboutMe",e.target.value)}/><small>{draft.aboutMe.length}/480 characters</small></label>
          {editing&&<div className="csd-v33-profile-save-row"><span>Student ID, legal name and WMSU email remain protected.</span><div className="csd-v34-edit-actions"><button type="button" onClick={cancelEdit} disabled={saving}>Cancel</button><button type="submit" disabled={saving||phoneError||emailError}><Icon name="save" size={17}/>{saving?"Saving…":"Save Changes"}</button></div></div>}
        </form>}
        {tab==="academic"&&<div className="csd-v32-profile-content" role="tabpanel"><h2>Your academic record</h2><p>Your legal name, student ID, WMSU email, college, course and year level are locked. Contact the administrator for corrections.</p><dl className="csd-v32-profile-field-grid"><Field label="Full legal name" value={name}/><Field label="Student ID" value={user?.studentId}/><Field label="WMSU email" value={user?.email}/><Field label="College / department" value={user?.college}/><Field label="Program / course" value={user?.program}/><Field label="Year level" value={user?.yearLevel}/></dl></div>}
        {tab==="security"&&<form className="csd-v33-profile-form" onSubmit={changePassword} role="tabpanel"><h2>Security & password</h2><div className={`csd-v33-verification ${verified?"is-verified":""}`}><Icon name={verified?"check-circle":"shield"} size={18}/>{verified?"Your WMSU email is verified":"Email verification is not confirmed"}</div>
          <p>Use a strong password with uppercase and lowercase letters, a number and a symbol. Other sessions are ended when you change it.</p>
          <label>Current password<input readOnly={!!challenge} type="password" autoComplete="current-password" required value={passwords.current} onChange={e=>setPasswords(v=>({...v,current:e.target.value}))}/></label>
          <label>New password<input readOnly={!!challenge} type="password" autoComplete="new-password" required minLength={8} maxLength={128} value={passwords.next} onChange={e=>setPasswords(v=>({...v,next:e.target.value}))}/></label>
          <label>Confirm new password<input readOnly={!!challenge} type="password" autoComplete="new-password" required value={passwords.confirm} onChange={e=>setPasswords(v=>({...v,confirm:e.target.value}))}/></label>
          {challenge&&<label>WMSU verification code<input autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,''))}/><small>Code expires in five minutes. Cancel and start again if expired.</small><button type="button" disabled={saving} onClick={()=>{setChallenge('');setCode('');setPasswords({current:'',next:'',confirm:''});setNotice(null);}}>Cancel verification</button></label>}
          <div className="csd-v33-profile-save-row"><span>Verified email and current password required. Successful changes sign you out.</span><button type="submit" disabled={saving}><Icon name="shield" size={17}/>{saving?"Updating…":challenge?"Verify code & change password":"Send verification code"}</button></div>
        </form>}
      </main>
    </div>
    {crop&&<ImageCropper source={crop.src} kind={crop.kind} onCancel={()=>setCrop(null)} onApply={data=>{edit(crop.kind==="profile"?"profilePhoto":"coverPhoto",data);setCrop(null);}}/>}
    {confirmDialog}
  </section>;
}
