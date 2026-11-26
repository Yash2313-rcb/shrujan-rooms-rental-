// Optional CLI alternative to pasting db/supabase.sql into the Supabase SQL editor.
import fs from 'node:fs'; import pg from 'pg';
const c = new pg.Client({ connectionString: process.env.DATABASE_URL_INIT || process.env.DATABASE_URL, ssl: process.env.PGSSL === 'disable' ? false : { rejectUnauthorized: false } });
await c.connect(); await c.query(fs.readFileSync(new URL('../db/supabase.sql', import.meta.url), 'utf8'));
console.log('\nDone. Users md / admin / hr, password: Room@12345 (change after first login).\n'); await c.end();
