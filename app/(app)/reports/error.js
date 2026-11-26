'use client';
export default function ReportsError({ error, reset }) {
  return (<div className="alert alert-danger"><h5 className="alert-heading">Reports could not be loaded</h5>
    <p className="mb-2">Most often this means the v2 database update (db/migration-v2.sql) has not been run in Supabase yet, or the database was briefly unreachable.</p>
    <p className="small text-muted mb-2">{error?.digest ? `Error reference: ${error.digest} (see the Vercel function logs)` : error?.message}</p>
    <button className="btn btn-sm btn-danger" onClick={() => reset()}>Try again</button></div>);
}
