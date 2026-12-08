'use client';
import { TIER_COLOR, nick, pct, tierName } from './ui';

/* Imágenes para compartir (dibujadas en un canvas, sin librerías). Este archivo solo se descarga al pulsar un botón de compartir. */

const APEX_T = ['MASTER', 'GRANDMASTER', 'CHALLENGER'];

// Comparte la imagen (móvil: hoja de compartir) o la descarga (escritorio)
async function finish(c, filename, title) {
  const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
  const file = new File([blob], filename, { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title }); return 'shared'; } catch { /* cancelado: se descarga */ }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  return 'downloaded';
}

// Carga una imagen para el canvas. Si el servidor no la deja usar (o tarda), se devuelve null y la tarjeta se dibuja sin ella.
function loadImg(src) {
  return new Promise((res) => {
    const i = new Image();
    const t = setTimeout(() => res(null), 4500);
    i.crossOrigin = 'anonymous';
    i.onload = () => { clearTimeout(t); res(i); };
    i.onerror = () => { clearTimeout(t); res(null); };
    i.src = src;
  });
}

function backdrop(x, W, H) {
  const bg = x.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#010a13'); bg.addColorStop(1, '#0c1b2e');
  x.fillStyle = bg; x.fillRect(0, 0, W, H);
  const g1 = x.createRadialGradient(W * 0.2, 0, 0, W * 0.2, 0, 600); g1.addColorStop(0, 'rgba(25,240,224,.16)'); g1.addColorStop(1, 'transparent');
  x.fillStyle = g1; x.fillRect(0, 0, W, H);
  const g2 = x.createRadialGradient(W * 0.9, H * 0.2, 0, W * 0.9, H * 0.2, 560); g2.addColorStop(0, 'rgba(200,170,110,.18)'); g2.addColorStop(1, 'transparent');
  x.fillStyle = g2; x.fillRect(0, 0, W, H);
  x.strokeStyle = '#c8aa6e'; x.lineWidth = 3; x.strokeRect(18, 18, W - 36, H - 36);
  x.strokeStyle = 'rgba(200,170,110,.35)'; x.lineWidth = 1; x.strokeRect(30, 30, W - 60, H - 60);
}

function hexagon(x, cx, cy, r, col, label) {
  x.beginPath(); for (let k = 0; k < 6; k++) { const a = (Math.PI / 3) * k - Math.PI / 2; x.lineTo(cx + r * Math.cos(a), cy + r * Math.sin(a)); } x.closePath();
  x.fillStyle = '#091428'; x.fill(); x.strokeStyle = col; x.lineWidth = 5; x.stroke();
  if (label) { x.fillStyle = col; x.font = `700 ${Math.round(r * 0.7)}px Georgia, serif`; x.textAlign = 'center'; x.fillText(label, cx, cy + r * 0.25); }
}

