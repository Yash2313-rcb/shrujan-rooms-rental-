// staleTimes.dynamic = 0: pages always show fresh bookings, so the form no longer needs a second refresh after saving (saves a whole extra render).
module.exports = { reactStrictMode: true, experimental: { staleTimes: { dynamic: 0 } } };
