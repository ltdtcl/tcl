-- Room management + booking edit. Run in the Supabase SQL Editor after portal.sql and roles.sql.
-- Safe to re-run.

-- 1) Admin and HR can add and edit rooms.
drop policy if exists "rooms_admin_hr_insert" on public.rooms;
create policy "rooms_admin_hr_insert" on public.rooms
  for insert to authenticated
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role in ('admin', 'hr')));

drop policy if exists "rooms_admin_hr_update" on public.rooms;
create policy "rooms_admin_hr_update" on public.rooms
  for update to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role in ('admin', 'hr')))
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role in ('admin', 'hr')));

-- 2) Delete a room (admin / HR). Refused while it still has upcoming bookings; past bookings go with it.
create or replace function public.delete_room(p_id public.rooms.id%type)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.role in ('admin', 'hr')) then
    raise exception 'Only an administrator or HR can delete a room.' using errcode = '42501';
  end if;
  if exists (select 1 from public.room_bookings where room_id = p_id and status = 'confirmed' and end_at > now()) then
    raise exception 'This room still has upcoming bookings. Cancel them first.';
  end if;
  delete from public.room_bookings where room_id = p_id;
  delete from public.rooms where id = p_id;
end;
$$;

-- 3) Edit a booking (its organizer or an admin). The room itself cannot be changed.
--    The exclusion constraint still rejects overlaps (error 23P01).
create or replace function public.update_room_booking(
  p_id public.room_bookings.id%type,
  p_title text,
  p_department text,
  p_attendees integer,
  p_notes text,
  p_start timestamptz,
  p_end timestamptz
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  b public.room_bookings;
  r public.rooms;
begin
  select * into b from public.room_bookings where id = p_id;
  if not found or b.status <> 'confirmed' then
    raise exception 'This booking no longer exists.';
  end if;
  if b.organizer_id <> auth.uid()
     and not exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin') then
    raise exception 'You can only edit your own bookings.' using errcode = '42501';
  end if;
  if b.end_at <= now() then
    raise exception 'A booking that is already over cannot be edited.';
  end if;
  if p_end <= p_start then
    raise exception 'The end time must be after the start time.';
  end if;
  select * into r from public.rooms where id = b.room_id;
  if p_attendees < 1 or p_attendees > r.capacity then
    raise exception '% seats % people at most.', r.name, r.capacity;
  end if;

  update public.room_bookings
     set title = p_title,
         department = p_department,
         attendees = p_attendees,
         notes = p_notes,
         start_at = p_start,
         end_at = p_end
   where id = p_id;
end;
$$;

revoke all on function public.delete_room(public.rooms.id%type) from public;
revoke all on function public.update_room_booking(public.room_bookings.id%type, text, text, integer, text, timestamptz, timestamptz) from public;
grant execute on function public.delete_room(public.rooms.id%type) to authenticated;
grant execute on function public.update_room_booking(public.room_bookings.id%type, text, text, integer, text, timestamptz, timestamptz) to authenticated;

-- Make the new functions visible to the API right away.
notify pgrst, 'reload schema';
