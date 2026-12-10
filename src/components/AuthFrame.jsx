import { Link, useLocation } from "react-router-dom";
import "../styles/consulttime-auth-v22.css";
import "../styles/consulttime-auth-v23.css";
import "../styles/consulttime-auth-v24.css";
import "../styles/consulttime-auth-v25.css";
import "../styles/consulttime-auth-v26.css";

/**
 * ConsultTime V22 auth presentation frame.
 * All sign-in, WMSU registration, verification and password form logic remains
 * in its existing page component; this frame only supplies the visual layout.
 */
export default function AuthFrame({
  title,
  description,
  children,
  wide = false,
  sideLabel = "STAY CONNECTED",
  pageClassName = "",
}) {
  const { pathname } = useLocation();
  const isSignup = pathname === "/signup" || pathname === "/register";
  const isLogin = pathname === "/login";

  const sideTitle = isSignup
    ? "Welcome back."
    : isLogin
      ? "Your next conversation starts here."
      : "A better way to stay connected.";
  const sideDescription = isSignup
    ? "Already part of ConsultTime? Sign in to return to your consultations, schedules and updates."
    : isLogin
      ? "New to ConsultTime? Create an account and bring your academic consultations into one organized space."
      : "Make every consultation count, with less arranging and more connecting.";
  const sideDestination = isSignup ? "/login" : "/signup";
  const sideButtonText = isSignup ? "Sign in" : "Create account";

  return (
    <div className={`ct-auth-page ct-auth-v22 ct-auth-v23 ct-auth-v24 ct-auth-v25 ct-auth-v26 ${pageClassName}`.trim()}>
      <div
        className={`ct-auth-card${wide ? " wide" : ""}${
          isLogin ? " ct-auth-card--login" : " ct-auth-card--signup"
        }`}
      >
        <aside className="ct-auth-decoration">
          <div className="ct-auth-decoration-top">
            <span className="ct-auth-decoration-dot" aria-hidden="true" />
            {sideLabel}
          </div>

          <div className="ct-auth-v22-side-message">
            <span className="ct-auth-v22-side-index" aria-hidden="true">
              CONSULTTIME / WMSU
            </span>
            <h2>{sideTitle}</h2>
            <p>{sideDescription}</p>
            <Link className="ct-auth-v22-switch" to={sideDestination}>
              <span>{sideButtonText}</span>
              <span className="ct-auth-v22-switch-arrow" aria-hidden="true">↗</span>
            </Link>
          </div>

        </aside>

        <div className="ct-auth-content">
          <div className="ct-auth-v22-form-top">
            <span className="ct-auth-v22-form-kicker">
              <span aria-hidden="true" />
              SECURE CAMPUS ACCESS
            </span>
            <span className="ct-auth-v22-form-label">{isLogin ? "01 / 02" : isSignup ? "02 / 02" : "ACCOUNT"}</span>
          </div>
          <div className="ct-auth-heading">
            <h1 className="ct-auth-v24-shine">{title}</h1>
            <p>{description}</p>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}
