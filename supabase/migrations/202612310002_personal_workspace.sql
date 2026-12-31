alter table gym.coach_bills add column amount numeric(12,2) check(amount between 0 and 99999999);
create table gym.personal_journal(
 id bigint generated always as identity primary key,
 owner_id bigint not null references gym.members on delete cascade,
 link_id bigint references gym.links on delete cascade,
 kind text not null check(kind in ('IN','OUT','NOTE','VISIT')),
 title text not null check(length(title) between 1 and 140),
 amount numeric(12,2) not null check(amount between 0 and 99999999),
 day date not null,
 check(kind<>'VISIT' or link_id is not null),
 check(case when kind in ('IN','OUT') then amount>0 else amount=0 end)
);
create index personal_month on gym.personal_journal(owner_id,day desc);
create table gym.food_plans(
 link_id bigint primary key references gym.links on delete cascade,
 share boolean not null default false,
 plan jsonb,active_plan jsonb,status text check(status in ('PENDING','ACTIVE','OFF')),
 version bigint not null default 0
);
alter table gym.personal_journal enable row level security;
alter table gym.food_plans enable row level security;
revoke all on gym.personal_journal,gym.food_plans from public,anon,authenticated;

create function gym.workspace(op text,p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 me gym.members%rowtype; rel gym.links%rowtype; fp gym.food_plans%rowtype;
 result jsonb; profile_data jsonb:='{}'; first_day date:=date_trunc('month',now() at time zone 'America/Maceio')::date;
 day_value date; amount_value numeric; link_value bigint;
begin
 select * into me from gym.members where uid=auth.uid();
 if not found then raise sqlstate 'PT403';end if;
 if jsonb_typeof(p) is distinct from 'object' or octet_length(p::text)>32768 then raise sqlstate 'PT400';end if;
 if me.role='PERSONAL' then
   if op='roster' then
     select coalesce(jsonb_agg(case when item->>'status'='ACTIVE' then item||jsonb_build_object('amount',b.amount,'foodStatus',f.status) else item end order by pos),'[]') into result
     from jsonb_array_elements(gym.desk('roster','{}')) with ordinality e(item,pos)
     left join gym.coach_bills b on b.link=(item->>'linkId')::bigint and b.period=first_day
     left join gym.food_plans f on f.link_id=(item->>'linkId')::bigint;
     return result;
   elsif op='payment' then
     perform gym.desk('payment',p);
     if p?'amount' then
       update gym.coach_bills set amount=(p->>'amount')::numeric where link=(p->>'linkId')::bigint and period=first_day;
     end if;
     return 'true';
   elsif op='journal' then
     select coalesce(jsonb_agg(jsonb_build_object('id',j.id,'type',j.kind,'title',j.title,'amount',j.amount,'date',j.day,'student',l.student) order by j.day desc,j.id desc),'[]') into result
     from gym.personal_journal j left join gym.links l on l.id=j.link_id where j.owner_id=me.id and j.day>=first_day and j.day<first_day+interval '1 month';
     return result;
   elsif op='journal.add' then
     if p->>'student' is not null then
       select id into link_value from gym.links where coach=me.id and student=(p->>'student')::bigint and status='ACTIVE' for share;
       if not found then raise sqlstate 'PT403';end if;
     end if;
     day_value:=(p->>'date')::date; amount_value:=coalesce((p->>'amount')::numeric,0);
     if day_value<first_day or day_value>=first_day+interval '1 month' then raise sqlstate 'PT400';end if;
     insert into gym.personal_journal(owner_id,link_id,kind,title,amount,day) values(me.id,link_value,p->>'type',trim(p->>'title'),amount_value,day_value);
     return 'true';
   elsif op='journal.delete' then
     delete from gym.personal_journal where owner_id=me.id and id=(p->>'id')::bigint;
     if not found then raise sqlstate 'PT403';end if;
     return 'true';
   end if;
 end if;
 if op='food.mine' and me.role='ALUNO' then
   select jsonb_build_object('student',me.id,'linkId',l.id,'plan',f.plan,'activePlan',f.active_plan,'version',f.version,'status',f.status)
   into result from gym.links l join gym.food_plans f on f.link_id=l.id where l.student=me.id and l.status='ACTIVE' and f.plan is not null;
   return result;
 end if;
 select * into rel from gym.links where student=(p->>'student')::bigint and id=(p->>'linkId')::bigint and status='ACTIVE' and me.id in(student,coach) for share;
 if not found then raise sqlstate 'PT403';end if;
 if op='food' then
   select * into fp from gym.food_plans where link_id=rel.id;
   if fp.share or rel.student=me.id then
     select jsonb_strip_nulls(jsonb_build_object('age',profile->'age','height',profile->'height','weight',profile->'weight','gender',profile->'gender','activityLevel',profile->'activityLevel','objective',profile->'objective')) into profile_data from gym.members where id=rel.student;
   end if;
   return jsonb_build_object('profile',profile_data,'share',coalesce(fp.share,false),'plan',fp.plan,'activePlan',fp.active_plan,'version',coalesce(fp.version,0),'status',fp.status,'logs',gym.coach('week',p)->'logs');
 elsif op='food.share' and rel.student=me.id and jsonb_typeof(p->'share')='boolean' then
   insert into gym.food_plans(link_id,share) values(rel.id,(p->>'share')::boolean)
   on conflict(link_id) do update set share=excluded.share;
 elsif op='food.send' and rel.coach=me.id then
   if (jsonb_typeof(p->'plan')='object' and jsonb_typeof(p->'plan'->'meals')='array' and octet_length((p->'plan')::text)<=24576) is not true then raise sqlstate 'PT400';end if;
   insert into gym.food_plans(link_id,plan,version,status) values(rel.id,p->'plan',1,'PENDING')
   on conflict(link_id) do update set plan=excluded.plan,version=gym.food_plans.version+1,status='PENDING';
 elsif op='food.decide' and rel.student=me.id and p->>'status' in ('ACTIVE','OFF') then
   update gym.food_plans set status=p->>'status',active_plan=case when p->>'status'='ACTIVE' then plan end
   where link_id=rel.id and version=(p->>'version')::bigint and plan is not null;
   if not found then raise sqlstate 'PT409';end if;
 else raise sqlstate 'PT403';end if;
 return 'true';
end $$;
revoke all on function gym.workspace(text,jsonb) from public,anon;
grant execute on function gym.workspace(text,jsonb) to authenticated;
create function public.gym_workspace(op text,p jsonb) returns jsonb language sql security invoker set search_path='' as $$ select gym.workspace(op,p) $$;
revoke all on function public.gym_workspace(text,jsonb) from public,anon;
grant execute on function public.gym_workspace(text,jsonb) to authenticated;

-- Leave anonymous cash totals when access ends. Only keep the accounting fields.
create function gym.preserve_totals() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if exists(select 1 from gym.members where id=old.coach) then
   update gym.personal_journal set link_id=null,title=case kind when 'IN' then 'Entrada' else 'Despesa' end
   where link_id=old.id and kind in ('IN','OUT');
   insert into gym.personal_journal(owner_id,kind,title,amount,day)
   select old.coach,'IN','Mensalidade recebida',amount,period from gym.coach_bills
    where link=old.id and state='PAID' and amount>0;
 end if;
 return old;
end $$;
revoke all on function gym.preserve_totals() from public,anon,authenticated;
create trigger gym_keep_totals before delete on gym.links for each row execute function gym.preserve_totals();
