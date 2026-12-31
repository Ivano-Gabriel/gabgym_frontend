begin;
do $$
declare
 trainer uuid:=gen_random_uuid(); pupil uuid:=gen_random_uuid(); another uuid:=gen_random_uuid();
 r jsonb; arg jsonb; today date:=(now() at time zone 'America/Maceio')::date;
begin
 insert into auth.users(id,raw_app_meta_data) select u,jsonb_build_object('gym_name',u::text,'gym_role','PERSONAL') from unnest(array[trainer,another]) u;
 insert into auth.users(id,raw_app_meta_data) values(pupil,jsonb_build_object('gym_name',pupil::text,'gym_role','ALUNO','initial_name','Teste','initial_trainer',trainer,'initial_ticket',repeat('f',64)));
 update auth.users set raw_app_meta_data=raw_app_meta_data||'{"provider":"email"}' where id=pupil;
 assert not has_function_privilege('authenticated','public.gym_activation(text,text,text,uuid)','execute');
 assert not has_function_privilege('anon','public.gym_desk(text,jsonb)','execute');
 perform set_config('request.jwt.claim.sub',trainer::text,true);
 set local role authenticated;
 r:=public.gym_desk('roster','{}')->0;
 assert r->>'name'='Teste' and r->>'status'='ACTIVE' and r->>'firstAccess'='true';
 arg:=jsonb_build_object('student',r->'id','linkId',r->'linkId','period',r->'period','payment','PAID','target',3);
 perform public.gym_desk('payment',arg);
 perform public.gym_desk('schedule',arg);
 perform set_config('request.jwt.claim.sub',another::text,true);
 assert public.gym_desk('roster','{}')='[]'::jsonb;
 begin perform public.gym_desk('payment',arg);raise exception 'foreign payment';exception when sqlstate 'PT403' then null;end;
 perform set_config('request.jwt.claim.sub',pupil::text,true);
 begin perform public.gym_desk('roster','{}');raise exception 'student roster';exception when sqlstate 'PT403' then null;end;
 reset role;
 insert into gym.logs(member,day,payload) values((r->>'id')::bigint,today,'{"type":"exercise"}'),((r->>'id')::bigint,today,'{"type":"food"}'),((r->>'id')::bigint,today-1,'{"type":"food"}');
 begin perform public.gym_activation('renew',pupil::text,repeat('a',64),another);raise exception 'foreign renewal';exception when sqlstate 'PT403' then null;end;
 perform public.gym_activation('renew',pupil::text,repeat('a',64),trainer);
 begin perform public.gym_activation('claim',pupil::text,repeat('f',64));raise exception 'old code';exception when sqlstate 'PT403' then null;end;
 perform public.gym_activation('claim',pupil::text,repeat('a',64));
 begin perform public.gym_activation('claim',pupil::text,repeat('a',64));raise exception 'replay';exception when sqlstate 'PT403' then null;end;
 perform public.gym_activation('finish',pupil::text,repeat('a',64));
 perform set_config('request.jwt.claim.sub',trainer::text,true);
 r:=public.gym_desk('roster','{}')->0;
 assert r->>'firstAccess'='false' and r->>'streak'='2' and r->>'payment'='PAID' and r->>'target'='3';
end $$;
rollback;
