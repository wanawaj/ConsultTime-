import crypto from "node:crypto";
import { generateOtp, hashOtp, verifyOtp } from "./otp.mjs";
import { verifyPassword } from "./auth.mjs";
import { isWmsuEmail } from "./email-policy.mjs";

const TOKEN_TTL = 30 * 60 * 1000;
const AAD = Buffer.from("consulttime.pending-registration.v1");
const conflictMessage =
  "This email or student ID is already registered. Sign in or use Verify Email for an unfinished account.";
function fail(status, message) {
  return Object.assign(new Error(message), { status });
}
function secret() {
  const s = process.env.OTP_HMAC_SECRET || "";
  if (Buffer.byteLength(s) < 32)
    throw new Error("A strong OTP_HMAC_SECRET is required.");
  return s;
}
function key(label) {
  return crypto.createHmac("sha256", secret()).update(label).digest();
}
function emailKey(email) {
  return crypto
    .createHmac("sha256", key("registration-email-key-v1"))
    .update(email)
    .digest("hex");
}
export async function removeRegistrationChallenge(db, email) {
  await db.query("DELETE FROM ct_registration_otps WHERE email_key=$1", [emailKey(email.trim().toLowerCase())]);
}
function seal(data) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(
    "aes-256-gcm",
    key("registration-encryption-v1"),
    iv,
  );
  cipher.setAAD(AAD);
  const ciphertext = Buffer.concat([
    cipher.update(JSON.stringify(data), "utf8"),
    cipher.final(),
  ]);
  return Buffer.concat([iv, cipher.getAuthTag(), ciphertext]).toString(
    "base64url",
  );
}
function open(token, email) {
  try {
    if (
      typeof token !== "string" ||
      token.length > 10000 ||
      !/^[A-Za-z0-9_-]+$/.test(token)
    )
      throw Error();
    const raw = Buffer.from(token, "base64url");
    if (raw.length < 29) throw Error();
    const decipher = crypto.createDecipheriv(
      "aes-256-gcm",
      key("registration-encryption-v1"),
      raw.subarray(0, 12),
    );
    decipher.setAAD(AAD);
    decipher.setAuthTag(raw.subarray(12, 28));
    const data = JSON.parse(
      Buffer.concat([
        decipher.update(raw.subarray(28)),
        decipher.final(),
      ]).toString("utf8"),
    );
    if (
      data.email !== email ||
      !isWmsuEmail(email) ||
      !Number.isFinite(data.until) ||
      data.until <= Date.now()
    )
      throw Error();
    return data;
  } catch {
    throw fail(
      400,
      "Registration expired or invalid. Return to Signup and start again.",
    );
  }
}

