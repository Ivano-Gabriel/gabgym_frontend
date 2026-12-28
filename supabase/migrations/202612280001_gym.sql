-- Base separada das contas Java. Apenas os catálogos legados são consultados.
create schema gym;
revoke all on schema gym from public, anon, authenticated;
create table gym.members(
 id bigint generated always as identity (start with 1000000) primary key,
 uid uuid unique not null references auth.users(id) on delete cascade,
 username text unique not null check(username ~ '^[a-z0-9_.-]{3,40}$'),
 role text not null check(role in ('ALUNO','PERSONAL')),
 profile jsonb not null default '{}',
 prefs jsonb not null default '{"mode":"simple","completed":false,"language":"pt","food":true,"workout":true,"weight":true,"coach":true}'
);
create table gym.logs(
 id bigint generated always as identity primary key,
 member bigint references gym.members on delete cascade not null,
 day date not null, payload jsonb not null check(jsonb_typeof(payload)='object')
);
create index logs_day on gym.logs(member,day);
create table gym.goals(
 id bigint generated always as identity primary key,
 member bigint references gym.members on delete cascade not null,
 titulo varchar(200) not null, descricao varchar(2000), status text not null default 'ATIVA'
);
create index goals_member on gym.goals(member);
create table gym.links(
 id bigint generated always as identity primary key,
 student bigint references gym.members on delete cascade not null unique,
 coach bigint references gym.members on delete cascade not null,
 status text not null default 'PENDING' check(status in ('PENDING','ACTIVE')),check(student<>coach)
);
create index links_coach on gym.links(coach);
create table gym.entries(
 id bigint generated always as identity primary key,
 link bigint references gym.links on delete cascade not null,
 author bigint references gym.members on delete cascade not null,
 kind text not null check(kind in ('NOTE','MESSAGE','ALERT','PLAN')),
 content varchar(2000) not null, status text not null, created_at timestamptz default now()
);
create index entries_link on gym.entries(link);
create table gym.signup_limits(bucket text primary key, hits int not null, expires timestamptz not null);
alter table gym.members enable row level security;
alter table gym.logs enable row level security;
alter table gym.goals enable row level security;
alter table gym.links enable row level security;
alter table gym.entries enable row level security;
alter table gym.signup_limits enable row level security;
revoke all on all tables in schema gym from anon,authenticated,public;

create function gym.enroll() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.raw_app_meta_data->>'gym_role' in ('ALUNO','PERSONAL') then
   insert into gym.members(uid,username,role) values(new.id,new.raw_app_meta_data->>'gym_name',new.raw_app_meta_data->>'gym_role');
 end if;
 return new;
end $$;
revoke all on function gym.enroll() from public,anon,authenticated;
create trigger gym_after_signup after insert on auth.users for each row execute function gym.enroll();

create function public.gym_signup_limit(bucket_key text) returns boolean
language plpgsql security definer set search_path='' as $$
declare n int;
begin
 delete from gym.signup_limits where expires<now();
 insert into gym.signup_limits values(bucket_key,1,now()+interval '1 hour')
 on conflict(bucket) do update set hits=gym.signup_limits.hits+1 returning hits into n;
 return n<=12;
end $$;
revoke all on function public.gym_signup_limit(text) from public,anon,authenticated;
grant execute on function public.gym_signup_limit(text) to service_role;

create function public.gym_catalog(section text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 case section
 when 'groups' then return (select jsonb_agg(to_jsonb(g) order by g.id) from gabgym.muscle_groups g);
 when 'categories' then return (select jsonb_agg(to_jsonb(c) order by c.id) from gabgym.food_categories c);
 when 'foods' then return (select jsonb_agg(jsonb_build_object('id',f.id,'name',f.name,'unit',f.unit,'servingDesc',f.serving_desc,
 'calories',f.calories,'carbs',f.carbs,'protein',f.protein,'fat',f.fat,'imagePath',f.image_path,'category',to_jsonb(c)) order by f.id)
 from gabgym.food_items f join gabgym.food_categories c on c.id=f.category_id);
 when 'exercises' then return (select jsonb_agg(jsonb_build_object('id',e.id,'name',e.name,'description',e.description,
 'imagePath',e.image_path,'localVideoPath',e.local_video_path,'muscleGroup',to_jsonb(g)) order by e.id)
 from gabgym.exercises e join gabgym.muscle_groups g on g.id=e.muscle_group_id);
 else raise sqlstate 'PT400' using message='Invalid catalog';
 end case;
end $$;
revoke all on function public.gym_catalog(text) from public;
grant execute on function public.gym_catalog(text) to anon,authenticated;
