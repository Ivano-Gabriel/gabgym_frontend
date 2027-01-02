begin;
do $$
declare
  a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); outsider uuid:=gen_random_uuid();
  student_id bigint; coach_id bigint; rel bigint; mid bigint;
  today date:=(now() at time zone 'America/Maceio')::date;
begin
  assert not (select prosecdef from pg_proc where oid='public.gym_catalog(text)'::regprocedure);
  assert has_function_privilege('anon','public.gym_catalog(text)','execute');
  assert not has_function_privilege('anon','public.gym_thread_state(bigint,bigint,integer)','execute');
  insert into auth.users(id,raw_app_meta_data) select u,jsonb_build_object('gym_name',u::text,'gym_role',case when u=a then 'ALUNO' else 'PERSONAL' end)
    from unnest(array[a,b,outsider]) u;
  select id into student_id from gym.members where uid=a;
  select id into coach_id from gym.members where uid=b;
  insert into gym.links(student,coach,status) values(student_id,coach_id,'ACTIVE') returning id into rel;
  insert into gym.entries(link,kind,author,status,content,photo) values(rel,'MESSAGE',student_id,'SENT','text','photo') returning id into mid;
  insert into gym.entries(link,kind,author,status,content) values(rel,'NOTE',coach_id,'SENT','private');
  insert into gym.coach_schedule(link,target,next_date) values(rel,3,today);
  set local role authenticated;
  perform set_config('request.jwt.claim.sub',a::text,true);
  assert public.gym_thread_state(student_id,rel,100)=jsonb_build_array(jsonb_build_array(mid,'SENT',true));
  perform set_config('request.jwt.claim.sub',b::text,true);
  assert public.gym_complete_visit(student_id,rel,today,today+7);
  assert jsonb_array_length(public.gym_workspace('journal','{}'))=1;
  begin perform public.gym_complete_visit(student_id,rel,today,null);assert false;
  exception when sqlstate 'PT409' then null;end;
  assert jsonb_array_length(public.gym_thread_state(student_id,rel,100))=2;
  perform set_config('request.jwt.claim.sub',outsider::text,true);
  begin perform public.gym_complete_visit(student_id,rel,today,null);assert false;
  exception when insufficient_privilege then null;end;
  begin perform public.gym_thread_state(student_id,rel,100);assert false;
  exception when insufficient_privilege then null;end;
  reset role;
  delete from gym.links where id=rel;
  set local role authenticated;
  perform set_config('request.jwt.claim.sub',a::text,true);
  begin perform public.gym_thread_state(student_id,rel,100);assert false;
  exception when insufficient_privilege then null;end;
end $$;
rollback;
