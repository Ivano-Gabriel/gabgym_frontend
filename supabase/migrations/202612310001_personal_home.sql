-- Coach-owned scheduling and payment markers never enter a pupil's profile.
create table gym.coach_schedule(
 link bigint primary key references gym.links on delete cascade,
 target smallint check(target between 1 and 7), next_date date
);
create table gym.coach_bills(
 link bigint references gym.links on delete cascade,
 period date not null, state text not null check(state in ('PAID','DUE')), due_date date,
 primary key(link,period)
);
create table gym.first_access(
 member bigint primary key references gym.members on delete cascade,
 ticket text not null unique, expires timestamptz not null, claimed_at timestamptz
);
alter table gym.coach_schedule enable row level security;
alter table gym.coach_bills enable row level security;
alter table gym.first_access enable row level security;
revoke all on gym.coach_schedule,gym.coach_bills,gym.first_access from public,anon,authenticated;

-- Only a newly inserted Auth identity with server-controlled metadata can be linked.
create function gym.attach_new_pupil() returns trigger language plpgsql security definer set search_path='' as $$
declare meta jsonb; trainer bigint;
begin
 select raw_app_meta_data into meta from auth.users where id=new.uid;
 if new.role='ALUNO' and meta ? 'initial_trainer' then
   select id into strict trainer from gym.members where uid=(meta->>'initial_trainer')::uuid and role='PERSONAL';
   if (meta->>'initial_ticket' ~ '^[0-9a-f]{64}$') is not true then raise sqlstate 'PT400'; end if;
   update gym.members set profile=jsonb_build_object('name',left(meta->>'initial_name',80)) where id=new.id;
   insert into gym.links(student,coach,status) values(new.id,trainer,'ACTIVE');
   insert into gym.first_access(member,ticket,expires) values(new.id,meta->>'initial_ticket',now()+interval '72 hours');
 end if;
 return new;
end $$;
revoke all on function gym.attach_new_pupil() from public,anon,authenticated;
create trigger gym_initial_link after insert on gym.members for each row execute function gym.attach_new_pupil();

-- Single-use activation is reserved before the Admin API call. No credential is
-- returned by roster or logged in the public profile.
create function public.gym_activation(op text,handle text,proof text,actor uuid default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare pupil gym.members%rowtype; trainer text; t gym.first_access%rowtype;
begin
 select * into pupil from gym.members where username=handle and role='ALUNO';
 select * into t from gym.first_access where member=pupil.id for update;
 if not found then raise sqlstate 'PT403'; end if;
 select m.username into trainer from gym.links l join gym.members m on l.coach=m.id
 where l.student=pupil.id and l.status='ACTIVE' and m.role='PERSONAL' and (actor is null or m.uid=actor);
 if trainer is null then raise sqlstate 'PT403'; end if;
 if op='renew' and actor is not null and t.claimed_at is null and proof ~ '^[a-f0-9]{64}$' then
   update gym.first_access set ticket=proof,expires=now()+interval '72 hours' where member=pupil.id;
   return 'true';
 end if;
 if t.ticket is distinct from proof then raise sqlstate 'PT403'; end if;
 if op='finish' and t.claimed_at is not null then
   delete from gym.first_access where member=pupil.id; return 'true';
 elsif op='release' and t.claimed_at is not null then
   update gym.first_access set claimed_at=null where member=pupil.id; return 'true';
 elsif op in ('check','claim') and t.claimed_at is null and now()<t.expires then
   if op='claim' then update gym.first_access set claimed_at=now() where member=pupil.id; end if;
   return jsonb_build_object('uid',pupil.uid,'trainer',trainer);
 end if;
 raise sqlstate 'PT403';
end $$;
revoke all on function public.gym_activation(text,text,text,uuid) from public,anon,authenticated;
grant execute on function public.gym_activation(text,text,text,uuid) to service_role;

create function gym.desk(op text,p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 trainer bigint; rel bigint; result jsonb;
 today date := (now() at time zone 'America/Maceio')::date;
 month_start date:=date_trunc('month',today)::date;
 due date:=(p->>'dueDate')::date;
begin
 select id into trainer from gym.members where uid=auth.uid() and role='PERSONAL';
 if not found then raise sqlstate 'PT403'; end if;
 if op='roster' then
   select coalesce(jsonb_agg(case when item->>'status'='ACTIVE' then item||jsonb_build_object(
    'payment',b.state,'dueDate',b.due_date,'period',month_start,'target',s.target,'nextDate',s.next_date,
    'firstAccess',a.member is not null,'streak',coalesce(activity.streak,0),'lastActive',activity.last_day)
    else item end order by pos),'[]'::jsonb) into result
   from jsonb_array_elements(gym.coach('roster','{}')) with ordinality e(item,pos)
   left join gym.coach_schedule s on s.link=(item->>'linkId')::bigint
   left join gym.coach_bills b on b.link=(item->>'linkId')::bigint and b.period=month_start
   left join gym.first_access a on a.member=(item->>'id')::bigint
   left join lateral (
     select max(day) last_day,count(*) filter(where day+seq::int=latest+1 and latest>=today-1) streak
     from (select day,row_number() over(order by day desc) seq,max(day) over() latest
      from gym.logs where member=(item->>'id')::bigint and item->>'status'='ACTIVE'
      and day<=today and payload->>'type' in ('cardio','exercise','food') group by day) d
   ) activity on true;
   return result;
 end if;
 select id into rel from gym.links where coach=trainer and status='ACTIVE'
   and id=(p->>'linkId')::bigint and student=(p->>'student')::bigint for share;
 if not found then raise sqlstate 'PT403'; end if;
 if op='schedule' then
   insert into gym.coach_schedule values(rel,(p->>'target')::smallint,(p->>'nextDate')::date)
    on conflict(link) do update set target=excluded.target,next_date=excluded.next_date;
 elsif op='payment' then
   if (p->>'period')::date is distinct from month_start or date_trunc('month',due)::date<>month_start then raise sqlstate 'PT400'; end if;
   if p->>'payment'='NONE' then delete from gym.coach_bills where link=rel and period=month_start;
   else insert into gym.coach_bills values(rel,month_start,p->>'payment',due)
    on conflict(link,period) do update set state=excluded.state,due_date=excluded.due_date;
   end if;
 else raise sqlstate 'PT400'; end if;
 return 'true';
end $$;
revoke all on function gym.desk(text,jsonb) from public,anon;
grant execute on function gym.desk(text,jsonb) to authenticated;
create function public.gym_desk(op text,p jsonb) returns jsonb language sql security invoker set search_path='' as $$ select gym.desk(op,p) $$;
revoke all on function public.gym_desk(text,jsonb) from public,anon;
grant execute on function public.gym_desk(text,jsonb) to authenticated;
