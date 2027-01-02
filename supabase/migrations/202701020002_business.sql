-- Each personal owns one private unit. No client-chosen owner or import of health records.
create table gym.units(
 owner_id bigint primary key references gym.members on delete cascade,
 title text not null check(length(title) between 1 and 60),
 capacity int not null check(capacity between 1 and 10000)
);
create table gym.enrollments(
 owner_id bigint not null references gym.units on delete cascade,
 id bigint generated always as identity,
 link_id bigint references gym.links on delete set null,
 student_name text not null check(length(student_name) between 1 and 60),
 plan text not null check(length(plan) between 1 and 40),
 amount numeric(9,2) not null check(amount between 0 and 999999),
 paid_period date,
 inside boolean not null default false,
 primary key(owner_id,id), unique(link_id)
);
create table gym.unit_events(
 owner_id bigint not null,
 enrollment bigint not null,
 id bigint generated always as identity primary key,
 kind text not null check(kind in ('Pagamento','Entrada','Saída','Pendente','Lotação')),
 amount numeric(9,2),
 occurred_at timestamptz not null default now(),
 foreign key(owner_id,enrollment) references gym.enrollments on delete cascade
);
create index unit_activity on gym.unit_events(owner_id,occurred_at desc);
alter table gym.units enable row level security;
alter table gym.enrollments enable row level security;
alter table gym.unit_events enable row level security;
revoke all on gym.units,gym.enrollments,gym.unit_events from public,anon,authenticated;

create function gym.business(op text,p jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 me bigint;
 unit gym.units;
 target gym.enrollments;
 local_day date:=(now() at time zone 'America/Maceio')::date;
 first_day date:=date_trunc('month',local_day)::date;
 outcome text;
 label text;
 rel bigint;
begin
 select id into me from gym.members where uid=auth.uid() and role='PERSONAL';
 if me is null then raise insufficient_privilege; end if;
 if op is null or op not in ('read','setup','enroll','enter','exit','pay')
   or jsonb_typeof(p) is distinct from 'object' or pg_column_size(p)>4096 then
   raise invalid_parameter_value;
 end if;
 if op<>'read' and p->>'owner' is distinct from me::text then raise insufficient_privilege; end if;
 if op='setup' then
   if coalesce(trim(p->>'title'),'')='' or coalesce(p->>'capacity','') !~ '^[1-9][0-9]{0,4}$' then raise invalid_parameter_value; end if;
   insert into gym.units(owner_id,title,capacity) values(me,trim(p->>'title'),(p->>'capacity')::int)
     on conflict(owner_id) do update set title=excluded.title,capacity=excluded.capacity;
 end if;
 -- Serialize operations per unit, including capacity checks and monthly receipts.
 select * into unit from gym.units where owner_id=me for update;
 if not found then
   if op='read' then return jsonb_build_object('owner',me); end if;
   raise insufficient_privilege;
 end if;
 if op='enroll' then
   rel:=(p->>'link')::bigint;
   if rel is not null then
     select left(coalesce(nullif(trim(s.profile->>'name'),''),s.username),60) into label
      from gym.links l join gym.members s on s.id=l.student
      where l.id=rel and l.coach=me and l.status='ACTIVE' for share of l;
     if not found then raise insufficient_privilege; end if;
   else label:=trim(p->>'name'); end if;
   if coalesce(label,'')='' or coalesce(trim(p->>'plan'),'')='' or
     coalesce(p->>'amount','') !~ '^[0-9]{1,6}([.][0-9]{1,2})?$' then raise invalid_parameter_value; end if;
   insert into gym.enrollments(owner_id,link_id,student_name,plan,amount)
    values(me,rel,label,trim(p->>'plan'),(p->>'amount')::numeric)
    on conflict(link_id) do nothing returning * into target;
   if not found then raise sqlstate 'PT409' using message='Matrícula existente'; end if;
   outcome:='Matrícula';
 elsif op in ('enter','exit','pay') then
   select * into target from gym.enrollments where owner_id=me and id=(p->>'id')::bigint;
   if not found then raise insufficient_privilege; end if;
   if op='pay' then
     if target.paid_period=first_day or p->>'period' is distinct from first_day::text then
       raise sqlstate 'PT409' using message='Confira o mês e a mensalidade';
     end if;
     update gym.enrollments set paid_period=first_day where owner_id=me and id=target.id;
     outcome:='Pagamento';
   else
     if target.inside=(op='enter') then raise sqlstate 'PT409' using message='Acesso já registrado'; end if;
     outcome:=case when op='exit' then 'Saída'
       when target.paid_period is distinct from first_day then 'Pendente'
       when (select count(*) from gym.enrollments where owner_id=me and inside)>=unit.capacity then 'Lotação'
       else 'Entrada' end;
     if outcome in ('Entrada','Saída') then
       update gym.enrollments set inside=op='enter' where owner_id=me and id=target.id;
     end if;
   end if;
   insert into gym.unit_events(owner_id,enrollment,kind,amount)
     values(me,target.id,outcome,case when op='pay' then target.amount end);
 end if;
 return jsonb_build_object(
   'owner',me,'title',unit.title,'capacity',unit.capacity,'period',first_day,'day',local_day,
   'outcome',outcome,'target',target.id,
   'students',coalesce((select jsonb_agg(jsonb_build_object(
     'id',id,'name',student_name,'plan',plan,'amount',amount,'inside',inside,
     'paid',paid_period is not distinct from first_day,'linked',link_id is not null
    ) order by id desc) from gym.enrollments where owner_id=me),'[]'),
   'choices',coalesce((select jsonb_agg(jsonb_build_object('id',l.id,'name',
     left(coalesce(nullif(trim(s.profile->>'name'),''),s.username),60),'username',s.username) order by s.username)
     from gym.links l join gym.members s on s.id=l.student where l.coach=me and l.status='ACTIVE'
     and not exists(select from gym.enrollments e where e.owner_id=me and e.link_id=l.id)),'[]'),
   'events',coalesce((select jsonb_agg(jsonb_build_object('id',enrollment,'action',kind,
      'time',to_char(occurred_at at time zone 'America/Maceio','HH24:MI')) order by id desc)
      from gym.unit_events where owner_id=me and occurred_at >= local_day::timestamp at time zone 'America/Maceio' and kind<>'Pagamento'),'[]'),
   'trend',(with visits as (
     select (occurred_at at time zone 'America/Maceio')::date as d,count(*) as n from gym.unit_events
     where owner_id=me and kind='Entrada' and occurred_at >= (local_day-27)::timestamp at time zone 'America/Maceio' group by 1)
     select jsonb_agg(coalesce(n,0) order by k) from generate_series(-27,0) k left join visits on d=local_day+k)
 );
end $$;
create function public.gym_business(op text,p jsonb) returns jsonb
language sql security invoker set search_path='' as $$select gym.business(op,p)$$;
revoke all on function gym.business(text,jsonb),public.gym_business(text,jsonb) from public,anon;
grant execute on function gym.business(text,jsonb),public.gym_business(text,jsonb) to authenticated;
