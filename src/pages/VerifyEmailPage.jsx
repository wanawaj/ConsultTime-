import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import AuthFrame from "../components/AuthFrame.jsx";
import { useAuth } from "../context/AuthContext.jsx";

export default function VerifyEmailPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { verifyEmail, resendVerification } = useAuth();

  const [email, setEmail] = useState(location.state?.email || "");
  const [registrationToken, setRegistrationToken] = useState(location.state?.registrationToken || "");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [resendPassword, setResendPassword] = useState("");
  const [resendBusy, setResendBusy] = useState(false);
  const [resendMessage, setResendMessage] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    setError("");

    const normalizedEmail = email.trim().toLowerCase();

    if (!/^[^\s@]+@wmsu\.edu\.ph$/.test(normalizedEmail)) {
      return setError("Enter your valid WMSU email.");
    }

    if (!/^\d{6}$/.test(code)) {
      return setError("Enter the 6-digit verification code.");
    }

    setBusy(true);

    try {
      await verifyEmail(normalizedEmail, code, registrationToken);
      navigate("/login", { replace: true, state: { email: normalizedEmail, verified: true, registrationComplete: Boolean(registrationToken) } });
    } catch (err) {
      setError(err.message || "Verification failed. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const handleResend = async (e) => {
    e.preventDefault();
    setError("");
    setResendMessage("");

    if (!/^[^\s@]+@wmsu\.edu\.ph$/.test(email.trim().toLowerCase())) {
      return setError("Enter your valid WMSU email.");
    }

    if (!resendPassword) {
      return setError("Enter your account password to resend the code.");
    }

    setResendBusy(true);

    try {
      const result = await resendVerification(email, resendPassword, registrationToken);
      if (result.registrationToken) {
        setRegistrationToken(result.registrationToken);
        setCode("");
        navigate("/verify-email", { replace: true, state: { email: email.trim().toLowerCase(), registrationToken: result.registrationToken } });
      }
      setResendMessage(
        result.message ||
          "If your account is eligible, a verification code will be sent.",
      );
    } catch (err) {
      setError(err.message || "Unable to request another code.");
    } finally {
      setResendPassword("");
      setResendBusy(false);
    }
  };

  return (
    <AuthFrame
      title={registrationToken ? "Step 3 of 3 — Verify your email" : "Verify your WMSU email"}
      description={registrationToken ? "Enter the six-digit code to finish creating your account. Your account is not saved until you verify." : "Enter the six-digit verification code sent to your university email."}
      sideLabel="EMAIL VERIFICATION"
    >

      <form className="ct-auth-form" onSubmit={submit}>
        <label className="ct-field">
          <span>University Email</span>
          <input
            type="email"
            value={email}
            readOnly={Boolean(registrationToken)}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="student@wmsu.edu.ph"
            autoComplete="email"
            required
          />
        </label>

        <label className="ct-field">
          <span>Verification Code</span>
          <input
            type="text"
            inputMode="numeric"
            maxLength={6}
            pattern="[0-9]{6}"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
            placeholder="Enter 6-digit OTP"
            autoComplete="one-time-code"
            required
          />
          <small>This code expires after 5 minutes. {registrationToken && "No student account exists until this code is verified."}</small>
        </label>

        {error && (
          <p className="ct-form-error" role="alert">
            {error}
          </p>
        )}

        <button type="submit" className="ct-btn ct-btn-primary" disabled={busy || resendBusy}>
          {busy ? "Verifying..." : registrationToken ? "Verify OTP & Create Account" : "Verify Email"}
        </button>
      </form>

      <form className="ct-auth-form" onSubmit={handleResend}>
        <label className="ct-field">
          <span>Didn't receive your code?</span>
          <small>Enter your account password to request another code.</small>
          <input
            type="password"
            value={resendPassword}
            onChange={(e) => setResendPassword(e.target.value)}
            placeholder="Account password"
            autoComplete="current-password"
            required
          />
        </label>

        <button
          type="submit"
          className="ct-btn ct-btn-outline"
          disabled={busy || resendBusy}
        >
          {resendBusy ? "Sending..." : "Resend Verification Code"}
        </button>

        {resendMessage && (
          <p role="status" aria-live="polite">
            {resendMessage}
          </p>
        )}
      </form>

      <p className="ct-auth-switch">
        Need to start again? <Link to="/signup">Back to Signup</Link>
      </p>
    </AuthFrame>
  );
}
