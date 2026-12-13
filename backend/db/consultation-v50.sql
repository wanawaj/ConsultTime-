-- Additive defense functionality. Existing appointments and accounts are retained.
ALTER TABLE ct_appointments DROP CONSTRAINT IF EXISTS ct_appointments_status_check;
ALTER TABLE ct_appointments ADD CONSTRAINT ct_appointments_status_check CHECK (status IN ('Pending','Approved','Declined','Cancelled','Completed','No-show'));
ALTER TABLE ct_appointments ADD COLUMN IF NOT EXISTS decision_reason TEXT NOT NULL DEFAULT '';
ALTER TABLE ct_appointments ADD COLUMN IF NOT EXISTS meeting_link TEXT NOT NULL DEFAULT '';
ALTER TABLE ct_appointments ADD COLUMN IF NOT EXISTS session_notes TEXT NOT NULL DEFAULT '';
ALTER TABLE ct_appointments ADD COLUMN IF NOT EXISTS follow_up TEXT NOT NULL DEFAULT '';
ALTER TABLE ct_appointments ADD COLUMN IF NOT EXISTS rating SMALLINT CHECK (rating BETWEEN 1 AND 5);
ALTER TABLE ct_appointments ADD COLUMN IF NOT EXISTS feedback TEXT NOT NULL DEFAULT '';
ALTER TABLE ct_appointments ADD COLUMN IF NOT EXISTS reschedule_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE ct_users ADD COLUMN IF NOT EXISTS subjects TEXT NOT NULL DEFAULT '';
ALTER TABLE ct_users ADD COLUMN IF NOT EXISTS office TEXT NOT NULL DEFAULT '';
CREATE TABLE IF NOT EXISTS ct_waitlist (
 id TEXT PRIMARY KEY, student_id TEXT NOT NULL REFERENCES ct_users(id) ON DELETE CASCADE,
 faculty_id TEXT NOT NULL REFERENCES ct_users(id) ON DELETE CASCADE, slot_date DATE NOT NULL, slot_time TEXT NOT NULL,
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), notified_at TIMESTAMPTZ,
 UNIQUE(student_id,faculty_id,slot_date,slot_time)
);
CREATE INDEX IF NOT EXISTS ct_waitlist_slot_idx ON ct_waitlist(faculty_id,slot_date,slot_time) WHERE notified_at IS NULL;
CREATE TABLE IF NOT EXISTS ct_departments(name TEXT PRIMARY KEY,created_at TIMESTAMPTZ NOT NULL DEFAULT NOW());
INSERT INTO ct_departments(name) SELECT DISTINCT trim(department) FROM ct_users WHERE role='faculty' AND trim(coalesce(department,''))<>'' ON CONFLICT DO NOTHING;

-- Staff email recovery is opt-in; demo/fake login addresses do not enable reset.
ALTER TABLE ct_users ADD COLUMN IF NOT EXISTS staff_recovery_email TEXT NOT NULL DEFAULT '';
ALTER TABLE ct_login_otps DROP CONSTRAINT IF EXISTS ct_login_otps_purpose_check;
ALTER TABLE ct_login_otps ADD CONSTRAINT ct_login_otps_purpose_check CHECK (purpose IN ('login','reset','staff-recovery'));
