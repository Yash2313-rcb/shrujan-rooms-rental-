import { requirePerm } from '@/lib/auth'; import RoomForm from '@/components/RoomForm'; import { Flash, Title } from '@/components/ui';
export default async function NewRoom({ searchParams }) { await requirePerm('rooms.manage'); return <><Title>Add Room</Title><Flash sp={searchParams} /><RoomForm /></>; }
