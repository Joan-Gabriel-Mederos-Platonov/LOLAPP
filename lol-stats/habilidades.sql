-- Orden de habilidades para KBT Builds (qué habilidad subir primero).
-- Pega esto entero en Supabase > SQL Editor > Run (solo hace falta una vez).
-- Añade una columna corta a match_builds con las habilidades que subió cada jugador, nivel a nivel
-- (p. ej. «QEWQQRQEQEREEWWRWW», unos 18 bytes por jugador). '' = Riot no tiene ese dato.
-- Se rellena sola con el cron: las partidas nuevas al momento y las antiguas (últimos 60 días) poco a poco.
alter table match_builds add column if not exists skills text;
-- Para encontrar rápido las partidas a las que aún les falta el orden de habilidades
create index if not exists match_builds_noskills on match_builds (game_start desc) where slot = 0 and skills is null;
-- Espacio que ocupa (para vigilar el límite gratis de 500 MB)
select pg_size_pretty(pg_total_relation_size('match_builds')) as tamano_builds_todos,
       pg_size_pretty(pg_database_size(current_database())) as tamano_total;
