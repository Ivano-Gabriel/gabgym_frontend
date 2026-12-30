-- Run on a local migrated database as postgres. Fixtures and changes roll back.
begin;
do $test$
declare
  pupil uuid:=gen_random_uuid();
  coach uuid:=gen_random_uuid();
  stranger uuid:=gen_random_uuid();
  today date:=(now() at time zone 'America/Maceio')::date;
  student jsonb;
  row_data jsonb;
  thread jsonb;
  photo_id bigint;
  old_id bigint;
  action_name text;
  fake_jpeg text:='data:image/jpeg;base64,/9j/4AAQSkZJRgD/2Q==';
begin
  insert into auth.users(id,raw_app_meta_data)
  select uid,jsonb_build_object('gym_name',uid::text,'gym_role',case when uid=pupil then 'ALUNO' else 'PERSONAL' end)
  from unnest(array[pupil,coach,stranger]) uid;

  assert not has_function_privilege('anon','public.gym_coach(text,jsonb)','execute');
  set local role authenticated;
  assert not has_table_privilege('gym.entries','select');
  perform set_config('request.jwt.claim.sub',pupil::text,true);
  student:=jsonb_build_object('student',public.gym_action('profile','{}')->'id');
  perform public.gym_action('log.add','{"name":"Arroz","type":"food","calories":200,"photo":"PRIVATE"}');
  perform public.gym_action('log.add','{"name":"Feijão","type":"food","calories":100}');
  perform public.gym_action('log.add','{"name":"Água","type":"water","volume":250}');
  perform public.gym_action('log.add','{"name":"Corrida","type":"cardio","route":"PRIVATE"}');
  perform public.gym_action('log.add','{"name":"Peito","type":"exercise","trainingDetails":[{"name":"Supino","kg":20,"extra":"PRIVATE"}]}');
  perform public.gym_action('log.add',jsonb_build_object('name','Perna','type','exercise','logDate',today-1));
  perform public.gym_action('log.add',jsonb_build_object('name','Perna','type','exercise','logDate',today-7));
  perform public.gym_action('log.add',jsonb_build_object('name','Peito','type','exercise','logDate',today+1));
  perform public.gym_action('goal.add','{"titulo":"Treinar","descricao":"PRIVATE"}');
  perform public.gym_action('connect',jsonb_build_object('username',coach::text));
  perform public.gym_coach('unlink',student||jsonb_build_object('linkId',public.gym_action('connection','{}')->'id'));
  assert public.gym_action('connection','{}')->>'status'='NONE';
  perform public.gym_action('connect',jsonb_build_object('username',coach::text));
  begin
    perform public.gym_coach('roster','{}');
    raise exception 'Only coaches have a roster';
  exception when sqlstate 'PT403' then null; end;

  perform set_config('request.jwt.claim.sub',coach::text,true);
  row_data:=public.gym_coach('roster','{}')->0;
  assert row_data->>'status'='PENDING' and not (row_data?'days');
  begin
    perform public.gym_coach('week',student);
    raise exception 'Pending access';
  exception when sqlstate 'PT403' then null; end;
  perform public.gym_action('decide',student||'{"decision":"ACCEPT"}');
  row_data:=public.gym_coach('roster','{}')->0;
  assert row_data @> '{"status":"ACTIVE","workoutDays":2,"workouts":3,"foodDays":1,"meals":2,"streak":2,"needsReply":false}';
  assert jsonb_array_length(row_data->'days')=7;
  assert row_data->'days'->6 @> '{"workouts":2,"meals":2,"calories":300,"waterMl":250}';
  row_data:=public.gym_coach('week',student);
  assert jsonb_array_length(row_data->'logs')=6 and row_data::text not like '%PRIVATE%';
  assert row_data->'goals'->0->>'title'='Treinar';
  student:=student||jsonb_build_object('linkId',public.gym_coach('roster','{}')->0->'linkId');
  perform public.gym_coach('send',student||'{"kind":"NOTE","content":"PRIVATE"}');
  perform public.gym_coach('send',student||'{"kind":"PLAN","content":"Treino A","plan":{"sets":3}}');
  begin
    perform public.gym_coach('send',student||jsonb_build_object('kind','MESSAGE','photo',fake_jpeg));
    raise exception 'Only students can share photos';
  exception when sqlstate 'PT403' then null; end;

  perform set_config('request.jwt.claim.sub',pupil::text,true);
  thread:=public.gym_coach('thread',student);
  assert jsonb_array_length(thread)=1 and thread->0->'plan'->>'sets'='3';
  assert public.gym_action('timeline',student)::text not like '%PRIVATE%';
  perform public.gym_action('plan',student||jsonb_build_object('id',thread->0->'id','decision','APPROVE'));
  begin
    perform public.gym_coach('send',student||'{"kind":"NOTE","content":"blocked"}');
    raise exception 'Student posted note';
  exception when sqlstate 'PT403' then null; end;
  begin
    perform public.gym_coach('send',student||'{"kind":"MESSAGE","photo":"https://example.org"}');
    raise exception 'Invalid photo';
  exception when sqlstate 'PT400' then null; end;
  begin
    perform public.gym_coach('send',student||'{"kind":"MESSAGE","content":"test","exerciseId":"../test"}');
    raise exception 'Invalid exercise';
  exception when sqlstate 'PT400' then null; end;
  perform public.gym_coach('send',student||jsonb_build_object('kind','MESSAGE','photo',fake_jpeg));
  perform public.gym_coach('send',student||'{"kind":"MESSAGE","content":"Ajuda","exerciseId":"supino-reto-halter"}');

  perform set_config('request.jwt.claim.sub',stranger::text,true);
  assert public.gym_coach('roster','{}')='[]';
  begin
    perform public.gym_coach('thread',student);
    raise exception 'Third party access';
  exception when sqlstate 'PT403' then null; end;
  begin
    perform public.gym_coach('unlink',student);
    raise exception 'Third party unlinked';
  exception when sqlstate 'PT403' then null; end;

  perform set_config('request.jwt.claim.sub',coach::text,true);
  thread:=public.gym_coach('thread',student);
  assert thread->0->>'kind'='NOTE' and thread->1->>'status'='APPROVED';
  assert thread->2->>'photo'=fake_jpeg and thread->3->>'exerciseId'='supino-reto-halter';
  photo_id:=(thread->2->>'id')::bigint;
  row_data:=public.gym_coach('roster','{}')->0;
  old_id:=(row_data->>'linkId')::bigint;
  assert row_data @> '{"lastMessage":"Ajuda","needsReply":true}';
  perform public.gym_coach('send',student||'{"kind":"MESSAGE","content":"Resposta"}');
  assert public.gym_coach('roster','{}')->0->>'needsReply'='false';
  perform set_config('request.jwt.claim.sub',pupil::text,true);
  perform public.gym_coach('removePhoto',student||jsonb_build_object('id',photo_id));
  assert public.gym_coach('thread',student)::text not like '%jpeg%';
  perform public.gym_coach('unlink',student);
  perform set_config('request.jwt.claim.sub',coach::text,true);
  assert public.gym_coach('roster','{}')='[]';
  begin
    perform public.gym_coach('week',student);
    raise exception 'Access after revocation';
  exception when sqlstate 'PT403' then null; end;
  -- Reconnect to the same coach with a new link. A stale client must not cross the boundary.
  perform set_config('request.jwt.claim.sub',pupil::text,true);
  perform public.gym_action('connect',jsonb_build_object('username',coach::text));
  perform set_config('request.jwt.claim.sub',coach::text,true);
  perform public.gym_action('decide',student||'{"decision":"ACCEPT"}');
  perform set_config('request.jwt.claim.sub',pupil::text,true);
  foreach action_name in array array['thread','week','send','removePhoto','unlink'] loop
    begin
      perform public.gym_coach(action_name,student||jsonb_build_object('kind','MESSAGE','photo',fake_jpeg,'id',photo_id));
      raise exception 'Stale relationship accepted in %', action_name;
    exception when sqlstate 'PT403' then null; end;
  end loop;
  student:=student||jsonb_build_object('linkId',public.gym_action('connection','{}')->'id');
  assert public.gym_coach('thread',student)='[]';
  perform public.gym_coach('send',student||jsonb_build_object('kind','MESSAGE','photo',fake_jpeg));
  perform public.gym_action('disconnect','{}');
  perform set_config('request.jwt.claim.sub',coach::text,true);
  begin
    perform public.gym_coach('thread',student);
    raise exception 'Access after legacy disconnect';
  exception when sqlstate 'PT403' then null; end;
  reset role;
  assert not exists (select from gym.entries where link=(student->>'linkId')::bigint);
  assert not exists (select from gym.entries where link=old_id);
end $test$;
rollback;
