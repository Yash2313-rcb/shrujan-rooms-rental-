-- UPDATE v3 (run ONCE in Supabase > SQL Editor > New query > Run. Safe to run again, it never deletes data.)
-- Adds the total bill amount used by the invoice (payment_amount stays = amount received so far).
alter table bookings add column if not exists total_amount numeric(12,2) check (total_amount is null or total_amount>=0);
