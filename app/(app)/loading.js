// Shown instantly while a page's data loads, so navigation feels immediate even on a slow connection.
export default function Loading() { return <div className="d-flex align-items-center gap-2 text-muted p-4"><div className="spinner-border spinner-border-sm" role="status" /> Loading…</div>; }
