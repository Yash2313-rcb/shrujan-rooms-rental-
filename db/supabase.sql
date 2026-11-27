-- ROOM MANAGEMENT SYSTEM - Supabase / Postgres install script
-- Paste this whole file into Supabase > SQL Editor > New query > Run.  (WARNING: Step 0 deletes the existing app tables and their data first.)
-- Default logins created below:  md / admin / hr   password: Room@12345   -> CHANGE THEM after first login (User Management > Reset password).
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

-- =====================  STEP 0: CLEAN SLATE (removes any existing copy of this app's tables + data)  =====================
drop table if exists google_tokens, activity_logs, room_maintenance, booking_status_history, bookings, rooms, users, settings cascade;

-- OPTIONAL - FULL WIPE of EVERYTHING in the "public" schema (every table of every app in this Supabase project!).
-- Only use on a project that holds nothing else. Remove the leading "-- " from the 6 lines below to enable.
-- drop schema public cascade;
-- create schema public;
-- grant usage on schema public to postgres, anon, authenticated, service_role;
-- grant all on schema public to postgres, service_role;
-- alter default privileges in schema public grant all on tables to postgres, service_role;
-- alter default privileges in schema public grant all on sequences to postgres, service_role;
-- (A Supabase project's database itself cannot be dropped from SQL. To remove the whole database, delete the project in the dashboard.)
-- ============================================================================================================================
create extension if not exists btree_gist;   -- after step 0 so it is re-created if the optional full wipe was enabled

create table users (id serial primary key, name text not null, username text not null unique, email text,
  password_hash text not null, role text not null check (role in ('MD','ADMIN','HR')), is_active boolean not null default true, must_change_password boolean not null default false,
  last_login_at timestamptz, created_at timestamptz not null default now());
create table rooms (id serial primary key, room_number text not null unique, name text not null, building text not null default '', floor text not null default '',
  room_type text not null default 'Standard', max_occupancy int not null default 2 check (max_occupancy>0), beds int not null default 1, ac_type text not null default 'AC' check (ac_type in ('AC','Non-AC')),
  facilities text not null default '', description text, image_url text, status text not null default 'Active' check (status in ('Active','Maintenance','Inactive')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table bookings (id serial primary key, booking_code text generated always as ('BK'||lpad(id::text,5,'0')) stored,
  room_id int not null references rooms(id), guest_name text not null, guest_mobile text, guest_email text, organisation text,
  guests_count int not null default 1 check (guests_count>0), check_in timestamptz not null, check_out timestamptz not null, purpose text,
  special_instructions text, internal_remarks text,
  status text not null default 'Pending' check (status in ('Pending','Confirmed','Checked In','Checked Out','Cancelled')),
  actual_check_in timestamptz, actual_check_out timestamptz, cancel_reason text,
  created_by int not null references users(id), updated_by int not null references users(id),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  dietary_preference text, food_allergies text, health_notes text,
  payment_status text not null default 'Not received' check (payment_status in ('Not received','Partially received','Received')),
  payment_amount numeric(12,2) check (payment_amount is null or payment_amount>=0), payment_mode text,
  gcal_event_id text, gcal_user_id int references users(id) on delete set null,
  reference_name text, is_payable boolean not null default true, group_id uuid,
  total_amount numeric(12,2) check (total_amount is null or total_amount>=0),
  check (check_out > check_in),
  -- DOUBLE-BOOKING GUARD: the database itself rejects overlapping [in,out) ranges for the same room while the booking is Pending/Confirmed/Checked In.
  -- Cancelled and Checked Out bookings do not block. Same-time turnover is allowed because ranges are half-open.
  constraint no_double_booking exclude using gist (room_id with =, tstzrange(check_in,check_out,'[)') with &&) where (status in ('Pending','Confirmed','Checked In')));
create index on bookings(check_in); create index on bookings(guest_mobile); create index on bookings(status);
create index on bookings(group_id); create index on bookings(room_id, check_in); create index on bookings(check_out); create index on bookings(created_by); create index on bookings(reference_name);
create table booking_status_history (id serial primary key, booking_id int not null references bookings(id), old_status text, new_status text not null, changed_by int not null references users(id), changed_at timestamptz not null default now());
create table room_maintenance (id serial primary key, room_id int not null references rooms(id), start_at timestamptz not null, end_at timestamptz not null check (end_at>start_at), reason text, created_by int not null references users(id), created_at timestamptz not null default now());
create table activity_logs (id bigserial primary key, user_id int references users(id) on delete set null, action text not null, entity text not null, record_id int, details jsonb, created_at timestamptz not null default now());
create index on activity_logs(action); create index on activity_logs(created_at desc); create index on booking_status_history(booking_id);
create table settings (k text primary key, v text not null);
create table google_tokens (user_id int primary key references users(id) on delete cascade, email text, refresh_token text not null, created_at timestamptz not null default now());
insert into users(name,username,password_hash,role,must_change_password) values
 ('Managing Director','md',extensions.crypt('Room@12345',extensions.gen_salt('bf',10)),'MD',true),
 ('Admin User','admin',extensions.crypt('Room@12345',extensions.gen_salt('bf',10)),'ADMIN',true),
 ('HR User','hr',extensions.crypt('Room@12345',extensions.gen_salt('bf',10)),'HR',true);
insert into settings values ('org_name','Our Organisation Guest House'),('session_timeout_min','480');
-- No rooms are pre-loaded: MD/Admin add their own rooms in the app (Room Management > Add Room).
-- Optional sample rooms for testing (remove the leading -- to use):
-- insert into rooms(room_number,name,building,floor,room_type,max_occupancy,beds,ac_type,facilities,description,status) values
-- ('101','Deluxe Room 101','Main Block','1','Deluxe',3,2,'AC','WiFi, TV, Geyser','Corner room with garden view','Active'),
-- ('102','Deluxe Room 102','Main Block','1','Deluxe',3,2,'AC','WiFi, TV, Geyser','Quiet room near reception','Active'),
-- ('103','Standard Room 103','Main Block','1','Standard',2,1,'Non-AC','WiFi, Fan','Budget single bed room','Active'),
-- ('201','Executive Suite 201','Main Block','2','Suite',4,2,'AC','WiFi, TV, Fridge, Sofa','Suite with sitting area','Active'),
-- ('202','Executive Suite 202','Main Block','2','Suite',4,2,'AC','WiFi, TV, Fridge, Sofa','Suite with balcony','Active'),
-- ('301','Family Room 301','Annexe','3','Family',6,3,'AC','WiFi, TV, Kitchenette','Large family room','Active'),
-- ('302','Standard Room 302','Annexe','3','Standard',2,2,'Non-AC','WiFi, Fan','Twin bed room','Maintenance'),
-- ('303','Dormitory 303','Annexe','3','Dormitory',8,8,'Non-AC','Lockers, Fan','Shared dorm for groups','Active');

-- Supabase: tables in "public" are reachable through the Supabase REST API with the public anon key.
-- Enabling RLS with NO policies blocks that API completely. The app connects directly as the database owner (bypasses RLS), so it keeps working.
alter table users enable row level security;
alter table rooms enable row level security;
alter table bookings enable row level security;
alter table booking_status_history enable row level security;
alter table room_maintenance enable row level security;
alter table activity_logs enable row level security;
alter table settings enable row level security;
alter table google_tokens enable row level security;
-- v2 (safe to run twice): reference name, multi-room groups, payable flag, optional mobile
alter table bookings add column if not exists reference_name text;
alter table bookings add column if not exists is_payable boolean not null default true;
alter table bookings add column if not exists group_id uuid;
alter table bookings alter column guest_mobile drop not null;
