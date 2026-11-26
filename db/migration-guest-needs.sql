-- Run ONLY if you already installed the database before this update (adds food/health fields). Safe to run twice.
alter table bookings add column if not exists dietary_preference text;
alter table bookings add column if not exists food_allergies text;
alter table bookings add column if not exists health_notes text;
