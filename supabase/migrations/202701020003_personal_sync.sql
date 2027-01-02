-- The exposed entrypoint runs as the caller. The fixed catalog reader keeps
-- its existing allowlist without granting clients access to legacy tables.
create schema gym_reference;
revoke all on schema gym_reference from public,anon,authenticated;
grant usage on schema gym_reference to anon,authenticated;
alter function public.gym_catalog(text) set schema gym_reference;
create function public.gym_catalog(section text) returns jsonb
language sql stable security invoker set search_path='' as
$$ select gym_reference.gym_catalog(section) $$;
revoke all on function public.gym_catalog(text) from public;
grant execute on function public.gym_catalog(text) to anon,authenticated;

-- Check for changes without reloading attachments. Exclude even the existence
-- of private notes from the student's change set. Recheck the active link.
create function gym.thread_state(student_id bigint,link_id bigint,take_count integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  me bigint;
  result jsonb;
begin
  if take_count is null or take_count not between 1 and 1000 then raise invalid_parameter_value; end if;
  select id into me from gym.members where uid=auth.uid();
  perform 1 from gym.links where id=link_id and student=student_id and status='ACTIVE'
    and me in (student,coach) for share;
  if not found then raise insufficient_privilege; end if;
  select jsonb_agg(jsonb_build_array(id,status,has_photo) order by id desc) into result
    from (select id,status,photo is not null as has_photo from gym.entries
      where link=link_id and (kind<>'NOTE' or author=me) order by id desc limit take_count) visible;
  return coalesce(result,'[]');
end $$;
create function public.gym_thread_state(student_id bigint,link_id bigint,take_count integer)
returns jsonb language sql security invoker set search_path='' as
$$ select gym.thread_state(student_id,link_id,take_count) $$;
revoke all on function public.gym_thread_state(bigint,bigint,integer),gym.thread_state(bigint,bigint,integer) from public,anon;
grant execute on function public.gym_thread_state(bigint,bigint,integer),gym.thread_state(bigint,bigint,integer) to authenticated;

-- A scheduled class and its journal entry change together, even on retries.
create function gym.complete_visit(student_id bigint,link_id bigint,expected_day date,next_day date)
returns boolean language plpgsql security definer set search_path='' as $$
declare
  trainer bigint;
  today date:=(now() at time zone 'America/Maceio')::date;
  inserted boolean:=false;
begin
  select id into trainer from gym.members where uid=auth.uid() and role='PERSONAL';
  perform 1 from gym.links where id=link_id and student=student_id and coach=trainer and status='ACTIVE' for share;
  if not found then raise insufficient_privilege; end if;
  if expected_day is distinct from today or next_day<=today then raise invalid_parameter_value; end if;
  update gym.coach_schedule set next_date=next_day where link=link_id and next_date=today;
  if not found then raise sqlstate 'PT409' using message='A aula mudou'; end if;
  if not exists(select from gym.personal_journal j where j.owner_id=trainer and j.link_id=$2 and j.kind='VISIT' and j.day=today) then
    insert into gym.personal_journal(owner_id,link_id,kind,title,amount,day)
      values(trainer,link_id,'VISIT','Aula presencial',0,today);
    inserted:=true;
  end if;
  return inserted;
end $$;
create function public.gym_complete_visit(student_id bigint,link_id bigint,expected_day date,next_day date)
returns boolean language sql security invoker set search_path='' as
$$ select gym.complete_visit(student_id,link_id,expected_day,next_day) $$;
revoke all on function public.gym_complete_visit(bigint,bigint,date,date),gym.complete_visit(bigint,bigint,date,date) from public,anon;
grant execute on function public.gym_complete_visit(bigint,bigint,date,date),gym.complete_visit(bigint,bigint,date,date) to authenticated;
