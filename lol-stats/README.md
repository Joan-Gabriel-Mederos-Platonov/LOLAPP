# Estadísticas LoL del grupo

Web con elos, winrate por modo (season), campeones más usados y ranking de duos.
Next.js + Supabase, pensada para desplegar en Vercel.

## 1. Base de datos (Supabase)
1. Crea un proyecto en supabase.com.
2. SQL Editor → pega el contenido de `supabase.sql` → Run (crea las tablas y mete el grupo con los 7 jugadores).
3. Project Settings → API: copia la **Project URL** y la clave **service_role** (secreta).

## 2. Clave de Riot
1. developer.riotgames.com → entra con tu cuenta de Riot.
2. Para probar: copia la *Development API Key* (caduca cada 24 h).
3. Para dejarlo fijo: *Register Product* → *Personal API Key* (web privada de estadísticas entre amigos).

## 3. Subir a GitHub y Vercel
1. Crea un repositorio en GitHub y sube esta carpeta (sin `node_modules` ni `.env`).
2. vercel.com → Add New → Project → importa el repositorio.
3. En *Environment Variables* añade todas las de `.env.example` con tus valores:
   RIOT_API_KEY, RIOT_PLATFORM, RIOT_REGION, SEASON_START, SUPABASE_URL,
   SUPABASE_SERVICE_ROLE_KEY, ADMIN_PASSWORD, CRON_SECRET.
4. Deploy. Abre el link, pulsa **Actualizar datos** y espera: la primera vez descarga todas las partidas
   de la season (con la clave de desarrollo va a ~1 partida por segundo y medio; puede tardar un buen rato,
   se descarga por tandas y se puede cerrar y seguir luego).

## 4. Actualización automática
- `vercel.json` ya lanza un refresco diario (el plan gratis de Vercel solo permite 1 al día).
- Para refrescar más a menudo, crea una tarea gratis en cron-job.org que llame cada 15–30 min a:
  `https://TU-APP.vercel.app/api/refresh?key=TU_CRON_SECRET`

## Gestión
Botón «Gestionar grupos y jugadores» (abajo en la web) → contraseña `ADMIN_PASSWORD`.
Desde ahí añades jugadores (Nombre#TAG), los quitas, o creas más grupos. Sin límite fijo de participantes.

## Notas
- `SEASON_START` marca desde cuándo cuenta el winrate de la season. Verifica la fecha real de inicio y cámbiala si no coincide.
- El refresco respeta el límite de Riot (100 peticiones / 2 min con clave de desarrollo).
