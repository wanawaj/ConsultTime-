import { campusDate, validSlot, meetingLink, transaction, bookingLocks, enforceActiveLimit, canTransition, releaseWaitlist, reminders, fail } from "./db/consultation-v50.mjs";
import {handlePostgresAdmin,logAudit} from './admin-v38-postgres.mjs';
import { attendeeNames, passwordLoginAllowed } from "./db/consultation-v52.mjs";
import { issueLoginOtp, resendLoginOtp, completeLoginOtp } from "./db/login-otp.mjs";
import http from "node:http";
import crypto from "node:crypto";
import { pool, ensureSchema, closePool } from "./db/postgres.mjs";
import {
  hashPassword,
  verifyPassword,
  hashToken,
  safeSecretEquals,
} from "./db/auth.mjs";
import { userById, facultyList, isBookableFaculty } from "./db/users.mjs";
import { validPassword } from "../src/utils/passwordRules.js";
import { validStudentId } from "../src/utils/studentId.js";
import { validWmsuProgram } from "../src/data/wmsuPrograms.js";
import { isWmsuEmail } from "./db/email-policy.mjs";
import { verifyEmailOtp, issueEmailOtp } from "./db/otp-store.mjs";
import { startRegistration, resendRegistration, completeRegistration } from "./db/pending-registration.mjs";
import { sendOtpEmail } from "./db/email.mjs";
import {
  consumeRateLimit,
  clearRateLimit,
  getClientIp,
} from "./db/rate-limit.mjs";

const isProduction = process.env.NODE_ENV === "production";
const proxySecret = process.env.API_PROXY_SECRET || "";
if (isProduction && proxySecret.length < 32) {
  throw new Error(
    "Production requires API_PROXY_SECRET with at least 32 characters on Render and Cloudflare.",
  );
}

const port = Number(process.env.PORT || process.env.API_PORT || 3001);
const SESSION_LIFETIME_SECONDS = 24 * 60 * 60;
const cookieSecure = isProduction ? "; Secure" : "";
const cookieBase = `HttpOnly; SameSite=Lax; Path=/; Max-Age=${SESSION_LIFETIME_SECONDS}${cookieSecure}`;

function send(res, status, value, headers = {}) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    ...headers,
  });
  res.end(JSON.stringify(value));
}
const bad = (res, message, code = 400) => send(res, code, { error: message });
const textField = (value, max = 200) =>
  String(value ?? "")
    .trim()
    .slice(0, max);
const validEmail = (value) =>
  typeof value === "string" &&
  value.length <= 160 &&
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
const validYear = (value) =>
  [
    "1st Year",
    "2nd Year",
    "3rd Year",
    "4th Year",
    "5th Year",
    "6th Year",
  ].includes(value);

async function bodyJSON(req) {
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > 650_000) {
      const error = new Error("Request too large.");
      error.status = 413;
      throw error;
    }
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString("utf8");
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    const error = new Error("Invalid request data.");
    error.status = 400;
    throw error;
  }
}

function getCookie(req, key) {
  const cookies = (req.headers.cookie || "").split(";").map((x) => x.trim());
  const match = cookies.find((x) => x.startsWith(`${key}=`));
  return match?.slice(key.length + 1) || "";
}

async function currentUser(req) {
  const token = getCookie(req, "consulttime_session");
  if (!/^[0-9a-f]{64}$/.test(token)) return null;
  const result = await pool.query(
    `
    SELECT u.id, u.role, u.first_name AS "firstName", u.last_name AS "lastName",
           u.middle_name AS "middleName", u.student_id AS "studentId", u.email,
           u.college, u.program, u.year_level AS "yearLevel",
u.department, u.position, u.subjects, u.office, u.email_verified_at AS "emailVerifiedAt", (u.staff_recovery_email=u.email AND u.role IN ('faculty','admin')) AS "staffRecoveryEnabled",
           u.phone_number AS "phoneNumber", u.backup_email AS "backupEmail",
           u.about_me AS "aboutMe", u.profile_photo AS "profilePhoto",
           u.cover_photo AS "coverPhoto", u.account_status AS "accountStatus"
    FROM ct_sessions s JOIN ct_users u ON u.id = s.user_id
    WHERE s.token_hash = $1 AND s.expires_at > NOW()
      AND u.role IN ('faculty','admin','student')
  `,
    [hashToken(token)],
  );
  const user = result.rows[0] || null;

  if (!user || user.accountStatus === "suspended") return null;

  if (user.accountStatus !== "active") return null;
  if (user.role === "student" && (!isWmsuEmail(user.email) || !user.emailVerifiedAt)) return null;
  if (!["student", "faculty", "admin"].includes(user.role)) return null;

  return user;
}


