-- Migration 005: Add SHORT_LEAVE and EARLY_LEAVE to leave_applications
-- Enables personal and organization accounts to record short leaves (1-3 hours)
-- and early departures with explicit reasons.

ALTER TABLE leave_applications DROP CONSTRAINT IF EXISTS leave_applications_leave_type_check;
ALTER TABLE leave_applications ADD CONSTRAINT leave_applications_leave_type_check 
  CHECK (leave_type = ANY (ARRAY[
    'CASUAL'::text,
    'SICK'::text,
    'PAID'::text,
    'UNPAID'::text,
    'EMERGENCY'::text,
    'HALF_DAY'::text,
    'SHORT_LEAVE'::text,
    'EARLY_LEAVE'::text
  ]));

ALTER TABLE leave_applications DROP CONSTRAINT IF EXISTS leave_applications_duration_type_check;
ALTER TABLE leave_applications ADD CONSTRAINT leave_applications_duration_type_check 
  CHECK (duration_type = ANY (ARRAY[
    'FULL_DAY'::text,
    'HALF_DAY'::text,
    'SHORT_LEAVE'::text,
    'HOURLY'::text
  ]));
