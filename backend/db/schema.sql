-- ConsultTime's initial PostgreSQL schema. Safe to rerun on an existing deployment.
CREATE TABLE IF NOT EXISTS ct_users (
  id TEXT PRIMARY KEY,
  role TEXT NOT NULL CHECK (role IN ('student', 'faculty', 'admin')),
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  middle_name TEXT NOT NULL DEFAULT '',
  student_id TEXT UNIQUE,
  email TEXT NOT NULL UNIQUE,
  college TEXT,
  program TEXT,
  year_level TEXT,
  department TEXT,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- V33 student personalization: safe for existing PostgreSQL databases.
ALTER TABLE ct_users ADD COLUMN IF NOT EXISTS phone_number TEXT NOT NULL DEFAULT '';
ALTER TABLE ct_users ADD COLUMN IF NOT EXISTS backup_email TEXT NOT NULL DEFAULT '';
ALTER TABLE ct_users ADD COLUMN IF NOT EXISTS about_me TEXT NOT NULL DEFAULT '';
ALTER TABLE ct_users ADD COLUMN IF NOT EXISTS profile_photo TEXT NOT NULL DEFAULT '';
ALTER TABLE ct_users ADD COLUMN IF NOT EXISTS cover_photo TEXT NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS ct_sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES ct_users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ct_sessions_user_idx ON ct_sessions(user_id);
CREATE INDEX IF NOT EXISTS ct_sessions_expires_idx ON ct_sessions(expires_at);

CREATE TABLE IF NOT EXISTS ct_appointments (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES ct_users(id) ON DELETE CASCADE,
  faculty_id TEXT NOT NULL REFERENCES ct_users(id) ON DELETE CASCADE,
  slot_date DATE NOT NULL,
  slot_time TEXT NOT NULL,
  topic TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Approved', 'Declined', 'Cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ
);

-- Prevent two concurrent requests from claiming the same active faculty slot.
CREATE UNIQUE INDEX IF NOT EXISTS ct_unique_active_slot
  ON ct_appointments (faculty_id, slot_date, slot_time)
  WHERE status IN ('Pending', 'Approved');

CREATE INDEX IF NOT EXISTS ct_appointments_student_idx ON ct_appointments(student_id, created_at DESC);
CREATE INDEX IF NOT EXISTS ct_appointments_faculty_idx ON ct_appointments(faculty_id, created_at DESC);


-- V34: persistent notifications and private in-app messages.
CREATE TABLE IF NOT EXISTS ct_notifications (
  id TEXT PRIMARY KEY,
  recipient_id TEXT NOT NULL REFERENCES ct_users(id) ON DELETE CASCADE,
  event_key TEXT UNIQUE,
  event_type TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL DEFAULT '',
  entity_type TEXT NOT NULL DEFAULT '',
  entity_id TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  read_at TIMESTAMPTZ,
  archived_at TIMESTAMPTZ,
  deleted_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS ct_notifications_recipient_idx ON ct_notifications (recipient_id, created_at DESC);
CREATE TABLE IF NOT EXISTS ct_messages (
  id TEXT PRIMARY KEY,
  thread_id TEXT NOT NULL,
  sender_id TEXT NOT NULL REFERENCES ct_users(id) ON DELETE CASCADE,
  recipient_id TEXT NOT NULL REFERENCES ct_users(id) ON DELETE CASCADE,
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  attachment_name TEXT NOT NULL DEFAULT '',
  attachment_type TEXT NOT NULL DEFAULT '',
  attachment_data TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS ct_messages_sender_idx ON ct_messages (sender_id, created_at DESC);
CREATE INDEX IF NOT EXISTS ct_messages_recipient_idx ON ct_messages (recipient_id, created_at DESC);
CREATE INDEX IF NOT EXISTS ct_messages_thread_idx ON ct_messages (thread_id, created_at ASC);

-- V34: allow faculty to mark approved consultations as completed.
ALTER TABLE ct_appointments DROP CONSTRAINT IF EXISTS ct_appointments_status_check;
ALTER TABLE ct_appointments ADD CONSTRAINT ct_appointments_status_check
  CHECK (status IN ('Pending', 'Approved', 'Declined', 'Cancelled', 'Completed', 'No-show'));

-- Backfill the user's existing consultation history exactly once, without changing appointments.
INSERT INTO ct_notifications (id,recipient_id,event_key,event_type,title,message,entity_type,entity_id,created_at)
SELECT md5('legacy-consultation:' || a.id),a.student_id,'legacy-consultation:' || a.id,
  'consultation.' || lower(a.status),'Consultation ' || lower(a.status),
  'Consultation "' || a.topic || '" is ' || lower(a.status) || '.',
  'consultation',a.id,a.created_at
FROM ct_appointments a ON CONFLICT (event_key) DO NOTHING;

-- V37 faculty-controlled availability and faculty position.
ALTER TABLE ct_users ADD COLUMN IF NOT EXISTS position TEXT NOT NULL DEFAULT '';
CREATE TABLE IF NOT EXISTS ct_faculty_schedule (
  faculty_id TEXT PRIMARY KEY REFERENCES ct_users(id) ON DELETE CASCADE,
  slots JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- V37: display existing consultation actions in the assigned faculty inbox.
-- Idempotent, and never reveal another faculty member's private activity.
INSERT INTO ct_notifications(id,recipient_id,event_key,event_type,title,message,entity_type,entity_id,created_at)
SELECT md5('faculty-v37:' || a.id || ':' || a.status),a.faculty_id,
  'faculty-v37:' || a.id || ':' || a.status,
  'consultation.' || lower(a.status),
  CASE a.status WHEN 'Approved' THEN 'You accepted a consultation' WHEN 'Declined' THEN 'You declined a consultation'
    WHEN 'Completed' THEN 'You completed a consultation' ELSE 'New consultation request' END,
  CASE a.status WHEN 'Approved' THEN 'You accepted' WHEN 'Declined' THEN 'You declined'
    WHEN 'Completed' THEN 'You completed' ELSE 'You received' END || ' the consultation "' || a.topic || '".',
  'consultation',a.id,COALESCE(a.updated_at,a.created_at)
FROM ct_appointments a
WHERE NOT EXISTS (SELECT 1 FROM ct_notifications n WHERE n.recipient_id=a.faculty_id AND n.entity_id=a.id
  AND n.event_type='consultation.' || lower(a.status) AND n.deleted_at IS NULL)
ON CONFLICT(event_key) DO NOTHING;

-- V38: account governance, academic terms, immutable audit trail and admin login OTP.
ALTER TABLE ct_sessions ADD COLUMN IF NOT EXISTS admin_otp_verified_at TIMESTAMPTZ;
ALTER TABLE ct_users ADD COLUMN IF NOT EXISTS email_verified_at TIMESTAMPTZ;
ALTER TABLE ct_users ADD COLUMN IF NOT EXISTS account_status TEXT NOT NULL DEFAULT 'active';
CREATE TABLE IF NOT EXISTS ct_academic_settings (
 id TEXT PRIMARY KEY DEFAULT 'active',
 school_year TEXT NOT NULL, semester TEXT NOT NULL,
 updated_by TEXT REFERENCES ct_users(id) ON DELETE SET NULL,
 updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 CONSTRAINT ct_academic_settings_singleton CHECK (id='active')
);
CREATE TABLE IF NOT EXISTS ct_academic_history (
 id TEXT PRIMARY KEY, school_year TEXT NOT NULL, semester TEXT NOT NULL,
 changed_by TEXT REFERENCES ct_users(id) ON DELETE SET NULL,
 changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS ct_activity_audit (
 id TEXT PRIMARY KEY, actor_id TEXT REFERENCES ct_users(id) ON DELETE SET NULL,
 actor_name TEXT NOT NULL, action TEXT NOT NULL,
 target_type TEXT NOT NULL DEFAULT '', target_id TEXT NOT NULL DEFAULT '',
 details TEXT NOT NULL DEFAULT '', created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS ct_activity_audit_created_idx ON ct_activity_audit(created_at DESC);
CREATE TABLE IF NOT EXISTS ct_admin_login_otps (
 id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES ct_users(id) ON DELETE CASCADE,
 code_hash TEXT NOT NULL, attempts INTEGER NOT NULL DEFAULT 0,
 resends INTEGER NOT NULL DEFAULT 0, expires_at TIMESTAMPTZ NOT NULL,
 last_sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), consumed_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS ct_admin_login_otps_user_idx ON ct_admin_login_otps(user_id);
CREATE UNIQUE INDEX IF NOT EXISTS ct_unique_email_nocase_v38 ON ct_users(lower(email));

-- V40: student sign-in OTP; verified faculty and admin use password sessions.
ALTER TABLE ct_sessions ADD COLUMN IF NOT EXISTS login_otp_verified_at TIMESTAMPTZ;
CREATE TABLE IF NOT EXISTS ct_login_otps (
 id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES ct_users(id) ON DELETE CASCADE,
 purpose TEXT NOT NULL CHECK (purpose IN ('login','reset','staff-recovery')),
 email TEXT NOT NULL, credential_fingerprint TEXT NOT NULL,
 code_hash TEXT NOT NULL, expires_at TIMESTAMPTZ NOT NULL,
 attempts INTEGER NOT NULL DEFAULT 0, consumed_at TIMESTAMPTZ,
 last_sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), resends INTEGER NOT NULL DEFAULT 0,
 UNIQUE(user_id,purpose)
);

-- V43: short-lived registration challenges, no student profile or account stored before verification.
CREATE TABLE IF NOT EXISTS ct_registration_otps (
  email_key TEXT PRIMARY KEY,
  id TEXT NOT NULL UNIQUE,
  code_hash TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  last_sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  delivered BOOLEAN NOT NULL DEFAULT false,
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0)
);
CREATE INDEX IF NOT EXISTS ct_registration_otps_expiry_idx ON ct_registration_otps(expires_at);

-- V45: reject new unverified student rows, including obsolete registration handlers.
-- Existing legacy rows are preserved; this is a safety net, not an OTP validator.
CREATE OR REPLACE FUNCTION public.ct_require_verified_student_insert()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.role = 'student' AND NEW.email_verified_at IS NULL THEN
    RAISE EXCEPTION 'New student accounts require completed email OTP verification'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS ct_require_verified_student_insert ON public.ct_users;
CREATE TRIGGER ct_require_verified_student_insert
BEFORE INSERT ON public.ct_users
FOR EACH ROW EXECUTE FUNCTION public.ct_require_verified_student_insert();
