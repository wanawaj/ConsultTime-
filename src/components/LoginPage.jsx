import { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import AuthFrame from "./AuthFrame.jsx";
import PasswordField from "./PasswordField.jsx";
import { useAuth } from "../context/AuthContext.jsx";
export default function LoginPage() {
  const navigate = useNavigate();
  const { signIn, completeAdminSignIn, resendAdminOtp } = useAuth();
  const location = useLocation();
  const [email, setEmail] = useState(location.state?.email || "");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [adminChallenge,setAdminChallenge] = useState(null);
  const [code,setCode] = useState("");
  async function submit(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      if(adminChallenge){await completeAdminSignIn(adminChallenge.challengeId,code.trim());navigate("/portal");}
      else {const r=await signIn({ email: email.trim(), password });if(r?.requiresVerification){navigate('/verify-email',{state:{email:r.email || email.trim().toLowerCase(),staffVerification:true}});}else if(r?.requiresLoginOtp || r?.requiresAdminOtp){setAdminChallenge(r);setPassword("");setCode("");}else navigate("/portal");}
    } catch (err) {
      setError(err.message || "Unable to sign in.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <AuthFrame
      title={adminChallenge ? "Student sign-in verification" : "Welcome back"}
      description={adminChallenge ? "Enter the six-digit code sent to your registered WMSU email." : "Verified students use their WMSU email and password. Faculty and admins use their assigned email and password. Email verification is required for new or unverified student accounts."}
    >
      <form className="ct-auth-form" onSubmit={submit}>
        {location.state?.verified && !adminChallenge && <p role="status">{location.state?.registrationComplete ? "Account created and email verified. You can now sign in." : "Email verified. You can now sign in."}</p>}
        {adminChallenge ? <><label className="ct-field" htmlFor="admin-code"><span>One-time verification code</span><input id="admin-code" autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required value={code} onChange={e=>setCode(e.target.value.replace(/\D/g, "").slice(0,6))} placeholder="6-digit code" /></label><p className="ct-auth-switch">Code expires in five minutes. Maximum five attempts.</p></> : <>
        <label className="ct-field" htmlFor="login-email">
          <span>Email address</span>
          <input
            id="login-email"
            type="email"
            autoComplete="username"
            placeholder="Your account email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </label>
        <PasswordField
          label="Password"
          id="login-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
        />
        <div className="ct-form-between">
          <span>Sign in securely</span>
          <Link to="/forgot-password">Forgot password?</Link>
        </div>
        </>}
        {error && (
          <p className="ct-form-error" role="alert">
            {error}
          </p>
        )}
        <button
          disabled={busy}
          className="ct-btn ct-btn-primary ct-form-submit"
          type="submit"
        >
          {busy ? "Please wait…" : adminChallenge ? "Verify & Sign In" : "Sign In"}
        </button>
        {adminChallenge && <><button type="button" className="ct-btn" disabled={busy} onClick={async()=>{setError("");setBusy(true);try{const r=await resendAdminOtp(adminChallenge.challengeId);setAdminChallenge(r);setCode("");}catch(e){setError(e.message);}finally{setBusy(false);}}}>Resend code (60-second cooldown)</button><button type="button" className="ct-btn" onClick={()=>{setAdminChallenge(null);setCode("");setError("");}}>Back to sign in</button></>}
      </form>
      <p className="ct-auth-switch">
        New to ConsultTime? <Link to="/signup">Create an account</Link>
      </p>

      <p className="ct-auth-switch">
        Student email not verified yet?{" "}
        <Link to="/verify-email" state={{ email: email.trim().toLowerCase() }}>
          Verify Email
        </Link>
      </p>
      <p className="ct-auth-demo-note">
        Use a ConsultTime account created or provided for this system.
      </p>
    </AuthFrame>
  );
}