// Student profile images are compressed client-side and restricted to raster data URLs.
function profileImage(value, maxLength) {
  if (value == null || value === "") return "";
  if (typeof value !== "string" || value.length > maxLength || !/^data:image\/(?:webp|png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(value)) {
    throw Object.assign(new Error("Choose a smaller PNG, JPEG or WebP photo."), { status: 400 });
  }
  return value;
}
function profileUpdate(data, email) {
  const phoneNumber = textField(data.phoneNumber, 25);
  const backupEmail = textField(data.backupEmail, 160).toLowerCase();
  if (phoneNumber && !/^(?:09\d{9}|\+639\d{9})$/.test(phoneNumber.replace(/[\s-]/g, "")))
    throw Object.assign(new Error("Enter a valid phone number."), { status: 400 });
  if (backupEmail && (!validEmail(backupEmail) || backupEmail === String(email).toLowerCase()))
    throw Object.assign(new Error("Enter a different, valid backup email address."), { status: 400 });
  return {
    phoneNumber: phoneNumber.replace(/[\s-]/g, "").replace(/^09/, "+639"),
    backupEmail,
    aboutMe: textField(data.aboutMe, 480),
    profilePhoto: profileImage(data.profilePhoto, 98000),
    coverPhoto: profileImage(data.coverPhoto, 165000),
  };
}


async function notify(recipientId, eventType, title, message, entityType = "", entityId = "", eventKey = null, db = pool) {
  await db.query(`INSERT INTO ct_notifications (id, recipient_id, event_key, event_type, title, message, entity_type, entity_id)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT (event_key) DO NOTHING`,
    [crypto.randomUUID(), recipientId, eventKey, eventType, textField(title,160), textField(message,400), entityType, entityId]);
}
const messageFields = `SELECT m.id, m.thread_id AS "threadId", m.sender_id AS "senderId", m.recipient_id AS "recipientId",
 m.subject, m.body, m.created_at AS "createdAt", m.attachment_name AS "attachmentName",
 CONCAT(s.first_name,' ',s.last_name) AS "senderName", CONCAT(r.first_name,' ',r.last_name) AS "recipientName"
 FROM ct_messages m JOIN ct_users s ON s.id=m.sender_id JOIN ct_users r ON r.id=m.recipient_id`;
const permittedAttachment = (data) => {
  if (data == null) return { name:"", type:"", payload:"" };
  const name=textField(data.name,100);
  const type=String(data.type||"");
  const allowedTypes = ["application/pdf", "image/png", "image/jpeg", "text/plain", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"];
  if (!name || !allowedTypes.includes(type) || typeof data.data!=="string" || !/^[A-Za-z0-9+/]+={0,2}$/.test(data.data))
    throw Object.assign(new Error("Unsupported attachment format."),{status:400});
  const bytes=Buffer.from(data.data,"base64");
  if (bytes.length>350000 || bytes.length===0) throw Object.assign(new Error("Attachment must be 350 KB or smaller."),{status:400});
  return {name, type, payload:bytes.toString("base64")};
};

function buildSlots() {
  const dates = [];
  for (let i = 1; i <= 24; i++) {
    const d = new Date(campusDate(Date.now() + i * 86_400_000)+"T12:00:00Z");
    if (d.getUTCDay() === 0 || d.getUTCDay() === 6) continue;
    dates.push(d.toISOString().slice(0, 10));
  }
  return dates.flatMap((date) =>
    ["09:00", "10:30", "13:00", "14:30"].map((time) => ({ date, time })),
  );
}

// V37: validated faculty schedule persisted in PostgreSQL. No student write access.
function validateFacultySlots(slots) {
  if (!Array.isArray(slots) || slots.length > 300) throw Object.assign(new Error('Maximum 300 availability slots per faculty member.'), {status:400});
  const today=campusDate();
  const limit=campusDate(Date.now()+180*86400000);
  const seen=new Set();
  for(const slot of slots){
    const d=slot?.date,t=slot?.time;
    if(typeof d!=='string'||typeof t!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(d)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(t)||
       !Number.isFinite(Date.parse(d+'T12:00:00Z'))||new Date(d+'T12:00:00Z').toISOString().slice(0,10)!==d||d<today||d>limit){
      throw Object.assign(new Error('Select real dates within 180 days and valid 24-hour times.'), {status:400});
    }
    seen.add(`${d} ${t}`);
  }
  return [...seen].sort().map(s=>({date:s.slice(0,10),time:s.slice(11)}));
}
async function scheduleFor(facultyId, db=pool) {
  const {rows}=await db.query('SELECT slots FROM ct_faculty_schedule WHERE faculty_id=$1',[facultyId]);
  return {slots:rows.length?rows[0].slots:buildSlots(),customized:!!rows.length};
}
const APPOINTMENT_SELECT = `
  SELECT a.id, a.student_id AS "studentId", a.faculty_id AS "facultyId",
         a.slot_date::text AS date, a.slot_time AS time, a.topic, a.notes, a.status,
         a.created_at AS "createdAt", a.updated_at AS "updatedAt", a.attendees, a.school_year AS "schoolYear", a.semester,
         a.decision_reason AS "decisionReason", a.meeting_link AS "meetingLink", a.session_notes AS "sessionNotes", a.follow_up AS "followUp", a.rating, a.feedback, a.reschedule_count AS "rescheduleCount",
         CONCAT(f.first_name, ' ', f.last_name) AS "facultyName",
         CONCAT(s.first_name, ' ', s.last_name) AS "studentName",
         s.profile_photo AS "studentProfilePhoto"
  FROM ct_appointments a
  JOIN ct_users f ON f.id = a.faculty_id
  JOIN ct_users s ON s.id = a.student_id
`;

async function appointmentById(id) {
  const { rows } = await pool.query(`${APPOINTMENT_SELECT} WHERE a.id = $1`, [
    id,
  ]);
  return rows[0] || null;
}

async function enforceRateLimits(
  req,
  res,
  {
    scope,
    identifier,
    accountLimit,
    accountWindowSeconds,
    ipLimit,
    ipWindowSeconds,
  },
) {
  const ip = getClientIp(req);

  // Fail closed if a trustworthy client IP is unavailable.
  if (!ip) {
    send(res, 503, {
      error: "Unable to process this request.",
    });
    return false;
  }

  const checks = [
    {
      scope: `${scope}:ip`,
      identifier: ip,
      limit: ipLimit,
      windowSeconds: ipWindowSeconds,
    },
  ];

  if (identifier) {
    checks.push({
      scope: `${scope}:account`,
      identifier,
      limit: accountLimit,
      windowSeconds: accountWindowSeconds,
    });
  }

  for (const check of checks) {
    const result = await consumeRateLimit(pool, check);

    if (!result.allowed) {
      send(
        res,
        429,
        { error: "Too many attempts. Please try again later." },
        { "Retry-After": String(result.retryAfterSeconds) },
      );
      return false;
    }
  }

  return true;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);

  const method = req.method;

  if (!url.pathname.startsWith("/api/")) {
    return bad(res, "API routes begin with /api.", 404);
  }

  if (method === "OPTIONS") {
    return bad(res, "Unsupported method.", 405);
  }

  try {
    // Database health check.
    if (method === "GET" && url.pathname === "/api/health") {
      try {
        await pool.query("SELECT 1");
        return send(res, 200, {
          ok: true,
          storage: "postgresql",
          registrationFlow: "verify-before-create",
          connectionDiagnostics: 1,
          consultationVersion: 53,
        });
      } catch {
        return bad(res, "Database not ready.", 503);
      }
    }

    // Require requests to pass through the trusted website proxy.
    if (
      isProduction &&
      !safeSecretEquals(req.headers["x-ct-proxy-secret"], proxySecret)
    ) {
      return bad(
        res,
        "Requests must come through the ConsultTime website.",
        403,
      );
    }

    // Local development origin protection.
    if (
      !isProduction &&
      ["POST", "PUT", "PATCH", "DELETE"].includes(method) &&
      req.headers.origin
    ) {
      if (new URL(req.headers.origin).host !== req.headers.host) {
        return bad(res, "Cross-origin request rejected.", 403);
      }
    }

    // Current authenticated user.
    if (method === "GET" && url.pathname === "/api/me") {
      return send(res, 200, {
        user: await currentUser(req),
      });
    }

    // WMSU email OTP verification.
    if (method === "POST" && url.pathname === "/api/verify-email") {
      const data = await bodyJSON(req);

      const email = textField(data.email, 160).toLowerCase();
      const code = String(data.code ?? "").trim();

      const allowed = await enforceRateLimits(req, res, {
        scope: "verify-email",
        identifier: isWmsuEmail(email)
          ? `${email}:${getClientIp(req) || "unknown"}`
          : null,
        accountLimit: 10,
        accountWindowSeconds: 900,
        ipLimit: 300,
        ipWindowSeconds: 900,
      });

      if (!allowed) return;

      if (!isWmsuEmail(email) || !/^\d{6}$/.test(code)) {
        return bad(res, "Invalid or expired verification code.", 400);
      }

      const userId = data.registrationToken
        ? await completeRegistration(pool, email, code, data.registrationToken)
        : await verifyEmailOtp(pool, email, code);

      if (!userId) {
        return bad(res, "Invalid or expired verification code.", 400);
      }

      const user = await userById(pool, userId);

      if (!user || user.accountStatus !== "active" || !user.emailVerifiedAt || !isWmsuEmail(user.email)) {
        return bad(res, "Account unavailable.", 403);
      }

      await clearRateLimit(pool, {
        scope: "verify-email:account",
        identifier: `${email}:${getClientIp(req) || "unknown"}`,
      });

      return send(res, 200, { ok: true, verified: true });
    }

    // One-time email ownership verification for any authorized WMSU account.
    if (method === "POST" && url.pathname === "/api/resend-verification") {
      const data = await bodyJSON(req);
      const email = textField(data.email, 160).toLowerCase();
      const password = String(data.password ?? "");

      // Persistent account-based and IP-based protection.
      const allowed = await enforceRateLimits(req, res, {
        scope: "resend-verification",
        identifier: isWmsuEmail(email) ? `${email}:${getClientIp(req)}` : null,
        accountLimit: 10,
        accountWindowSeconds: 900,
        ipLimit: 300,
        ipWindowSeconds: 900,
      });

      if (!allowed) return;

      if (!isWmsuEmail(email) || !password) {
        return bad(res, "Invalid request.", 400);
      }

      if (data.registrationToken) {
        return send(res, 200, await resendRegistration(pool, email, password, data.registrationToken, sendOtpEmail));
      }

      const { rows } = await pool.query(
        `SELECT id, role, password_hash, email_verified_at, account_status
         FROM ct_users
         WHERE email = $1`,
        [email],
      );

      const account = rows[0];

      const validPasswordForAccount =
        account && (await verifyPassword(password, account.password_hash));

      const message =
        "If the account is eligible, a verification email will be sent.";

      if (!validPasswordForAccount) {
        return send(res, 200, { ok: true, message });
      }

      if (account.role !== "student" || account.email_verified_at || account.account_status !== "active") {
        return send(res, 200, { ok: true, message });
      }

      try {
        const result = await issueEmailOtp(pool, account.id);
        if (!result.sent) {
          return bad(res, "A code may already be active. Wait 60 seconds before requesting another code.", 429);
        }
        return send(res, 200, { ok: true, message });
      } catch (error) {
        console.error("OTP resend failed:", error.message);
        return bad(res, "Unable to send verification email.", 503);
      }
    }

    if (method === "POST" && url.pathname === "/api/register") {
      const data = await bodyJSON(req);
      const firstName = textField(data.firstName, 80),
        lastName = textField(data.lastName, 80);
      const studentId = textField(data.studentId, 40),
        email = textField(data.email, 160).toLowerCase();
      const college = textField(data.college, 120),
        program = textField(data.program, 160);
      const yearLevel = textField(data.yearLevel, 20);

      // Persistent registration protection.
      // Bind the email limit to the client IP to prevent
      // another IP from exhausting someone's registration quota.
      const registrationIdentifier = isWmsuEmail(email)
        ? `${email}:${getClientIp(req) || "unknown"}`
        : null;

      const allowed = await enforceRateLimits(req, res, {
        scope: "register",
        identifier: registrationIdentifier,
        accountLimit: 3,
        accountWindowSeconds: 3600,
        ipLimit: 100,
        ipWindowSeconds: 3600,
      });

      if (!allowed) return;

      if (
        !firstName ||
        !lastName ||
        !studentId ||
        !validEmail(email) ||
        !college ||
        !program ||
        !yearLevel
      ) {
        return bad(res, "Please complete the required registration details.");
      }

      if (!isWmsuEmail(email)) {
        return bad(
          res,
          "Only @wmsu.edu.ph email addresses are allowed to register.",
          400,
        );
      }

      if (!validStudentId(studentId))
        return bad(
          res,
          "Student ID must contain exactly four digits, a hyphen, and five digits (0000-00000).",
        );
      if (!validWmsuProgram(college, program))
        return bad(res, "Choose a program under its WMSU college.");
      if (!validYear(yearLevel)) return bad(res, "Choose a valid year level.");
      if (!validPassword(data.password))
        return bad(
          res,
          "Password needs 8–128 characters, uppercase and lowercase letters, a number, a special character, and no spaces.",
        );
      const passwordHash = await hashPassword(data.password);
      const result = await startRegistration(pool, {
        firstName, lastName, middleName: textField(data.middleName, 80),
        studentId, email, college, program, yearLevel, passwordHash,
      }, sendOtpEmail);
      return send(res, 200, result);
    }

    if (method === "POST" && url.pathname === "/api/login") {
      const data=await bodyJSON(req), email=textField(data.email,160).toLowerCase();
      if(!validEmail(email))return bad(res,"Enter a valid account email.",400);
      if(!await enforceRateLimits(req,res,{scope:"login",identifier:email,accountLimit:10,accountWindowSeconds:900,ipLimit:100,ipWindowSeconds:900}))return;
      const identity=(await pool.query("SELECT id,email,role,password_hash,account_status,email_verified_at FROM ct_users WHERE lower(email)=$1",[email])).rows[0];
      if(!identity||typeof data.password!=="string"||data.password.length>128||!await verifyPassword(data.password,identity.password_hash))return bad(res,"Incorrect email or password.",401);
      if(identity.account_status!=="active")return bad(res,"Account unavailable.",403);
      // Legacy accounts with no verified inbox must still establish ownership once.
      if(identity.role==='student' && isWmsuEmail(identity.email) && !identity.email_verified_at)return send(res,200,await issueLoginOtp(pool,identity));
      if(!passwordLoginAllowed(identity))return bad(res,identity.role==='student'?"Verify your WMSU email before signing in.":"Account unavailable.",403);
      // Verified students and privately provisioned staff use password-only sign-in.
      const client=await pool.connect();
      let token, staffUser;
      try {
        await client.query("BEGIN");
        const current=(await client.query("SELECT id,email,role,password_hash,account_status,email_verified_at FROM ct_users WHERE id=$1 FOR UPDATE",[identity.id])).rows[0];
        if(!current || current.email!==identity.email || current.role!==identity.role || current.password_hash!==identity.password_hash || current.account_status!=="active" || !passwordLoginAllowed(current)){
          await client.query("ROLLBACK");
          return bad(res,"Account changed. Please sign in again.",403);
        }
        token=crypto.randomBytes(32).toString("hex");
        await client.query("INSERT INTO ct_sessions(token_hash,user_id,expires_at) VALUES($1,$2,NOW()+INTERVAL '24 hours')",[hashToken(token),current.id]);
        staffUser=await userById(client,current.id);
        await client.query("COMMIT");
      } catch(error){await client.query("ROLLBACK").catch(()=>{});throw error;} finally{client.release();}
      return send(res,200,{user:staffUser},{"Set-Cookie":`consulttime_session=${token}; ${cookieBase}`});
    }
    if(method==="POST" && ["/api/login/otp/verify","/api/login/otp/resend","/api/admin/otp/verify","/api/admin/otp/resend","/api/password/reset/verify"].includes(url.pathname)){
      const data=await bodyJSON(req), reset=url.pathname.startsWith("/api/password/"), resend=url.pathname.endsWith("/resend");
      if(!await enforceRateLimits(req,res,{scope:reset?"reset-verify":resend?"login-resend":"login-verify",identifier:textField(data.challengeId,80),accountLimit:12,accountWindowSeconds:900,ipLimit:100,ipWindowSeconds:900}))return;
      if(resend)return send(res,200,await resendLoginOtp(pool,data.challengeId));
      const r=await completeLoginOtp(pool,data.challengeId,String(data.code||""),reset?"reset":"login",data.newPassword);
      if(reset)return send(res,200,{ok:true});
      return send(res,200,{user:r.user},{"Set-Cookie":`consulttime_session=${r.token}; ${cookieBase}`});
    }
    if(method==="POST" && url.pathname==="/api/password/reset/request"){
      const data=await bodyJSON(req),email=textField(data.email,160).toLowerCase();
      if(!isWmsuEmail(email))return bad(res,"Enter your WMSU email.",400);
      if(!await enforceRateLimits(req,res,{scope:"reset-request",identifier:email,accountLimit:5,accountWindowSeconds:900,ipLimit:30,ipWindowSeconds:900}))return;
      const identity=(await pool.query("SELECT id,email,role,password_hash,account_status,staff_recovery_email FROM ct_users WHERE lower(email)=$1",[email])).rows[0];
      let challengeId=crypto.randomUUID();
      if(identity?.account_status==="active" && (identity.role==="student" || (["faculty","admin"].includes(identity.role) && identity.staff_recovery_email===identity.email))){
        try{challengeId=(await issueLoginOtp(pool,identity,"reset")).challengeId;}catch(e){if(e.status!==429)console.error("Password reset request failed:",e.message);}
      }
      return send(res,200,{challengeId,message:"If eligible, a password reset code has been sent to your WMSU inbox."});
    }

    if (method === "POST" && url.pathname === "/api/logout") {
      const token = getCookie(req, "consulttime_session");
      if (/^[0-9a-f]{64}$/.test(token))
        await pool.query("DELETE FROM ct_sessions WHERE token_hash = $1", [
          hashToken(token),
        ]);
      return send(
        res,
        200,
        { ok: true },
        {
          "Set-Cookie": `consulttime_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${cookieSecure}`,
        },
      );
    }

    const user = await currentUser(req);
    if (!user) return bad(res, "Please sign in first.", 401);

    if(method==='POST'&&['/api/profile/recovery/request','/api/profile/recovery/verify'].includes(url.pathname)){
      if(!['faculty','admin'].includes(user.role)||!isWmsuEmail(user.email))return bad(res,'Use an authorized WMSU staff account to enable email recovery.',403);
      const data=await bodyJSON(req),verify=url.pathname.endsWith('/verify');
      if(!await enforceRateLimits(req,res,{scope:verify?'staff-recovery-verify':'staff-recovery-request',identifier:user.id,accountLimit:verify?12:5,accountWindowSeconds:900,ipLimit:100,ipWindowSeconds:900}))return;
      if(verify){await completeLoginOtp(pool,data.challengeId,String(data.code||''),'staff-recovery',undefined,user.id);return send(res,200,{ok:true});}
      const identity=(await pool.query('SELECT id,email,role,password_hash,account_status FROM ct_users WHERE id=$1',[user.id])).rows[0];
      if(!identity||typeof data.currentPassword!=='string'||data.currentPassword.length>128||!await verifyPassword(data.currentPassword,identity.password_hash))return bad(res,'Current password is incorrect.',403);
      return send(res,200,await issueLoginOtp(pool,identity,'staff-recovery'));
    }
    if(url.pathname==='/api/waitlist'){
      if(user.role!=='student')return bad(res,'Student access required.',403);
      if(method==='GET'){const {rows}=await pool.query(`SELECT w.id,w.faculty_id AS "facultyId",w.slot_date::text AS date,w.slot_time AS time,w.notified_at AS "notifiedAt",concat(u.first_name,' ',u.last_name) AS "facultyName" FROM ct_waitlist w JOIN ct_users u ON u.id=w.faculty_id WHERE w.student_id=$1 AND w.slot_date>(NOW() AT TIME ZONE 'Asia/Manila')::date ORDER BY w.slot_date,w.slot_time`,[user.id]);return send(res,200,{entries:rows});}
      if(method==='POST'){const data=await bodyJSON(req),facultyId=textField(data.facultyId,80),date=textField(data.date,20),time=textField(data.time,10);
        if(!validSlot(date,time))return bad(res,'Choose a future slot.');
        await transaction(pool,async c=>{await bookingLocks(c,user.id,facultyId);
          if(!(await isBookableFaculty(c,facultyId))||!(await scheduleFor(facultyId,c)).slots.some(s=>s.date===date&&s.time===time))throw fail(400,'Slot is not offered.');
          const {rows:[held]}=await c.query("SELECT student_id FROM ct_appointments WHERE faculty_id=$1 AND slot_date=$2 AND slot_time=$3 AND status IN ('Pending','Approved')",[facultyId,date,time]);
          if(!held)throw fail(409,'This slot is open. Book it directly.');if(held.student_id===user.id)throw fail(400,'You already booked this slot.');
          const {rows:[count]}=await c.query(`SELECT count(*)::int AS n FROM ct_waitlist WHERE student_id=$1 AND slot_date>(NOW() AT TIME ZONE 'Asia/Manila')::date AND notified_at IS NULL`,[user.id]);if(count.n>=20)throw fail(409,'Maximum 20 active waitlist entries.');
          await c.query(`INSERT INTO ct_waitlist(id,student_id,faculty_id,slot_date,slot_time) VALUES($1,$2,$3,$4,$5) ON CONFLICT(student_id,faculty_id,slot_date,slot_time) DO UPDATE SET id=EXCLUDED.id,notified_at=NULL,created_at=NOW()`,[crypto.randomUUID(),user.id,facultyId,date,time]);});return send(res,201,{ok:true});}
      if(method==='DELETE'){const data=await bodyJSON(req);await pool.query('DELETE FROM ct_waitlist WHERE id=$1 AND student_id=$2',[textField(data.id,80),user.id]);return send(res,200,{ok:true});}
    }
    if(url.pathname==='/api/admin/departments'){
      if(user.role!=='admin')return bad(res,'Administrator access required.',403);
      if(method==='GET'){const {rows}=await pool.query(`SELECT d.name,count(u.id)::int AS faculty FROM (SELECT name FROM ct_departments UNION SELECT DISTINCT department FROM ct_users WHERE role='faculty' AND coalesce(department,'')<>'') d LEFT JOIN ct_users u ON u.role='faculty' AND u.department=d.name GROUP BY d.name ORDER BY d.name`);return send(res,200,{departments:rows});}
      if(method==='POST'){const d=await bodyJSON(req),name=textField(d.name,120);if(!name)return bad(res,'Enter a department name.');await pool.query('INSERT INTO ct_departments(name) VALUES($1) ON CONFLICT DO NOTHING',[name]);return send(res,201,{ok:true});}
      if(method==='PATCH'){const d=await bodyJSON(req),name=textField(d.name,120),id=textField(d.facultyId,80);await transaction(pool,async c=>{if(!(await c.query("SELECT 1 FROM ct_departments WHERE name=$1 UNION SELECT 1 FROM ct_users WHERE role='faculty' AND department=$1 LIMIT 1",[name])).rowCount)throw fail(400,'Choose a department.');if(!(await c.query("UPDATE ct_users SET department=$1 WHERE id=$2 AND role='faculty'",[name,id])).rowCount)throw fail(404,'Faculty not found.');await logAudit(c,user,'department.assigned','user',id,name);});return send(res,200,{ok:true});}
      if(method==='DELETE'){const d=await bodyJSON(req);await transaction(pool,async c=>{const name=textField(d.name,120);if((await c.query('SELECT 1 FROM ct_users WHERE department=$1 LIMIT 1',[name])).rowCount)throw fail(409,'Reassign faculty before removing the department.');await c.query('DELETE FROM ct_departments WHERE name=$1',[name]);});return send(res,200,{ok:true});}
    }
    if(method==='DELETE'&&/^\/api\/admin\/users\/[^/]+$/.test(url.pathname)&&user.role==='admin'){
      if(!await enforceRateLimits(req,res,{scope:'admin-delete',identifier:user.id,accountLimit:20,accountWindowSeconds:900,ipLimit:60,ipWindowSeconds:900}))return;
    }
    const adminResult=await handlePostgresAdmin({method,url,user,body:()=>bodyJSON(req),pool,releaseSlot:async(c,slot)=>{
      if(await isBookableFaculty(c,slot.facultyId))await releaseWaitlist(c,slot,scheduleFor,notify);
    }});
    if(adminResult){if(adminResult.error)return bad(res,adminResult.error,adminResult.status);return send(res,adminResult.status,adminResult.data);}
    // V34 account-scoped inbox; only recipient can change notification state.
    if (method === "GET" && url.pathname === "/api/notifications") {
      await reminders(pool,user.id).catch(e=>console.error("Reminder generation:",e.message));
      const { rows } = await pool.query(`SELECT id, event_type AS "eventType", title, message, entity_type AS "entityType", entity_id AS "entityId",
        created_at AS "createdAt", read_at AS "readAt", archived_at AS "archivedAt"
        FROM ct_notifications WHERE recipient_id=$1 AND deleted_at IS NULL ORDER BY created_at DESC LIMIT 300`, [user.id]);
      return send(res, 200, { notifications:rows });
    }
    if (method === "POST" && url.pathname === "/api/notifications/read-all") {
      await pool.query("UPDATE ct_notifications SET read_at=COALESCE(read_at,NOW()) WHERE recipient_id=$1 AND deleted_at IS NULL AND read_at IS NULL", [user.id]);
      return send(res,200,{ok:true});
    }
    const notificationMatch = url.pathname.match(/^\/api\/notifications\/([^/]+)$/);
    if (method === "PATCH" && notificationMatch) {
      const { action } = await bodyJSON(req);
      const column = {read:"read_at",unread:"read_at",archive:"archived_at",unarchive:"archived_at",delete:"deleted_at"}[action];
      if (!column) return bad(res,"Invalid notification action.");
      const value = ["unread","unarchive"].includes(action) ? "NULL" : "NOW()";
      const {rowCount} = await pool.query(`UPDATE ct_notifications SET ${column}=${value} WHERE id=$1 AND recipient_id=$2 AND deleted_at IS NULL`,[notificationMatch[1],user.id]);
      if (!rowCount) return bad(res,"Notification not found.",404);
      return send(res,200,{ok:true});
    }
    if (method === "GET" && url.pathname === "/api/message-contacts") {
      if (!["student","faculty"].includes(user.role)) return bad(res,"Messaging is for students and faculty.",403);
      const {rows}=await pool.query(user.role==="faculty"
        ? `SELECT DISTINCT u.id,u.email,u.first_name AS "firstName",u.last_name AS "lastName",u.role FROM ct_users u
             JOIN ct_appointments a ON a.student_id=u.id WHERE a.faculty_id=$1 AND u.role='student' AND u.account_status='active' AND u.email_verified_at IS NOT NULL AND lower(u.email) ~ '^[^@[:space:]]+@wmsu[.]edu[.]ph$' ORDER BY "firstName"`
        : `SELECT id,email,first_name AS "firstName",last_name AS "lastName",role FROM ct_users WHERE role='faculty' AND account_status='active' ORDER BY first_name`,
        user.role==="faculty" ? [user.id]:[]);
      return send(res,200,{contacts:rows});
    }
    if (method === "GET" && url.pathname === "/api/messages") {
      const {rows} = await pool.query(`${messageFields} WHERE (m.sender_id=$1 OR m.recipient_id=$1) ORDER BY m.created_at DESC LIMIT 400`,[user.id]);
      return send(res,200,{messages:rows});
    }
    const attachmentMatch = url.pathname.match(/^\/api\/messages\/([^/]+)\/attachment$/);
    if (method === "GET" && attachmentMatch) {
      const {rows} = await pool.query(`SELECT attachment_name AS name, attachment_type AS type, attachment_data AS data FROM ct_messages
        WHERE id=$1 AND (sender_id=$2 OR recipient_id=$2)`,[attachmentMatch[1],user.id]);
      if (!rows[0]?.data) return bad(res,"Attachment not found.",404);
      return send(res,200,rows[0]);
    }
    if (method === "POST" && url.pathname === "/api/messages") {
      if (!["student","faculty"].includes(user.role)) return bad(res,"Messaging is for students and faculty.",403);
      const limit = await consumeRateLimit(pool,{scope:"message:send",identifier:user.id,limit:30,windowSeconds:300});
      if (!limit.allowed) return send(res,429,{error:"Too many messages or recipient attempts. Please try again later."},{"Retry-After":String(limit.retryAfterSeconds)});
      const data = await bodyJSON(req);
      let recipientId=textField(data.recipientId,80);
      const recipientEmail=textField(data.recipientEmail,254).toLowerCase();
      const body=textField(data.body,3000), subject=textField(data.subject,160);
      if (!body || !subject) return bad(res,"Add a subject and message.");
      const {rows: recipients} = await pool.query("SELECT id, role FROM ct_users WHERE (($1 <> '' AND id=$1) OR ($1 = '' AND lower(email)=$2)) AND account_status='active' AND (role='faculty' OR (role='student' AND email_verified_at IS NOT NULL AND lower(email) ~ '^[^@[:space:]]+@wmsu[.]edu[.]ph$'))",[recipientId,recipientEmail]);
      const recipient=recipients[0];
      if (!recipient || recipient.role === user.role || !["student","faculty"].includes(recipient.role)) return bad(res,"No eligible recipient found. Check the exact registered email and account status.",403);
      recipientId=recipient.id;
      let threadId=String(data.threadId||"");
      if (threadId) {
        const {rows: original} = await pool.query("SELECT sender_id, recipient_id FROM ct_messages WHERE thread_id=$1 LIMIT 1",[threadId]);
        if (!original[0] || ![original[0].sender_id,original[0].recipient_id].includes(user.id) || ![original[0].sender_id,original[0].recipient_id].includes(recipientId)) return bad(res,"You cannot reply in this conversation.",403);
      } else threadId=crypto.randomUUID();
      const attachment=permittedAttachment(data.attachment);
      const id=crypto.randomUUID();
      const client=await pool.connect();
      try {
        await client.query("BEGIN");
        await client.query(`INSERT INTO ct_messages (id,thread_id,sender_id,recipient_id,subject,body,attachment_name,attachment_type,attachment_data)
          VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,[id,threadId,user.id,recipientId,subject,body,attachment.name,attachment.type,attachment.payload]);
        await notify(recipientId,"message.new","New message",`You received a message about ${subject}.`,"message",threadId,`message:${id}`,client);
        await client.query("COMMIT");
      } catch(error) { await client.query("ROLLBACK").catch(()=>{}); throw error; }
      finally { client.release(); }
      return send(res,201,{threadId,message:{id,threadId}});
    }

    if (method === "PATCH" && url.pathname === "/api/profile") {
      const data = await bodyJSON(req);
      let info;
      try { info = profileUpdate({ ...user, ...data }, user.email); }
      catch (err) { return bad(res, err.message, err.status || 400); }
      await pool.query(`UPDATE ct_users
        SET phone_number=$2, backup_email=$3, about_me=$4,
            profile_photo=$5, cover_photo=$6,
            subjects=CASE WHEN role='faculty' THEN COALESCE($7,subjects) ELSE subjects END, office=CASE WHEN role='faculty' THEN COALESCE($8,office) ELSE office END WHERE id=$1`,
        [user.id,info.phoneNumber,info.backupEmail,info.aboutMe,info.profilePhoto,info.coverPhoto,data.subjects===undefined?null:textField(data.subjects,500),data.office===undefined?null:textField(data.office,200)]);
      const edits=[];
      if(info.phoneNumber!==user.phoneNumber || info.backupEmail!==user.backupEmail || info.aboutMe!==user.aboutMe) edits.push("personal details");
      if(info.profilePhoto!==user.profilePhoto) edits.push("profile photo");
      if(info.coverPhoto!==user.coverPhoto) edits.push("cover photo");
      if(user.role==='faculty' && (data.subjects!==undefined || data.office!==undefined)) edits.push("teaching details");
      if(edits.length) await notify(user.id,"profile.updated","Profile updated",`Changed: ${edits.join(", ")}.`,"profile",user.id);

      return send(res,200,{user: await userById(pool,user.id)});
    }

    if (method === "POST" && url.pathname === "/api/profile/change-password") {
      const allowed = await enforceRateLimits(req,res,{
        scope:"profile-password", identifier:user.id,
        accountLimit:8,accountWindowSeconds:900,
        ipLimit:100,ipWindowSeconds:900,
      });
      if (!allowed) return;
      const data = await bodyJSON(req);
      const currentPassword = String(data.currentPassword || "");
      const newPassword = String(data.newPassword || "");
      if (!currentPassword || !validPassword(newPassword) || currentPassword === newPassword)
        return bad(res,"Your new password must meet the password rules and differ from the current one.");
      const { rows } = await pool.query("SELECT password_hash FROM ct_users WHERE id=$1",[user.id]);
      const valid = rows[0] && await verifyPassword(currentPassword, rows[0].password_hash);
      if (!valid) return bad(res,"Your current password is incorrect.",403);
      if(user.role==='student') {
        const challenge=await issueLoginOtp(pool,{id:user.id,email:user.email,password_hash:rows[0].password_hash},'reset');
        return send(res,200,{requiresPasswordOtp:true,challengeId:challenge.challengeId});
      }
      const hash = await hashPassword(newPassword);
      await pool.query("UPDATE ct_users SET password_hash=$2 WHERE id=$1",[user.id,hash]);
      const token = getCookie(req,"consulttime_session");
      if (/^[0-9a-f]{64}$/.test(token)) await pool.query("DELETE FROM ct_sessions WHERE user_id=$1 AND token_hash<>$2",[user.id,hashToken(token)]);
      await notify(user.id,"security.password","Password changed","Your account password was changed successfully.","profile",user.id);
      return send(res,200,{ok:true});
    }

    if (method === "GET" && url.pathname === "/api/faculty") {
      return send(res, 200, { faculty: await facultyList(pool) });
    }

    const studentProfileMatch=url.pathname.match(/^\/api\/students\/([^/]+)$/);
    if(method==="GET"&&studentProfileMatch){
      const id=decodeURIComponent(studentProfileMatch[1]);
      if(user.role!=="admin"){
        if(user.role!=="faculty")return bad(res,"Faculty access required.",403);
        const {rowCount}=await pool.query("SELECT 1 FROM ct_appointments WHERE faculty_id=$1 AND student_id=$2 LIMIT 1",[user.id,id]);
        if(!rowCount)return bad(res,"You may only view students assigned to your consultations.",403);
      }
      const {rows}=await pool.query(`SELECT id,first_name AS "firstName",middle_name AS "middleName",last_name AS "lastName",
        student_id AS "studentId",email,college,program,year_level AS "yearLevel",about_me AS "aboutMe",
        profile_photo AS "profilePhoto",cover_photo AS "coverPhoto",phone_number AS "phoneNumber"
        FROM ct_users WHERE id=$1 AND role='student'`,[id]);
      if(!rows.length)return bad(res,"Student not found.",404);
      return send(res,200,{student:rows[0]});
    }
    if(url.pathname==="/api/faculty/availability"){
      if(user.role!=="faculty")return bad(res,"Faculty authorization required.",403);
      if(method==="GET"){
        const s=await scheduleFor(user.id);
        const {rows}=await pool.query("SELECT slot_date::text AS date, slot_time AS time FROM ct_appointments WHERE faculty_id=$1 AND status IN ('Pending','Approved')",[user.id]);
        return send(res,200,{slots:s.slots.filter(x=>x.date>=campusDate()),customized:s.customized,booked:rows});
      }
      if(method==="PUT"||method==="DELETE"){
        let slots;
        try{slots=method==="PUT"?validateFacultySlots((await bodyJSON(req)).slots):buildSlots();}
        catch(e){return bad(res,e.message,e.status||400);}
        const client=await pool.connect();
        try{
          await client.query('BEGIN');
          await client.query('SELECT pg_advisory_xact_lock(hashtext($1))',[`faculty-schedule:${user.id}`]);
          const {rows}=await client.query("SELECT slot_date::text AS date, slot_time AS time FROM ct_appointments WHERE faculty_id=$1 AND status IN ('Pending','Approved')",[user.id]);
          const slotKeys=new Set(slots.map(x=>`${x.date} ${x.time}`));
          if(rows.some(x=>x.date>=campusDate()&&!slotKeys.has(`${x.date} ${x.time}`))){
            await client.query('ROLLBACK');return bad(res,'Booked or pending consultation slots cannot be removed.',409);
          }
          if(method==="PUT")await client.query(`INSERT INTO ct_faculty_schedule(faculty_id,slots) VALUES($1,$2::jsonb)
            ON CONFLICT(faculty_id) DO UPDATE SET slots=EXCLUDED.slots,updated_at=NOW()`,[user.id,JSON.stringify(slots)]);
          else await client.query('DELETE FROM ct_faculty_schedule WHERE faculty_id=$1',[user.id]);
          await client.query('COMMIT');
        }catch(e){await client.query('ROLLBACK').catch(()=>{});throw e;}finally{client.release();}
        await logAudit(pool,user,'schedule.updated','faculty',user.id,method==='PUT'?'Availability updated':'Availability reset');
        await notify(user.id,'schedule.updated','Availability updated',method==='PUT'?`Your calendar now offers ${slots.length} time slots.`:'Your default schedule was restored.','schedule',user.id);
        return send(res,200,{slots,customized:method==='PUT'});
      }
    }
    if (method === "GET" && url.pathname === "/api/slots") {
      const facultyId = url.searchParams.get("facultyId");
      if (!(await isBookableFaculty(pool, facultyId))) return bad(res, "Choose a faculty member.");
      const { rows } = await pool.query(
        `
        SELECT slot_date::text AS date, slot_time AS time
        FROM ct_appointments
        WHERE faculty_id = $1 AND status IN ('Pending', 'Approved')
      `,
        [facultyId],
      );
      const booked = new Set(rows.map((a) => `${a.date} ${a.time}`));
      const offered=(await scheduleFor(facultyId)).slots.filter(s=>validSlot(s.date,s.time));
      return send(res, 200, {
        slots: offered.filter(s=>!booked.has(`${s.date} ${s.time}`)),
        occupied: offered.filter(s=>booked.has(`${s.date} ${s.time}`)),
      });
    }

    if (method === "GET" && url.pathname === "/api/appointments") {
      const clause =
        user.role === "admin"
          ? ""
          : user.role === "faculty"
            ? "WHERE a.faculty_id = $1"
            : "WHERE a.student_id = $1";
      const params = user.role === "admin" ? [] : [user.id];
      const { rows } = await pool.query(
        `${APPOINTMENT_SELECT} ${clause} ORDER BY a.created_at DESC`,
        params,
      );
      return send(res, 200, { appointments: rows });
    }

    if (method === "POST" && url.pathname === "/api/appointments") {
      if (user.role !== "student")
        return bad(res, "Only students may request a consultation.", 403);
      const data = await bodyJSON(req);
      const facultyId = textField(data.facultyId, 80),
        date = textField(data.date, 20);
      const time = textField(data.time, 10),
        topic = textField(data.topic, 120),
        notes = textField(data.notes, 800);
      if (!validSlot(date,time)) return bad(res,"Book at least one calendar day in advance (Philippine time).",400);
      if (!topic) return bad(res, "Please enter a consultation topic.");
      const attendees=attendeeNames(data.attendees,user);
      const id=crypto.randomUUID();
      try { await transaction(pool,async c=>{
        await bookingLocks(c,user.id,facultyId);
        await enforceActiveLimit(c,user.id);
        if (!(await isBookableFaculty(c,facultyId))) throw fail(400,"Choose a valid faculty member.");
        if (!(await scheduleFor(facultyId,c)).slots.some(s=>s.date===date&&s.time===time)) throw fail(400,"That time is not offered by this faculty member.");
        await c.query(`INSERT INTO ct_appointments(id,student_id,faculty_id,slot_date,slot_time,topic,notes,attendees,school_year,semester) VALUES($1,$2,$3,$4,$5,$6,$7,$8::jsonb,(SELECT school_year FROM ct_academic_settings WHERE id='active'),(SELECT semester FROM ct_academic_settings WHERE id='active'))`,[id,user.id,facultyId,date,time,topic,notes,JSON.stringify(attendees)]);
        await c.query('DELETE FROM ct_waitlist WHERE student_id=$1 AND faculty_id=$2 AND slot_date=$3 AND slot_time=$4',[user.id,facultyId,date,time]);
        await logAudit(c,user,"consultation.created","consultation",id,"New consultation submitted");
        await notify(user.id,"consultation.submitted","Consultation requested",`Your request for ${topic} was submitted.`,"consultation",id,`appointment:${id}:student`,c);
        await notify(facultyId,"consultation.received","New consultation request",`A student requested a consultation about ${topic}.`,"consultation",id,`appointment:${id}:faculty`,c);
      }); }catch(e){if(e.code==='23505')return bad(res,"That time has already been booked.",409);throw e;}
      return send(res, 201, { appointment: await appointmentById(id) });
    }

    const match = url.pathname.match(/^\/api\/appointments\/([^/]+)$/);
    if (method === "PATCH" && match) {
      const data = await bodyJSON(req);
      const appt=await appointmentById(match[1]);
      if(!appt)return bad(res,"Consultation not found.",404);
      if(!((user.role==='student'&&appt.studentId===user.id)||(user.role==='faculty'&&appt.facultyId===user.id)))return bad(res,"You cannot change this consultation.",403);
      try{await transaction(pool,async c=>{
        await bookingLocks(c,appt.studentId,appt.facultyId);
        const {rows:[r]}=await c.query('SELECT status,slot_date::text AS date,slot_time AS time FROM ct_appointments WHERE id=$1 FOR UPDATE',[appt.id]);
        if(!r||r.status!==appt.status||r.date!==appt.date||r.time!==appt.time)throw fail(409,"Consultation changed. Refresh and try again.");
        const target=user.role==='student'?appt.facultyId:appt.studentId;
        if(data.action==='reschedule'){
          if(!['Pending','Approved'].includes(r.status))throw fail(400,'Only active consultations can be rescheduled.');
          const date=textField(data.date,20),time=textField(data.time,10);
          if(!validSlot(date,time)||!(await scheduleFor(appt.facultyId,c)).slots.some(s=>s.date===date&&s.time===time))throw fail(400,'Choose an offered date at least one day ahead.');
          if(date===r.date&&time===r.time)throw fail(400,'Choose a different slot.');
          if(!(await isBookableFaculty(c,appt.facultyId)))throw fail(400,'Faculty account unavailable.');
          const reason=textField(data.reason,500);if(!reason)throw fail(400,'Explain why the consultation is being moved.');
          await c.query("UPDATE ct_appointments SET slot_date=$2,slot_time=$3,status='Pending',decision_reason=$4,meeting_link='',reschedule_count=reschedule_count+1,updated_at=NOW() WHERE id=$1",[appt.id,date,time,reason]);
          await notify(target,'consultation.rescheduled','Consultation rescheduled',`${appt.topic}: ${date} ${time}. Awaiting faculty approval. ${reason}`,'consultation',appt.id,null,c);
          await releaseWaitlist(c,appt,scheduleFor,notify);
        }else if(data.action==='details'){
          if(user.role!=='faculty'||!['Approved','Completed'].includes(r.status))throw fail(403,'Only assigned faculty may update approved or completed consultation details.');
          const link=meetingLink(textField(data.meetingLink,500));
          await c.query('UPDATE ct_appointments SET meeting_link=$2,session_notes=$3,follow_up=$4,updated_at=NOW() WHERE id=$1',[appt.id,link,textField(data.sessionNotes,2000),textField(data.followUp,1000)]);
          await notify(target,'consultation.details','Consultation details updated',`Check the meeting link, notes or follow-up for ${appt.topic}.`,'consultation',appt.id,null,c);
        }else if(data.action==='feedback'){
          if(user.role!=='student'||r.status!=='Completed')throw fail(403,'Feedback is available after a completed consultation.');
          const rating=Number(data.rating);if(!Number.isInteger(rating)||rating<1||rating>5)throw fail(400,'Choose a rating from 1 to 5.');
          await c.query('UPDATE ct_appointments SET rating=$2,feedback=$3,updated_at=NOW() WHERE id=$1',[appt.id,rating,textField(data.feedback,1000)]);
          await notify(target,'consultation.feedback','Student feedback received',`Feedback is available for ${appt.topic}.`,'consultation',appt.id,null,c);
        }else{
          const status=textField(data.status,20),reason=textField(data.reason,500);
          if(!canTransition(user.role,r.status,status))throw fail(400,'This status change is not allowed.');
          if(['Approved','Declined'].includes(status)&&!reason)throw fail(400,'Enter a reason for the decision.');
          if(['Completed','No-show'].includes(status)&&Date.parse(`${r.date}T${r.time}:00+08:00`)>Date.now())throw fail(400,'The scheduled consultation has not started yet.');
          if(status==='Approved'&&Date.parse(`${r.date}T${r.time}:00+08:00`)<=Date.now())throw fail(400,'This time has passed. Reschedule or decline the request.');
          await c.query('UPDATE ct_appointments SET status=$2,decision_reason=$3,updated_at=NOW() WHERE id=$1',[appt.id,status,reason]);
          await notify(target,`consultation.${status.toLowerCase()}`,`Consultation ${status.toLowerCase()}`,`${appt.topic}: ${status}. ${reason}`,'consultation',appt.id,null,c);
          await notify(user.id,`consultation.${status.toLowerCase()}`,`Consultation ${status.toLowerCase()}`,`${appt.topic}: ${status}.`,'consultation',appt.id,null,c);
          if(['Declined','Cancelled'].includes(status)&&await isBookableFaculty(c,appt.facultyId))await releaseWaitlist(c,appt,scheduleFor,notify);
        }
        await logAudit(c,user,'consultation.updated','consultation',appt.id,textField(data.action==='reschedule'?`Rescheduled ${appt.date} ${appt.time} → ${data.date} ${data.time}: ${data.reason||''}`:data.status?`${data.status}: ${data.reason||''}`:data.action,600));
      });}catch(e){if(e.code==='23505')return bad(res,'That slot is already booked.',409);throw e;}
      return send(res,200,{appointment:await appointmentById(appt.id)});
    }

    if (method === "GET" && url.pathname === "/api/admin/summary") {
      if (user.role !== "admin")
        return bad(res, "Administrator access required.", 403);
      const { rows } = await pool.query(`
        SELECT
          (SELECT COUNT(*) FROM ct_users WHERE role = 'student') AS students,
          (SELECT COUNT(*) FROM ct_users WHERE role = 'faculty') AS faculty,
          (SELECT COUNT(*) FROM ct_appointments) AS consultations,
          (SELECT COUNT(*) FROM ct_appointments WHERE status = 'Pending') AS pending
      `);
      const summary = Object.fromEntries(
        Object.entries(rows[0]).map(([key, value]) => [key, Number(value)]),
      );
      return send(res, 200, summary);
    }

    return bad(res, "Endpoint not found.", 404);
  } catch (error) {
    if (error.status) return bad(res, error.message, error.status);
    console.error("Request error:", error);
    return bad(res, "The server could not complete your request.", 500);
  }
});

console.log("[STARTUP] Email transport:", process.env.EMAIL_TRANSPORT || "smtp");
await ensureSchema();
// Keep stale session storage tidy when restarting. A future migration can add scheduled cleanup.
await pool.query("DELETE FROM ct_sessions WHERE expires_at < NOW()");
await pool.query("DELETE FROM ct_registration_otps WHERE expires_at <= NOW()");
const reminderTimer=setInterval(()=>reminders(pool).catch(e=>console.error("Reminder generation:",e.message)),60000);reminderTimer.unref();
server.listen(port, "0.0.0.0", () =>
  console.log(`ConsultTime PostgreSQL API listening on port ${port}`),
);

const shutdown = () => {clearInterval(reminderTimer);server.close(() => closePool().catch(console.error));};
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
