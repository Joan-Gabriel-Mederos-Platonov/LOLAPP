export function isCron(req) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const bearer = req.headers.get('authorization') === `Bearer ${secret}`;
  const key = new URL(req.url).searchParams.get('key') === secret;
  return bearer || key;
}
export function isAdmin(req) {
  const pw = process.env.ADMIN_PASSWORD;
  return !!pw && req.headers.get('x-admin-password') === pw;
}
