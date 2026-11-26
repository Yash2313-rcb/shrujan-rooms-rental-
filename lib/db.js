import pg from 'pg';
const g = globalThis;
const make = () => {
  const p = new pg.Pool({
    connectionString: process.env.DATABASE_URL,
    max: +process.env.PG_POOL_MAX || 5,          // pages run their queries in parallel, so a few connections per instance
    idleTimeoutMillis: 20000, connectionTimeoutMillis: 10000,
    ssl: process.env.PGSSL === 'disable' ? false : { rejectUnauthorized: false },
  });
  p.on('error', e => console.error('pg pool error', e.message));
  return p;
};
export const pool = (g._rmsPool ??= make());
export const q = (t, p = []) => pool.query(t, p).then(r => r.rows);
export const q1 = async (t, p = []) => (await q(t, p))[0];
