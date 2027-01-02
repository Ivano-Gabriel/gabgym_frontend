begin;
do $$
declare
 t uuid:=gen_random_uuid(); s uuid:=gen_random_uuid(); other_id uuid:=gen_random_uuid();
 c bigint; sid bigint; lid bigint; arg jsonb; r jsonb; acc jsonb;
begin
 insert into auth.users(id,raw_app_meta_data) select u,jsonb_build_object('gym_name',u::text,'gym_role',case when u=s then 'ALUNO' else 'PERSONAL' end)
 from unnest(array[t,s,other_id]) u;
 select id into c from gym.members where uid=t;
 select id into sid from gym.members where uid=s;
 insert into gym.links(student,coach,status) values(sid,c,'ACTIVE') returning id into lid;
 assert not has_function_privilege('anon','public.gym_business(text,jsonb)','execute');
 assert not has_table_privilege('authenticated','gym.units','select');
 set local role authenticated;
 perform set_config('request.jwt.claim.sub',s::text,true);
 begin perform public.gym_business('read','{}');assert false; exception when insufficient_privilege then null; end;
 perform set_config('request.jwt.claim.sub',t::text,true);
 arg:=jsonb_build_object('owner',c,'capacity',1,'title','Teste','link',lid,'plan','A','amount',100);
 r:=public.gym_business('setup',arg);
 assert jsonb_array_length(r->'choices')=1 and jsonb_array_length(r->'trend')=28;
 r:=public.gym_business('enroll',arg);
 assert jsonb_array_length(r->'choices')=0;
 begin perform public.gym_business('enroll',arg);assert false; exception when sqlstate 'PT409' then null; end;
 acc:=arg||jsonb_build_object('period',r->'period','id',r->'target');
 assert public.gym_business('enter',acc)->>'outcome'='Pendente';
 perform public.gym_business('pay',acc);
 begin perform public.gym_business('pay',acc);assert false; exception when sqlstate 'PT409' then null; end;
 r:=public.gym_business('enter',acc);
 assert r->'trend'->>27='1' and r->'events'->0->>'action'='Entrada';
 r:=public.gym_business('enroll',(arg-'link')||'{"name":"B"}');
 arg:=acc||jsonb_build_object('id',r->'target');
 perform public.gym_business('pay',arg);
 assert public.gym_business('enter',arg)->>'outcome'='Lotação';
 perform set_config('request.jwt.claim.sub',other_id::text,true);
 begin perform public.gym_business('setup',arg);assert false; exception when insufficient_privilege then null; end;
 arg:=arg||public.gym_business('read','{}');
 r:=public.gym_business('setup',arg);
 assert jsonb_array_length(r->'students')=0 and jsonb_array_length(r->'choices')=0;
 begin perform public.gym_business('exit',arg);assert false; exception when insufficient_privilege then null; end;
 begin perform public.gym_business('enroll',arg);assert false; exception when insufficient_privilege then null; end;
end $$;
rollback;
