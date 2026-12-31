begin;
do $$
declare
 t uuid:=gen_random_uuid(); s uuid:=gen_random_uuid(); other_id uuid:=gen_random_uuid();
 c bigint; sid bigint; lid bigint; arg jsonb; r jsonb; today date:=(now() at time zone 'America/Maceio')::date;
begin
 insert into auth.users(id,raw_app_meta_data) select u,jsonb_build_object('gym_name',u::text,'gym_role',case when u=s then 'ALUNO' else 'PERSONAL' end)
 from unnest(array[t,s,other_id]) u;
 select id into c from gym.members where uid=t;
 update gym.members set profile='{"weight":88}' where uid=s returning id into sid;
 insert into gym.links(student,coach,status) values(sid,c,'ACTIVE') returning id into lid;
 arg:=jsonb_build_object('student',sid,'linkId',lid,'plan','{"meals":[],"title":"A"}'::jsonb);
 assert not has_function_privilege('anon','public.gym_workspace(text,jsonb)','execute');
 set local role authenticated;
 perform set_config('request.jwt.claim.sub',t::text,true);
 perform public.gym_workspace('payment',arg||jsonb_build_object('period',date_trunc('month',today)::date,'payment','PAID','amount',100));
 assert (public.gym_workspace('roster','{}')->0->>'amount')::numeric=100;
 perform public.gym_workspace('journal.add',arg||jsonb_build_object('type','OUT','amount',21.45,'date',today,'title','Taxa'));
 perform public.gym_workspace('journal.add',arg||jsonb_build_object('type','VISIT','date',today,'title','Aula'));
 assert jsonb_array_length(public.gym_workspace('journal','{}'))=2;
 assert public.gym_workspace('food',arg)->'profile'='{}'::jsonb;
 perform public.gym_workspace('food.send',arg);
 perform set_config('request.jwt.claim.sub',other_id::text,true);
 assert public.gym_workspace('journal','{}')='[]'::jsonb;
 begin perform public.gym_workspace('food',arg);raise exception 'outsider';exception when sqlstate 'PT403' then null;end;
 perform set_config('request.jwt.claim.sub',s::text,true);
 begin perform public.gym_workspace('food.send',arg);raise exception 'student sent';exception when sqlstate 'PT403' then null;end;
 perform public.gym_workspace('food.share',arg||'{"share":true}');
 perform public.gym_workspace('food.decide',arg||'{"version":1,"status":"ACTIVE"}');
 perform set_config('request.jwt.claim.sub',t::text,true);
 assert public.gym_workspace('food',arg)->'profile'->>'weight'='88';
 perform public.gym_workspace('food.send',arg||'{"plan":{"meals":[],"title":"B"}}');
 perform set_config('request.jwt.claim.sub',s::text,true);
 r:=public.gym_workspace('food.mine','{}');
 assert r->'activePlan'->>'title'='A' and r->'plan'->>'title'='B';
 begin perform public.gym_workspace('food.decide',arg||'{"version":1,"status":"ACTIVE"}');raise exception 'stale';exception when sqlstate 'PT409' then null;end;
 perform public.gym_workspace('food.decide',arg||'{"version":2,"status":"OFF"}');
 assert public.gym_workspace('food.mine','{}')->>'activePlan' is null;
 perform public.gym_coach('unlink',arg);
 assert public.gym_workspace('food.mine','{}') is null;
 perform set_config('request.jwt.claim.sub',t::text,true);
 r:=public.gym_workspace('journal','{}');
 assert jsonb_array_length(r)=2 and r->0->>'student' is null and r->1->>'student' is null;
end $$;
rollback;
