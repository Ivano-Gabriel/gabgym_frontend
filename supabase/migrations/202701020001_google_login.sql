-- Never match an existing member by email or a proposed handle.
create function gym.google_profile(handle text, kind text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  who uuid := auth.uid();
  me gym.members;
begin
  if who is null or not exists(select 1 from auth.identities where user_id=who and provider='google') then
    raise insufficient_privilege;
  end if;
  select * into me from gym.members where uid=who;
  if not found then
    if handle is null and kind is null then return null; end if;
    if kind is null or kind not in ('ALUNO','PERSONAL') or handle is null or lower(trim(handle)) !~ '^[a-z0-9_.-]{3,40}$' then
      raise invalid_parameter_value;
    end if;
    insert into gym.members(uid,username,role) values(who,lower(trim(handle)),kind)
      on conflict do nothing returning * into me;
    if not found then
      select * into me from gym.members where uid=who;
      if not found then raise sqlstate 'PT409' using message='Nome indisponível'; end if;
    end if;
  end if;
  return me.profile||jsonb_build_object('id',me.id,'role',me.role,'username',me.username);
end $$;
create function public.gym_google(handle text, kind text) returns jsonb
language sql security invoker set search_path='' as $$select gym.google_profile(handle,kind)$$;
revoke all on function gym.google_profile(text,text),public.gym_google(text,text) from public,anon;
grant execute on function gym.google_profile(text,text),public.gym_google(text,text) to authenticated;
