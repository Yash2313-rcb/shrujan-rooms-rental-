// Run slow side-effects (Google Calendar / Google Sheets) AFTER the response is sent, so saving a booking is not slowed down by them.
// On Vercel, waitUntil keeps the function alive until the task finishes; elsewhere the promise simply runs in the background.
import { waitUntil } from '@vercel/functions';
export function bg(p) {
  const x = Promise.resolve(p).catch(e => console.error('background task failed', e));
  try { waitUntil(x); } catch {}
  return x;
}
