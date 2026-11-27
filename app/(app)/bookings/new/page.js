import { requirePerm } from '@/lib/auth'; import { q } from '@/lib/db'; import BookingForm from '@/components/BookingForm'; import { Title } from '@/components/ui';
export default async function NewBooking({ searchParams: sp }) {
  await requirePerm('bookings.create'); const rooms = await q(`select id,room_number,name,max_occupancy from rooms where status='Active' order by room_number`);
  const init = { room_ids: +sp.room ? [+sp.room] : [], check_in_date: sp.in || '', check_in_time: '12:00', check_out_date: sp.out || '', check_out_time: '11:00', guest_name: '', guest_mobile: '', guest_email: '', guests_count: 1, reference_name: '', organisation: '', purpose: '', special_instructions: '', internal_remarks: '', dietary_preference: '', food_allergies: '', health_notes: '', is_payable: true, total_amount: '', payment_status: 'Not received', payment_amount: '', payment_mode: '', status: 'Confirmed' };
  return <><Title>New Booking</Title><BookingForm rooms={rooms} init={init} id={0} statuses={['Pending', 'Confirmed']} /></>;
}