/* ---------- Tarjeta de un jugador ---------- */
// d: { nick, account, entry, modeName, games, wins, kda, champ, champGames, role, bestStreak }
export async function shareCard(d) {
  const W = 1200, H = 630;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d');
  const art = d.champ ? await loadImg(`https://ddragon.leagueoflegends.com/cdn/img/champion/loading/${d.champ}_0.jpg`) : null;
  backdrop(x, W, H);
  // Ilustración del campeón principal a la derecha (si se pudo cargar)
  const px = W - 60 - 340, py = 60, pw = 340, ph = H - 120;
  if (art) {
    const sc = Math.max(pw / art.width, ph / art.height), sw = pw / sc, sh = ph / sc;
    x.save(); x.beginPath(); x.rect(px, py, pw, ph); x.clip();
    x.drawImage(art, (art.width - sw) / 2, 0, sw, sh, px, py, pw, ph);
    const gg = x.createLinearGradient(px, 0, px + pw * 0.6, 0); gg.addColorStop(0, 'rgba(1,10,19,.96)'); gg.addColorStop(1, 'rgba(1,10,19,0)');
    x.fillStyle = gg; x.fillRect(px, py, pw, ph);
    x.restore();
    x.strokeStyle = '#c8aa6e'; x.lineWidth = 2; x.strokeRect(px, py, pw, ph);
  }
  const maxW = (art ? px - 30 : W - 70) - 70;
  x.textAlign = 'left';
  x.fillStyle = '#c8aa6e'; x.font = '700 30px Georgia, serif'; x.fillText('KBT', 70, 100);
  x.fillStyle = '#8f9aa8'; x.font = '20px sans-serif'; x.fillText(`Ficha de jugador · ${d.modeName}`, 150, 98);
  x.fillStyle = '#f0e6d2'; x.font = '700 74px Georgia, serif';
  let nm = d.nick; while (x.measureText(nm).width > maxW && nm.length > 3) nm = nm.slice(0, -1);
  x.fillText(nm, 70, 185);
  x.fillStyle = '#8f9aa8'; x.font = '22px sans-serif';
  let ac = d.account; while (x.measureText(ac).width > maxW && ac.length > 3) ac = ac.slice(0, -1);
  x.fillText(ac, 70, 222);
  // Rango
  const e = d.entry, col = e ? TIER_COLOR[e.tier] || '#c8aa6e' : '#3a4656';
  hexagon(x, 118, 318, 50, col, e ? (APEX_T.includes(e.tier) ? e.tier[0] : e.rank) : '');
  x.textAlign = 'left'; x.fillStyle = '#f0e6d2'; x.font = '700 42px Georgia, serif'; x.fillText(e ? tierName(e) : 'Sin clasificar', 190, 316);
  x.fillStyle = '#c8aa6e'; x.font = '600 26px sans-serif';
  x.fillText(e ? `${e.leaguePoints} LP · ${e.wins}V ${e.losses}D` : `Sin rango en ${d.modeName}`, 190, 354);
  if (e) {
    x.fillStyle = 'rgba(255,255,255,.12)'; x.fillRect(70, 392, maxW, 8);
    x.fillStyle = '#c8aa6e'; x.fillRect(70, 392, (maxW * (APEX_T.includes(e.tier) ? 100 : e.leaguePoints)) / 100, 8);
  }
  // Cifras
  const stats = [[d.games ? `${pct(d.wins, d.games)}%` : '–', 'Winrate'], [String(d.games), 'Partidas'], [d.kda || '–', 'KDA medio'], [String(d.bestStreak || 0), 'Mejor racha']];
  const cw = maxW / stats.length;
  stats.forEach(([v, l], i) => {
    const sx = 70 + i * cw;
    x.fillStyle = '#f0e6d2'; x.font = '700 46px Georgia, serif'; x.fillText(v, sx, 478);
    x.fillStyle = '#8f9aa8'; x.font = '19px sans-serif'; x.fillText(l, sx, 508);
  });
  x.fillStyle = 'rgba(200,170,110,.35)'; x.fillRect(70, 540, maxW, 1);
  x.fillStyle = '#c8aa6e'; x.font = '600 22px sans-serif';
  const fav = [d.champ ? `${d.champ} · ${d.champGames} partidas` : null, d.role].filter(Boolean).join('  ·  ');
  x.fillText(fav || 'Sin partidas esta temporada', 70, 576);
  x.fillStyle = '#8f9aa8'; x.font = '18px sans-serif'; x.textAlign = 'right';
  x.fillText(`${location.host} · ${new Date().toLocaleDateString('es-ES', { day: '2-digit', month: 'long', year: 'numeric' })}`, art ? px - 24 : W - 70, 576);
  const slug = nick(d.account).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'jugador';
  return finish(c, `kbt-${slug}.png`, `KBT · ${d.nick}`);
}

