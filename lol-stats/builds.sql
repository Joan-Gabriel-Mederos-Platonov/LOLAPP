-- Builds y runas del grupo. Pega esto entero en Supabase > SQL Editor > Run (solo hace falta una vez).
-- Añade a cada partida guardada un texto corto (~90 bytes) con objetos, runas y hechizos.
alter table participants add column if not exists build text;
-- Índice pequeño para ir completando las partidas antiguas (se vacía solo a medida que se rellenan)
create index if not exists participants_build_todo on participants (game_start desc) where build is null;
-- Espacio que ocupa la tabla de partidas (para vigilar el límite gratis de 500 MB)
select pg_size_pretty(pg_total_relation_size('participants')) as tamano_participants,
       pg_size_pretty(pg_database_size(current_database())) as tamano_total;
