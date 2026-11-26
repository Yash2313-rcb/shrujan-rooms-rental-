-- Run ONLY if the database was installed before this update (adds payment tracking). Safe to run twice.
alter table bookings add column if not exists payment_status text not null default 'Not received' check (payment_status in ('Not received','Partially received','Received'));
alter table bookings add column if not exists payment_amount numeric(12,2) check (payment_amount is null or payment_amount>=0);
alter table bookings add column if not exists payment_mode text;
