import pg from 'pg';
const g = globalThis;
export const pool = (g._rmsPool ??= new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 3, ssl: process.env.PGSSL === 'disable' ? false : { rejectUnauthorized: false } }));
export const q = (t, p = []) => pool.query(t, p).then(r => r.rows);
export const q1 = async (t, p = []) => (await q(t, p))[0];