/* ---------- Imagen para compartir (canvas, sin librerías) ---------- */
export async function shareImage(podium, modeName, ranking, modeEntry) {
  const W = 1200, H = 675;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d');
  const bg = x.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#010a13'); bg.addColorStop(1, '#0c1b2e');
  x.fillStyle = bg; x.fillRect(0, 0, W, H);
  const g1 = x.createRadialGradient(W * 0.2, 0, 0, W * 0.2, 0, 600); g1.addColorStop(0, 'rgba(25,240,224,.16)'); g1.addColorStop(1, 'transparent');
  x.fillStyle = g1; x.fillRect(0, 0, W, H);
  const g2 = x.createRadialGradient(W * 0.9, H * 0.2, 0, W * 0.9, H * 0.2, 560); g2.addColorStop(0, 'rgba(200,170,110,.18)'); g2.addColorStop(1, 'transparent');
  x.fillStyle = g2; x.fillRect(0, 0, W, H);
  x.strokeStyle = '#c8aa6e'; x.lineWidth = 3; x.strokeRect(18, 18, W - 36, H - 36);
  x.strokeStyle = 'rgba(200,170,110,.35)'; x.lineWidth = 1; x.strokeRect(30, 30, W - 60, H - 60);
  x.textAlign = 'left'; x.fillStyle = '#f0e6d2'; x.font = '700 78px Georgia, serif'; x.fillText('KBT', 70, 130);
  x.fillStyle = '#c8aa6e'; x.font = '28px Georgia, serif'; x.fillText(`Podio · ${modeName}`, 70, 172);
  x.fillStyle = '#8f9aa8'; x.font = '20px sans-serif'; x.textAlign = 'right';
  x.fillText(new Date().toLocaleDateString('es-ES', { day: '2-digit', month: 'long', year: 'numeric' }), W - 70, 120);
  const order = podium.length === 3 ? [podium[1], podium[0], podium[2]] : podium; // 2º, 1º, 3º
  const colW = 330, gap = 40, total = order.length * colW + (order.length - 1) * gap, sx = (W - total) / 2;
  order.forEach((p, i) => {
    const e = modeEntry(p), place = ranking.indexOf(p) + 1, first = place === 1;
    const px = sx + i * (colW + gap), top = first ? 215 : 255, h = first ? 380 : 340;
    x.fillStyle = first ? 'rgba(200,170,110,.14)' : 'rgba(9,20,40,.85)'; x.fillRect(px, top, colW, h);
    x.strokeStyle = first ? '#c8aa6e' : 'rgba(200,170,110,.45)'; x.lineWidth = first ? 2.5 : 1.5; x.strokeRect(px, top, colW, h);
    x.textAlign = 'left'; x.fillStyle = '#c8aa6e'; x.font = '700 64px Georgia, serif'; x.fillText(String(place), px + 22, top + 74);
    const col = e ? TIER_COLOR[e.tier] || '#c8aa6e' : '#3a4656', cx = px + colW - 62, cy = top + 62, r = 40;
    x.beginPath(); for (let k = 0; k < 6; k++) { const a = (Math.PI / 3) * k - Math.PI / 2; x.lineTo(cx + r * Math.cos(a), cy + r * Math.sin(a)); } x.closePath();
    x.fillStyle = '#091428'; x.fill(); x.strokeStyle = col; x.lineWidth = 4; x.stroke();
    if (e) { x.fillStyle = col; x.font = '700 28px Georgia, serif'; x.textAlign = 'center'; x.fillText(['MASTER', 'GRANDMASTER', 'CHALLENGER'].includes(e.tier) ? e.tier[0] : e.rank, cx, cy + 10); }
    x.textAlign = 'left'; x.fillStyle = '#f0e6d2'; x.font = '700 38px Georgia, serif';
    let nm = nick(p.name); while (x.measureText(nm).width > colW - 44 && nm.length > 3) nm = nm.slice(0, -1); x.fillText(nm, px + 22, top + h - 150);
    x.fillStyle = '#c8aa6e'; x.font = '600 26px sans-serif'; x.fillText(e ? `${tierName(e)} · ${e.leaguePoints} LP` : 'Sin clasificar', px + 22, top + h - 108);
    const w = e ? e.wins : 0, l = e ? e.losses : 0;
    x.fillStyle = '#8f9aa8'; x.font = '22px sans-serif'; x.fillText(`${w + l} partidas · ${pct(w, w + l)}% winrate`, px + 22, top + h - 68);
    x.fillStyle = 'rgba(255,255,255,.12)'; x.fillRect(px + 22, top + h - 44, colW - 44, 6);
    x.fillStyle = '#c8aa6e'; x.fillRect(px + 22, top + h - 44, ((colW - 44) * (e ? (['MASTER', 'GRANDMASTER', 'CHALLENGER'].includes(e.tier) ? 100 : e.leaguePoints) : 0)) / 100, 6);
  });
  x.textAlign = 'center'; x.fillStyle = '#8f9aa8'; x.font = '18px sans-serif'; x.fillText(location.host, W / 2, H - 46);
  return finish(c, 'kbt-podio.png', 'KBT · Podio');
}

