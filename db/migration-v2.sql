-- UPDATE v2  (run ONCE in Supabase > SQL Editor > New query > Run. Safe to run again, it never deletes data.)
-- Adds: reference name, multi-room bookings (group_id), payable / not payable, OPTIONAL mobile number, and speed indexes.
alter table bookings add column if not exists reference_name text;
alter table bookings add column if not exists is_payable boolean not null default true;
alter table bookings add column if not exists group_id uuid;          -- rooms booked together share one group_id
alter table bookings alter column guest_mobile drop not null;          -- mobile number is now optional

-- Speed: indexes for the queries the app runs most (conflict checks, lists, reports, group lookups, search)
create index if not exists bookings_group_idx      on bookings(group_id);
create index if not exists bookings_room_in_idx    on bookings(room_id, check_in);
create index if not exists bookings_check_out_idx  on bookings(check_out);
create index if not exists bookings_created_by_idx on bookings(created_by);
create index if not exists bookings_reference_idx  on bookings(reference_name);
create index if not exists bsh_booking_idx         on booking_status_history(booking_id);
create index if not exists activity_logs_created_idx on activity_logs(created_at desc);
create index if not exists room_maint_room_idx     on room_maintenance(room_id, start_at, end_at);
analyze bookings;
