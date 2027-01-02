-- Local auth fixture only.
begin;
do $$
declare a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); profile jsonb;
begin
 insert into auth.users(id) values(a),(b);
 insert into auth.identities(user_id,provider,provider_id,identity_data) values(a,'google',a::text,'{}');
 assert not has_function_privilege('anon','public.gym_google(text,text)','execute');
 set local role authenticated;
 perform set_config('request.jwt.claim.sub',b::text,true);
 begin perform public.gym_google('teste','ALUNO'); assert false;
 exception when insufficient_privilege then null; end;
 perform set_config('request.jwt.claim.sub',a::text,true);
 assert public.gym_google(null,null) is null;
 begin perform public.gym_google('teste','SUPER_ADMIN'); assert false;
 exception when invalid_parameter_value then null; end;
 profile:=public.gym_google(' Teste ','PERSONAL');
 assert profile->>'username'='teste' and profile->>'role'='PERSONAL';
 assert public.gym_google('outro','ALUNO')=profile;
 assert public.gym_action('profile','{}')->>'role'='PERSONAL';
 reset role;
 insert into auth.identities(user_id,provider,provider_id,identity_data) values(b,'google',b::text,'{}');
 set local role authenticated;
 perform set_config('request.jwt.claim.sub',b::text,true);
 begin perform public.gym_google('teste','ALUNO'); assert false;
 exception when sqlstate 'PT409' then null; end;
 assert public.gym_google('outro','ALUNO')->>'role'='ALUNO';
end $$;
rollback;
