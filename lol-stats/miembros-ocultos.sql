-- KBT Stats: miembros inactivos y ocultos.
-- Ejecutar UNA vez en Supabase → SQL Editor → New query → pegar todo → Run.
-- No borra nada. Añade dos columnas a member_auth:
--   last_seen: última vez que el miembro entró a la web (segundos desde 1970)
--   hidden_at: si tiene valor, el miembro está oculto (no sale en los tops y no puede iniciar sesión)

alter table member_auth add column if not exists last_seen bigint;
alter table member_auth add column if not exists hidden_at bigint;

-- Quien ya tiene contraseña empieza a contar desde hoy (antes no se guardaba la última visita).
update member_auth
set last_seen = extract(epoch from now())::bigint
where last_seen is null and pw_hash is not null;
