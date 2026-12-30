-- Attachments live and die with the existing relationship (links -> entries).
-- No public image URLs, camera roll access, or sharing of diary payloads as-is.
alter table gym.entries
  add column exercise_id text check (exercise_id ~ '^[a-z0-9_-]{1,80}$'),
  add column photo text check (octet_length(photo)<=200000),
  add column plan jsonb check (jsonb_typeof(plan)='object');
create index entries_thread on gym.entries(link,id desc);

create function gym.coach(op text,p jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  me gym.members%rowtype;
  rel gym.links%rowtype;
  today date := (now() at time zone 'America/Maceio')::date;
  result jsonb;
  sid bigint;
  msg text;
  k text;
  picture text;
  exercise text;
  proposal jsonb;
begin
  select * into me from gym.members where uid=auth.uid();
  if not found then raise sqlstate 'PT403'; end if;
  if jsonb_typeof(p) is distinct from 'object' or octet_length(p::text)>224000 then
    raise sqlstate 'PT400';
  end if;

  if op='roster' then
    if me.role<>'PERSONAL' then raise sqlstate 'PT403'; end if;
    -- A pending invitation exposes only identity, never activity.
    with roster as materialized (
      select id,student,status from gym.links where coach=me.id for share
    ), daily as (
      select r.student,today-n as day,
        count(*) filter (where g.payload->>'type' in ('cardio','exercise')) as workouts,
        count(*) filter (where g.payload->>'type'='food') as meals,
        coalesce(sum((g.payload->>'calories')::numeric) filter (where g.payload->>'type'='food'),0) as kcal,
        coalesce(sum((g.payload->>'volume')::integer) filter (where g.payload->>'type'='water'),0) as water
      from roster r cross join generate_series(0,6) n
      left join gym.logs g on g.member=r.student and g.day=today-n
      where r.status='ACTIVE' group by r.student,n
    ), weekly as (
      select student, jsonb_build_object(
        'workoutDays',count(*) filter (where workouts>0),
        'foodDays',count(*) filter (where meals>0),
        'workouts',sum(workouts),'meals',sum(meals),
        'days',jsonb_agg(jsonb_build_object('date',day,'workouts',workouts,
          'meals',meals,'calories',kcal,'waterMl',water) order by day)
      ) as stats from daily group by student
    )
    select jsonb_agg(jsonb_build_object(
      'id',m.id,'name',m.profile->>'name','username',m.username,'status',r.status,'linkId',r.id
    ) || case when r.status='ACTIVE' then w.stats || jsonb_build_object(
      'lastWorkout',activity.last_workout,'lastFood',activity.last_food,
      'streak',case when activity.last_workout>=today-1 then activity.streak else 0 end,
      'lastMessage',latest.content,'lastMessageAt',latest.created_at,
      'needsReply',coalesce(latest.author=m.id,false)
    ) else '{}'::jsonb end order by r.id) into result
    from roster r join gym.members m on m.id=r.student
    left join weekly w on w.student=r.student
    left join lateral (
      select content,author,created_at from gym.entries
      where link=r.id and kind='MESSAGE' and r.status='ACTIVE' order by id desc limit 1
    ) latest on true
    left join lateral (
      -- Count consecutive training days through today or yesterday, across week boundaries.
      select max(day) filter (where trained) as last_workout, max(day) filter (where fed) as last_food,
        count(*) filter (where trained and day+seq=last_day+1) as streak
      from (
        select day,trained,fed,
          (count(*) filter (where trained) over (order by day desc))::int as seq,
          max(day) filter (where trained) over () as last_day
        from (
          select day,bool_or(payload->>'type' in ('exercise','cardio')) trained,
            bool_or(payload->>'type'='food') fed
          from gym.logs where member=m.id and day<=today and r.status='ACTIVE' group by day
        ) by_day
      ) ranked
    ) activity on true;
    return coalesce(result,'[]');
  end if;

  if coalesce(p->>'student','') !~ '^[0-9]{1,18}$' then raise sqlstate 'PT400'; end if;
  sid:=(p->>'student')::bigint;
  -- Stale open tabs must not read from or send into a replacement relationship.
  if op='unlink' then
    delete from gym.links where student=sid and me.id in (student,coach)
      and (status='ACTIVE' or (me.id=student and p?'linkId'))
      and (not (p?'linkId') or id::text=p->>'linkId');
    if not found then raise sqlstate 'PT403'; end if;
    return 'true';
  end if;
  select * into rel from gym.links
    where student=sid and status='ACTIVE' and me.id in (student,coach)
      and (not (p?'linkId') or id::text=p->>'linkId') for share;
  if not found then raise sqlstate 'PT403'; end if;

  if op='week' then
    select jsonb_build_object(
      'logs',coalesce(jsonb_agg(jsonb_build_object(
        'id',id,'logDate',day,'type',payload->>'type','name',payload->>'name',
        'calories',payload->'calories','volume',payload->'volume',
        'protein',payload->'protein','carbs',payload->'carbs','fat',payload->'fat',
        'durationSeconds',payload->'durationSeconds','distanceKm',payload->'distanceKm',
        'trainingDetails',case when jsonb_typeof(payload->'trainingDetails')='array' then (
          select jsonb_agg(jsonb_build_object('id',d->>'id','name',d->>'name',
            'sets',d->'sets','reps',d->'reps','kg',d->'kg'))
          from jsonb_array_elements(payload->'trainingDetails') d where jsonb_typeof(d)='object'
        ) end
      ) order by day desc,id desc),'[]'),
      'goals',coalesce((select jsonb_agg(jsonb_build_object('title',titulo,'status',status) order by id)
        from gym.goals where member=sid),'[]')
    ) into result from gym.logs where member=sid and day between today-6 and today;
    return result;
  elsif op='thread' then
    if p ? 'before' and coalesce(p->>'before','') !~ '^[0-9]{1,18}$' then raise sqlstate 'PT400'; end if;
    select jsonb_agg(jsonb_build_object('id',id,'createdAt',created_at,'mine',author=me.id,
        'kind',kind,'content',content,'status',status,'exerciseId',exercise_id,'photo',photo,'plan',plan)
      order by id) into result
    from (select * from gym.entries where link=rel.id and (kind<>'NOTE' or author=me.id)
      and (not (p?'before') or id<(p->>'before')::bigint) order by id desc limit 100) page;
    return coalesce(result,'[]');
  elsif op='removePhoto' then
    if me.id<>sid then raise sqlstate 'PT403'; end if;
    if coalesce(p->>'id','') !~ '^[0-9]{1,18}$' then raise sqlstate 'PT400'; end if;
    update gym.entries set photo=null where link=rel.id and author=me.id
      and id=(p->>'id')::bigint and photo is not null;
    if not found then raise sqlstate 'PT404'; end if;
    return 'true';
  end if;
  if op is distinct from 'send' then raise sqlstate 'PT400'; end if;
  k:=p->>'kind';
  msg:=btrim(p->>'content');
  exercise:=nullif(p->>'exerciseId','');
  picture:=nullif(p->>'photo','');
  proposal:=nullif(p->'plan','null'::jsonb);
  if k is null or k not in ('MESSAGE','NOTE','PLAN') then raise sqlstate 'PT400'; end if;
  if me.id=sid and k<>'MESSAGE' then raise sqlstate 'PT403'; end if;
  if exercise is not null and exercise !~ '^[a-z0-9_-]{1,80}$' then raise sqlstate 'PT400'; end if;
  if (proposal is not null and (k<>'PLAN' or jsonb_typeof(proposal)<>'object'
    or octet_length(proposal::text)>16384)) or (k='PLAN' and proposal is null) then
    raise sqlstate 'PT400';
  end if;
  if picture is not null then
    if me.id<>sid or k<>'MESSAGE' then raise sqlstate 'PT403'; end if;
    if octet_length(picture)>200000 or picture !~ '^data:image/jpeg;base64,/9j/[A-Za-z0-9+/]+=*\Z'
      or right(encode(decode(substr(picture,24),'base64'),'hex'),4)<>'ffd9' then
      raise sqlstate 'PT400';
    end if;
    if coalesce(msg,'')='' then msg:='Foto compartilhada'; end if;
  end if;
  if coalesce(jsonb_typeof(p->'content'),'string')<>'string'
    or coalesce(length(msg),0) not between 1 and 2000 then raise sqlstate 'PT400'; end if;
  insert into gym.entries(link,author,kind,content,status,exercise_id,photo,plan)
    values(rel.id,me.id,k,msg,case when k='PLAN' then 'PENDING' else 'NONE' end,
      exercise,picture,proposal);
  return 'true';
exception when invalid_parameter_value then
  raise sqlstate 'PT400';
end $$;

revoke all on function gym.coach(text,jsonb) from public,anon;
grant execute on function gym.coach(text,jsonb) to authenticated;
create function public.gym_coach(op text,p jsonb) returns jsonb
language sql security invoker set search_path='' as $$ select gym.coach(op,p) $$;
revoke all on function public.gym_coach(text,jsonb) from public,anon;
grant execute on function public.gym_coach(text,jsonb) to authenticated;
