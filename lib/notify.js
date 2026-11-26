// Notification channels run after every committed booking event: async (event, bookingId) => void.
// Live: Google Calendar (per-user) and Google Sheets (Apps Script). Add WhatsApp Business Cloud API senders here later.
import { syncBookingToGoogle } from './gcal'; import { syncBookingToSheet } from './sheets';
export const channels = [syncBookingToGoogle, syncBookingToSheet];
export async function notify(event, bookingId) {
  const r = await Promise.allSettled(channels.map(ch => ch(event, bookingId))); r.forEach(x => x.status === 'rejected' && console.error('notify failed', x.reason));
}
