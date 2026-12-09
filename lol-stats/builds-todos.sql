-- Builds de los 10 jugadores de cada partida clasificatoria (miembros, compañeros y rivales).
-- Pega esto entero en Supabase > SQL Editor > Run (solo hace falta una vez).
-- Sirve para el «Recomendador»: aprende qué objetos, botas y runas funcionan contra cada rival.
-- No se guarda el nombre ni el puuid de los desconocidos: solo campeón, rol, resultado, rivales y build.
-- Ocupa unos 3 KB por partida (unos 10-15 MB por season para el grupo, el límite gratis es 500 MB).
create table if not exists match_builds (
  match_id text references matches(match_id) on delete cascade,
  slot smallint,            -- 0-9: posición del jugador en la partida
  team_id smallint,
  champion text,
  position text,            -- TOP, JUNGLE, MIDDLE, BOTTOM, UTILITY
  win boolean,
  queue_id int,
  game_start bigint,
  kbt boolean default false, -- true = es un miembro del grupo
  foes text,                 -- campeones rivales separados por punto (Zed.LeeSin.Jinx…)
  build text,                -- mismo formato que participants.build
  primary key (match_id, slot)
);
create index if not exists match_builds_champ on match_builds (champion, game_start desc);
alter table match_builds enable row level security;
-- Espacio que ocupa (para vigilar el límite gratis de 500 MB)
select pg_size_pretty(pg_total_relation_size('match_builds')) as tamano_builds_todos,
       pg_size_pretty(pg_database_size(current_database())) as tamano_total;
