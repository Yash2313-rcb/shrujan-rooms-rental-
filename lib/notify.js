// Notification channels run AFTER every committed booking event, in the background: async (event, bookingIds[]) => void.
// Live: Google Calendar (per-user) and Google Sheets (Apps Script). Add WhatsApp Business Cloud API senders here later.
import { syncBookingToGoogle } from './gcal'; import { syncBookingsToSheet } from './sheets';
export const channels = [syncBookingToGoogle, syncBookingsToSheet];
export async function notify(event, ids) {
  ids = [...new Set([].concat(ids).filter(Boolean))]; if (!ids.length) return;
  const r = await Promise.allSettled(channels.map(ch => ch(event, ids))); r.forEach(x => x.status === 'rejected' && console.error('notify failed', x.reason));
}