/* ---------- Resumen de la season de un jugador ---------- */
// d: { nick, games, wins, kda, champ, champGames, bestStreak, hour, duo, duoGames, duoWr }
export async function shareSummary(d) {
  const W = 1200, H = 630;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d');
  const art = d.champ ? await loadImg(`https://ddragon.leagueoflegends.com/cdn/img/champion/loading/${d.champ}_0.jpg`) : null;
  backdrop(x, W, H);
  const px = W - 60 - 300, py = 60, pw = 300, ph = H - 120;
  if (art) {
    const sc = Math.max(pw / art.width, ph / art.height), sw = pw / sc, sh = ph / sc;
    x.save(); x.beginPath(); x.rect(px, py, pw, ph); x.clip();
    x.drawImage(art, (art.width - sw) / 2, 0, sw, sh, px, py, pw, ph);
    const gg = x.createLinearGradient(px, 0, px + pw * 0.6, 0); gg.addColorStop(0, 'rgba(1,10,19,.96)'); gg.addColorStop(1, 'rgba(1,10,19,0)');
    x.fillStyle = gg; x.fillRect(px, py, pw, ph);
    x.restore();
    x.strokeStyle = '#c8aa6e'; x.lineWidth = 2; x.strokeRect(px, py, pw, ph);
  }
  const maxW = (art ? px - 30 : W - 70) - 70;
  x.textAlign = 'left';
  x.fillStyle = '#c8aa6e'; x.font = '700 30px Georgia, serif'; x.fillText('KBT', 70, 100);
  x.fillStyle = '#8f9aa8'; x.font = '20px sans-serif'; x.fillText('Resumen de la season', 150, 98);
  x.fillStyle = '#f0e6d2'; x.font = '700 70px Georgia, serif';
  let nm = d.nick; while (x.measureText(nm).width > maxW && nm.length > 3) nm = nm.slice(0, -1);
  x.fillText(nm, 70, 182);
  x.fillStyle = '#c8aa6e'; x.font = '600 26px sans-serif';
  x.fillText(`${d.games} partidas · ${d.games ? pct(d.wins, d.games) : 0}% de victorias · KDA ${d.kda}`, 70, 228);
  const cells = [
    ['Campeón estrella', d.champ || '–', d.champ ? `${d.champGames} partidas` : ''],
    ['Mejor racha', String(d.bestStreak || 0), 'victorias seguidas'],
    ['Hora favorita', d.hour ? d.hour.slice(0, 5) : '–', d.hour || ''],
    ['Dúo favorito', d.duo || '–', d.duo ? `${d.duoGames} partidas · ${d.duoWr}%` : ''],
  ];
  const cw = maxW / 2;
  cells.forEach(([k, v, s], i) => {
    const cx = 70 + (i % 2) * cw, cy = 300 + Math.floor(i / 2) * 140;
    x.fillStyle = 'rgba(200,170,110,.35)'; x.fillRect(cx, cy - 36, cw - 24, 1);
    x.fillStyle = '#8f9aa8'; x.font = '19px sans-serif'; x.fillText(k, cx, cy - 8);
    x.fillStyle = '#f0e6d2'; x.font = '700 44px Georgia, serif';
    let t = v; while (x.measureText(t).width > cw - 30 && t.length > 3) t = t.slice(0, -1);
    x.fillText(t, cx, cy + 40);
    x.fillStyle = '#c8aa6e'; x.font = '20px sans-serif'; x.fillText(s, cx, cy + 70);
  });
  x.fillStyle = '#8f9aa8'; x.font = '18px sans-serif'; x.textAlign = 'right';
  x.fillText(`${location.host} · ${new Date().toLocaleDateString('es-ES', { day: '2-digit', month: 'long', year: 'numeric' })}`, art ? px - 24 : W - 70, 590);
  const slug = String(d.nick).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'jugador';
  return finish(c, `kbt-resumen-${slug}.png`, `KBT · Resumen de ${d.nick}`);
}
