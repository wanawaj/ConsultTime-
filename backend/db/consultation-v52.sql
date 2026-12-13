-- Additive migration; existing bookings and accounts stay intact.
ALTER TABLE ct_appointments ADD COLUMN IF NOT EXISTS attendees JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE ct_appointments ADD COLUMN IF NOT EXISTS school_year TEXT;
ALTER TABLE ct_appointments ADD COLUMN IF NOT EXISTS semester TEXT;
DO $$ BEGIN
 IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='ct_appointments_attendee_count' AND conrelid='ct_appointments'::regclass) THEN
  ALTER TABLE ct_appointments ADD CONSTRAINT ct_appointments_attendee_count CHECK (CASE WHEN jsonb_typeof(attendees)='array' THEN jsonb_array_length(attendees)<=8 ELSE false END);
 END IF;
END $$;
