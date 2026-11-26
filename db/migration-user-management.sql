-- Run this ONLY if you already installed an earlier version of the database (adds forced password change). Safe to run twice.
alter table users add column if not exists must_change_password boolean not null default false;
-- Force the three starter accounts to choose a new password at next login:
update users set must_change_password = true where username in ('md','admin','hr');