// The browser holds the encrypted form; Neon holds only keyed identifiers and OTP metadata.
// Never store the profile or even a password hash in this temporary table.
export async function startRegistration(pool, profile, sendEmail) {
  const exists = await pool.query(
    "SELECT 1 FROM ct_users WHERE lower(email)=$1 OR student_id=$2 LIMIT 1",
    [profile.email, profile.studentId],
  );
  if (exists.rowCount) throw fail(409, conflictMessage);
  await pool.query(
    "DELETE FROM ct_registration_otps WHERE expires_at <= NOW()",
  );
  const challengeId = crypto.randomUUID();
  const code = generateOtp();
  const data = { ...profile, challengeId, until: Date.now() + TOKEN_TTL };
  const token = seal(data);
  const lookup = emailKey(profile.email);
  const hash = hashOtp(profile.email, code, challengeId, secret());
  const reserved = await pool.query(
    `INSERT INTO ct_registration_otps(email_key,id,code_hash,expires_at,last_sent_at,delivered,attempts)
    VALUES($1,$2,$3,NOW()+INTERVAL '5 minutes',NOW(),false,0)
    ON CONFLICT(email_key) DO UPDATE SET id=EXCLUDED.id,code_hash=EXCLUDED.code_hash,
      expires_at=EXCLUDED.expires_at,last_sent_at=EXCLUDED.last_sent_at,delivered=false,attempts=0
    WHERE ct_registration_otps.last_sent_at <= NOW()-INTERVAL '60 seconds'
    RETURNING id`,
    [lookup, challengeId, hash],
  );
  if (!reserved.rowCount)
    throw fail(
      429,
      "A code was recently requested. Wait 60 seconds before trying again.",
    );
  // Remove only this registration challenge if an operation fails.
  const cleanupChallenge = async () => {
    try {
      await pool.query(
        `DELETE FROM ct_registration_otps
             WHERE email_key=$1 AND id=$2`,
        [lookup, challengeId],
      );
    } catch (error) {
      console.error(
        "[REGISTRATION] Challenge cleanup failed:",
        error.code,
        error.message,
      );
    }
  };

  // STEP 1: Send verification email.
  try {
    await sendEmail(profile.email, code);

    console.log("[REGISTRATION] Email submission successful.");
  } catch (error) {
    console.error(
      "[REGISTRATION] Email delivery failed:",
      error.code,
      error.message,
    );

    await cleanupChallenge();

    throw fail(
      503,
      "Unable to send verification email. No account was created. Please try again later.",
    );
  }

  // STEP 2: Activate the OTP challenge.
  try {
    const marked = await pool.query(
      `UPDATE ct_registration_otps
         SET delivered=true,
             expires_at=NOW()+INTERVAL '5 minutes'
         WHERE email_key=$1 AND id=$2
         RETURNING id`,
      [lookup, challengeId],
    );

    if (!marked.rowCount) {
      throw new Error("Registration challenge missing or superseded.");
    }

    console.log("[REGISTRATION] OTP challenge activated.");
  } catch (error) {
    console.error(
      "[REGISTRATION] Database challenge update failed:",
      error.code,
      error.message,
    );

    await cleanupChallenge();

    throw fail(
      503,
      "Unable to activate verification. No account was created. Please request a new code.",
    );
  }

  return {
    ok: true,
    requiresVerification: true,
    verificationEmailSent: true,
    registrationToken: token,
    message:
      "A verification code has been sent to your WMSU email. Your account will be created after verification.",
  };
}

export async function resendRegistration(
  pool,
  email,
  password,
  token,
  sendEmail,
) {
  const { challengeId, until, ...profile } = open(token, email);
  if (
    typeof password !== "string" ||
    password.length > 128 ||
    !(await verifyPassword(password, profile.passwordHash))
  )
    throw fail(
      400,
      "Unable to request a code. Check your password or start again.",
    );
  return startRegistration(pool, profile, sendEmail);
}

export async function completeRegistration(pool, email, code, token) {
  const p = open(token, email);
  const lookup = emailKey(email);
  const client = await pool.connect();
  let result;
  try {
    await client.query("BEGIN");
    const {
      rows: [r],
    } = await client.query(
      "SELECT * FROM ct_registration_otps WHERE email_key=$1 AND id=$2 FOR UPDATE",
      [lookup, p.challengeId],
    );
    if (
      !r ||
      !r.delivered ||
      !verifyOtp({
        email,
        code,
        challengeId: r.id,
        codeHash: r.code_hash,
        expiresAt: r.expires_at,
        attempts: r.attempts,
        consumedAt: null,
        secret: secret(),
      })
    ) {
      if (
        r?.delivered &&
        r.attempts < 5 &&
        new Date(r.expires_at).getTime() > Date.now()
      ) {
        await client.query(
          "UPDATE ct_registration_otps SET attempts=attempts+1 WHERE email_key=$1 AND id=$2",
          [lookup, p.challengeId],
        );
      }
      await client.query("COMMIT");
      return null;
    }
    const id = crypto.randomUUID();
    const inserted = await client.query(
      `INSERT INTO ct_users(id,role,first_name,last_name,middle_name,student_id,email,college,program,year_level,password_hash,email_verified_at,account_status)
      VALUES($1,'student',$2,$3,$4,$5,$6,$7,$8,$9,$10,NOW(),'active')
      ON CONFLICT DO NOTHING RETURNING id`,
      [
        id,
        p.firstName,
        p.lastName,
        p.middleName,
        p.studentId,
        email,
        p.college,
        p.program,
        p.yearLevel,
        p.passwordHash,
      ],
    );
    await client.query(
      "DELETE FROM ct_registration_otps WHERE email_key=$1 AND id=$2",
      [lookup, p.challengeId],
    );
    await client.query("COMMIT");
    result = inserted.rowCount ? id : null;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
  if (!result) throw fail(409, conflictMessage);
  return result;
}
