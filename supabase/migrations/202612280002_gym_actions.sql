-- Every operation resolves the actor from the verified Auth subject.
create function gym.act(op text, p jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 me gym.members%rowtype;
 pupil gym.members%rowtype;
 relation gym.links%rowtype;
 result jsonb;
 item bigint;
 sid bigint;
 day_key date;
begin
 select * into strict me from gym.members where uid=auth.uid();
 if jsonb_typeof(p) is distinct from 'object' or octet_length(p::text)>65536 then raise sqlstate 'PT400'; end if;
 if p?'userId' and (p->>'userId')::bigint is distinct from me.id then raise sqlstate 'PT403'; end if;
 if op='profile.save' then
   if length(p->>'name')>80 or (p->>'age')::integer not between 13 and 120 or
      (p->>'height')::numeric not between 100 and 250 or (p->>'weight')::numeric not between 20 and 600 then raise sqlstate 'PT400'; end if;
   update gym.members set profile=profile||jsonb_strip_nulls(jsonb_build_object(
     'name',p->>'name','age',(p->>'age')::int,'weight',(p->>'weight')::numeric,'height',(p->>'height')::numeric,
     'gender',p->>'gender','objective',p->>'objective','activityLevel',p->>'activityLevel'))
   where id=me.id returning * into me;
 end if;
 if op in ('profile','profile.save') then
   return me.profile||jsonb_build_object('id',me.id,'username',me.username,'role',me.role);
 elsif op='preferences' then return me.prefs;
 elsif op='preferences.save' then
   if (p->>'mode' in ('simple','complete') and p->>'language' in ('pt','en','es','fr')
     and jsonb_typeof(p->'completed')='boolean'
     and jsonb_typeof(p->'food')='boolean' and jsonb_typeof(p->'weight')='boolean'
     and jsonb_typeof(p->'coach')='boolean' and jsonb_typeof(p->'workout')='boolean'
     and (p->>'food'='true' or p->>'workout'='true' or p->>'weight'='true' or p->>'coach'='true')) is not true then raise sqlstate 'PT400'; end if;
   update gym.members set prefs=p where id=me.id;
   return p;
 end if;
 if me.role='ALUNO' then
   case op
   when 'logs','history' then
     select jsonb_agg(payload||jsonb_build_object('id',id,'userId',me.id,'logDate',day) order by id)
       into result from gym.logs where member=me.id and (op='history' or day=(p->>'date')::date);
     return coalesce(result,'[]');
   when 'log.add' then
     if (p->>'type' in ('food','exercise','water','cardio') and length(btrim(p->>'name')) between 1 and 255) is not true
        or (p->>'calories')::numeric not between -50000 and 50000 or (p->>'volume')::int not between 0 and 50000 then raise sqlstate 'PT400'; end if;
     day_key:=coalesce((p->>'logDate')::date,(now() at time zone 'America/Maceio')::date);
     insert into gym.logs(member,day,payload) values(me.id,day_key,p-'id'-'userId'-'logDate') returning id into item;
     return p||jsonb_build_object('id',item,'userId',me.id,'logDate',day_key);
   when 'log.delete' then
     delete from gym.logs where member=me.id and id=(p->>'id')::bigint;
     if not found then raise sqlstate 'PT404'; end if;
     return 'true';
   when 'goals' then
     select jsonb_agg(to_jsonb(g)-'member' order by id) into result from gym.goals g where member=me.id;
     return coalesce(result,'[]');
   when 'goal.add' then
     insert into gym.goals as g(member,titulo,descricao) values(me.id,p->>'titulo',p->>'descricao') returning to_jsonb(g)-'member' into result;
     return result;
   when 'goal.status' then
     update gym.goals as g set status=p->>'status' where member=me.id and id=(p->>'id')::bigint and p->>'status' in ('CONCLUIDA','DESISTIDA','ATIVA')
     returning to_jsonb(g)-'member' into result;
     if not found then raise sqlstate 'PT404'; end if;
     return result;
   when 'connect' then
     select id into item from gym.members where role='PERSONAL' and username=lower(trim(p->>'username'));
     if not found then raise sqlstate 'PT404'; end if;
     insert into gym.links(student,coach) values(me.id,item) on conflict(student) do nothing;
     if not found then raise sqlstate 'PT409'; end if;
   when 'disconnect' then
     delete from gym.links where student=me.id;
     return '{"status":"NONE"}';
   else null;
   end case;
   if op in ('connection','connect') then
     select jsonb_build_object('id',l.id,'status',l.status,'coachUsername',m.username) into result
       from gym.links l join gym.members m on m.id=l.coach where l.student=me.id;
     return coalesce(result,'{"status":"NONE"}');
   end if;
 elsif me.role='PERSONAL' then
   if op='students' then
     select jsonb_agg(jsonb_build_object('id',m.id,'name',m.profile->>'name','username',m.username,'status',l.status) order by l.id)
       into result from gym.links l join gym.members m on m.id=l.student where l.coach=me.id;
     return coalesce(result,'[]');
   elsif op='decide' then
     if p->>'decision'='ACCEPT' then
       update gym.links set status='ACTIVE' where student=(p->>'student')::bigint and coach=me.id and status='PENDING';
     elsif p->>'decision'='REJECT' then
       delete from gym.links where student=(p->>'student')::bigint and coach=me.id and status='PENDING';
     else raise sqlstate 'PT400'; end if;
     if not found then raise sqlstate 'PT403'; end if;
     return 'true';
   end if;
 end if;
 sid:=(p->>'student')::bigint;
 select * into relation from gym.links where student=sid and status='ACTIVE' and me.id in (student,coach) for share;
 if not found then raise sqlstate 'PT403'; end if;
 if op='day' and me.id=relation.coach then
   select * into pupil from gym.members where id=sid;
   day_key:=coalesce((p->>'date')::date,(now() at time zone 'America/Maceio')::date);
   select jsonb_build_object('studentId',sid,'username',pupil.username,'name',pupil.profile->>'name','date',day_key,
     'calories',coalesce(sum((payload->>'calories')::numeric) filter(where payload->>'type'='food'),0),
     'waterMl',coalesce(sum((payload->>'volume')::int) filter(where payload->>'type'='water'),0),
     'exercises',count(*) filter(where payload->>'type' in ('cardio','exercise')),
     'logs',coalesce(jsonb_agg(jsonb_build_object('name',payload->>'name','type',payload->>'type',
       'calories',payload->'calories','volume',payload->'volume') order by id),'[]'),
     'goals',coalesce((select jsonb_agg(jsonb_build_object('title',titulo,'status',status)) from gym.goals where member=sid),'[]'))
     into result from gym.logs where member=sid and day=day_key;
   return result;
 elsif op='message' then
   if me.id=sid and p->>'kind' is distinct from 'MESSAGE' then raise sqlstate 'PT403'; end if;
   if length(trim(p->>'content')) not between 1 and 2000 then raise sqlstate 'PT400'; end if;
   insert into gym.entries(link,author,kind,content,status)
     values(relation.id,me.id,p->>'kind',p->>'content',case when p->>'kind'='PLAN' then 'PENDING' else 'NONE' end);
   return 'true';
 elsif op='plan' and me.id=sid then
   update gym.entries set status=case when p->>'decision'='APPROVE' then 'APPROVED' else 'REJECTED' end
    where link=relation.id and kind='PLAN' and id=(p->>'id')::bigint and status='PENDING' and p->>'decision' in ('APPROVE','REJECT');
   if not found then raise sqlstate 'PT404'; end if;
   return 'true';
 elsif op='timeline' then
   select jsonb_agg(jsonb_build_object('id',id,'mine',author=me.id,'kind',kind,'content',content,'status',status,'createdAt',created_at) order by id)
    into result from gym.entries where link=relation.id and (kind<>'NOTE' or author=me.id);
   return coalesce(result,'[]');
 end if;
 raise sqlstate 'PT403';
end $$;
revoke all on function gym.act(text,jsonb) from public,anon;
grant usage on schema gym to authenticated;
grant execute on function gym.act(text,jsonb) to authenticated;
create function public.gym_action(op text,p jsonb) returns jsonb
language sql security invoker set search_path='' as $$ select gym.act(op,p) $$;
revoke all on function public.gym_action(text,jsonb) from public,anon;
grant execute on function public.gym_action(text,jsonb) to authenticated;
