-- GoTrue can populate app metadata in a second statement.
create or replace function gym.enroll() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.raw_app_meta_data->>'gym_role' in ('ALUNO','PERSONAL') then
   insert into gym.members(uid,username,role) values(new.id,new.raw_app_meta_data->>'gym_name',new.raw_app_meta_data->>'gym_role')
   on conflict(uid) do nothing;
 end if;
 return new;
end $$;
create trigger gym_after_metadata after update of raw_app_meta_data on auth.users
 for each row when (old.raw_app_meta_data is distinct from new.raw_app_meta_data) execute function gym.enroll();
insert into gym.members(uid,username,role)
 select id,raw_app_meta_data->>'gym_name',raw_app_meta_data->>'gym_role' from auth.users
 where raw_app_meta_data->>'gym_role' in ('ALUNO','PERSONAL') on conflict(uid) do nothing;
