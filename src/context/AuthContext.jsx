import { createContext, useContext, useEffect, useState } from "react";
import { api } from "../services/api.js";
const AuthContext = createContext(null);
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    api("/me")
      .then((r) => {
        if (active) setUser(r.user);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);
  const signIn = async (credentials) => {
    const r = await api("/login", { method: "POST", body: credentials });
    if(r.requiresLoginOtp || r.requiresAdminOtp || r.requiresVerification)return r;
    if(r.user && (['faculty','admin'].includes(r.user.role) || (r.user.role==='student' && r.user.emailVerifiedAt))) {setUser(r.user);return r;}
    throw new Error("Secure sign-in is unavailable. Check the PostgreSQL backend version.");
  };

  const completeAdminSignIn = async (challengeId, code) => {
    const r = await api("/login/otp/verify", {method:"POST",body:{challengeId,code}});
    if(!r.user)throw Error("Sign-in verification failed.");
    setUser(r.user);return r.user;
  };
  const resendAdminOtp = async (challengeId) => api("/login/otp/resend", {method:"POST",body:{challengeId}});

  const register = async (details) => {
    const r = await api("/register", {
      method: "POST",
      body: details,
    });

    // Registration does not create a login session.
    // The student must verify their WMSU email first.
    if (r.requiresVerification !== true || r.verificationEmailSent !== true || typeof r.registrationToken !== "string" || !r.registrationToken) {
      throw new Error("Email verification could not be started.");
    }

    return r;
  };

  const verifyEmail = async (email, code, registrationToken) => {
    const r = await api("/verify-email", {
      method: "POST",
      body: { email, code, registrationToken },
    });

    if (!r.verified) throw new Error("Email verification could not be completed.");
    return r;
  };

  const resendVerification = async (email, password, registrationToken) => {
    const r = await api("/resend-verification", {
      method: "POST",
      body: {
        email: email.trim().toLowerCase(),
        password,
        registrationToken,
      },
    });

    return r;
  };

  const refreshUser = async () => {
    const r = await api("/me");
    setUser(r.user || null);
    return r.user;
  };
  const signOut = async () => {
    try {
      await api("/logout", { method: "POST" });
    } finally {
      setUser(null);
    }
  };
  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        signIn,
        completeAdminSignIn,
        resendAdminOtp,
        register,
        verifyEmail,
        resendVerification,
        refreshUser,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("Auth context missing");
  return value;
}
