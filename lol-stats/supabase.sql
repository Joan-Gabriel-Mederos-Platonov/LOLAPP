-- Pega esto entero en Supabase > SQL Editor > Run
create table if not exists groups (
  id bigint generated always as identity primary key,
  name text not null,
  created_at timestamptz default now()
);
create table if not exists players (
  id bigint generated always as identity primary key,
  game_name text not null,
  tag_line text not null,
  puuid text unique,
  ranks jsonb default '[]'::jsonb,
  ids_synced_at bigint,
  updated_at timestamptz,
  unique (game_name, tag_line)
);
create table if not exists group_players (
  group_id bigint references groups(id) on delete cascade,
  player_id bigint references players(id) on delete cascade,
  primary key (group_id, player_id)
);
create table if not exists matches (
  match_id text primary key,
  queue_id int,
  game_start bigint
);
create table if not exists participants (
  match_id text references matches(match_id) on delete cascade,
  puuid text,
  team_id int,
  win boolean,
  champion text,
  queue_id int,
  game_start bigint,
  kills int, deaths int, assists int,
  primary key (match_id, puuid)
);
create index if not exists participants_puuid_idx on participants (puuid, game_start);
create table if not exists match_queue (match_id text primary key);
create table if not exists meta (key text primary key, value text);

-- Solo el servidor (service role) puede leer/escribir
alter table groups enable row level security;
alter table players enable row level security;
alter table group_players enable row level security;
alter table matches enable row level security;
alter table participants enable row level security;
alter table match_queue enable row level security;
alter table meta enable row level security;

-- Datos iniciales: grupo + jugadores (el PUUID se resuelve solo en el primer refresco)
with g as (insert into groups (name) values ('Grupo principal') returning id),
p as (
  insert into players (game_name, tag_line) values
    ('KBT Rusito', '123'),
    ('KBT Zacker322', 'KBT'),
    ('Jerediaz03', 'EUW'),
    ('KBT  halegonsale', 'KBT'),
    ('KBT Dimo89', 'KBT'),
    ('KBT Nikpau16', 'KBT'),
    ('Monchitoo', '6474')
  returning id
)
insert into group_players (group_id, player_id) select g.id, p.id from g, p;
