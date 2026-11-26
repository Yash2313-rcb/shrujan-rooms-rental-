const ALL = ['rooms.view', 'rooms.manage', 'bookings.view', 'bookings.create', 'bookings.edit', 'bookings.cancel', 'checkin.manage', 'history.view', 'reports.view', 'users.manage', 'logs.view', 'settings.manage'];
export const PERMS = { MD: ALL, ADMIN: ALL.filter(p => !['users.manage', 'logs.view', 'settings.manage'].includes(p)),
  HR: ['rooms.view', 'bookings.view', 'bookings.create', 'bookings.edit', 'bookings.cancel', 'checkin.manage', 'history.view'] };
export const can = (u, p) => !!u && (PERMS[u.role] || []).includes(p);
export const NAV = [['/', 'Dashboard', 'fa-gauge', null], ['/rooms', 'Room Management', 'fa-door-open', 'rooms.view'], ['/bookings', 'All Bookings', 'fa-list-check', 'bookings.view'],
  ['/bookings/new', 'New Booking', 'fa-plus-circle', 'bookings.create'], ['/calendar', 'Calendar', 'fa-calendar-days', 'bookings.view'], ['/checkin', 'Check-in / Check-out', 'fa-right-left', 'checkin.manage'],
  ['/history', 'Booking History', 'fa-clock-rotate-left', 'history.view'], ['/reports', 'Reports', 'fa-chart-column', 'reports.view'], ['/users', 'User Management', 'fa-users', 'users.manage'],
  ['/logs', 'Activity Logs', 'fa-clipboard-list', 'logs.view'], ['/password', 'Change Password', 'fa-key', null], ['/account', 'Google Calendar', 'fa-calendar-check', null], ['/settings', 'Settings', 'fa-gear', 'settings.manage']];
