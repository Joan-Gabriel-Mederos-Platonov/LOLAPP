'use client';
import { useEffect, useRef, useState } from 'react';
import { TIER_ES } from '@/lib/queues';

export const TIER_COLOR = {
  IRON: '#7b7468', BRONZE: '#b0703f', SILVER: '#9fabb8', GOLD: '#c8aa6e', PLATINUM: '#3fb0a8',
  EMERALD: '#2fb36a', DIAMOND: '#6a82ea', MASTER: '#b36ae0', GRANDMASTER: '#e0525c', CHALLENGER: '#f5d36b',
};
export const APEX = ['MASTER', 'GRANDMASTER', 'CHALLENGER'];
export const nick = (n) => n.split('#')[0].replace(/^KBT\s+/i, '').trim();
export const pct = (w, g) => (g ? Math.round((w / g) * 100) : 0);
export const entry = (p, type) => p.ranks.find((r) => r.queueType === type);
export const tierName = (e) => (APEX.includes(e.tier) ? TIER_ES[e.tier] : `${TIER_ES[e.tier] || e.tier} ${e.rank}`);
export const iconUrl = (ver, c) => `https://ddragon.leagueoflegends.com/cdn/${ver}/img/champion/${c}.png`;
export const hide = (e) => (e.currentTarget.style.visibility = 'hidden');

export function Emblem({ e, size = 54 }) {
  if (!e) return <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true"><polygon points="32,3 58,18 58,46 32,61 6,46 6,18" fill="#091428" stroke="#3a4656" strokeWidth="3" /></svg>;
  const c = TIER_COLOR[e.tier] || '#c8aa6e';
  const label = APEX.includes(e.tier) ? e.tier[0] : e.rank;
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label={tierName(e)}>
      <polygon points="32,3 58,18 58,46 32,61 6,46 6,18" fill="#091428" stroke={c} strokeWidth="3" />
      <polygon points="32,12 50,22 50,42 32,52 14,42 14,22" fill={c} fillOpacity=".16" stroke={c} strokeOpacity=".7" strokeWidth="1" />
      <text x="32" y="38.5" textAnchor="middle" fontSize={label.length > 2 ? 15 : 19} fill={c} fontFamily="Georgia, serif" fontWeight="700">{label}</text>
    </svg>
  );
}

// Foto de perfil elegida por cada miembro: «c:Campeón» (icono de un campeón) o «u:data:image/...» (imagen subida).
let AVS = {};
export const setAvatars = (profs) => { AVS = profs || {}; };
export const avatarOf = (pid) => (pid != null && AVS[pid]?.a) || '';
export const avatarBig = (pid) => { const o = pid != null ? AVS[pid] : null; return o?.v && o.a?.startsWith('u:') ? `/api/avatar?id=${pid}&v=${o.v}` : ''; };
export function avatarSrc(a, ver) {
  if (!a) return '';
  if (a.startsWith('c:')) return iconUrl(ver, a.slice(2));
  if (a.startsWith('u:')) return a.slice(2);
  return '';
}
// Liga de cada miembro (Solo/Dúo; si no tiene, Flex) para dibujar el marco de su burbuja, como los bordes de perfil del juego
let TIERS = {};
const QT_ORDER = ['RANKED_SOLO_5x5', 'RANKED_FLEX_SR', 'RANKED_PREMADE_5x5'];
export const setTiers = (players) => {
  const t = {};
  for (const p of players || []) {
    for (const acc of [p, p.alt]) {
      if (!acc) continue;
      const e = QT_ORDER.map((q) => (acc.ranks || []).find((r) => r.queueType === q)).find(Boolean);
      if (e?.tier && !t[p.id]) t[p.id] = e.tier;
    }
  }
  TIERS = t;
};
export function Avatar({ champ, ver, size = 40, color, pid }) {
  const custom = avatarSrc(avatarOf(pid), ver);
  const src = custom || (champ ? iconUrl(ver, champ) : '');
  const tier = pid != null ? TIERS[pid] : null;
  return (
    <span className={tier ? `av fr fr-${tier.toLowerCase()}` : 'av'} style={{ width: size, height: size, '--ring': color || (tier ? TIER_COLOR[tier] : undefined), '--fr': tier ? TIER_COLOR[tier] : undefined }} title={tier ? TIER_ES[tier] : undefined}>
      {src && <img key={src.length + src.slice(-12)} src={src} alt="" loading="lazy" onError={hide} />}
    </span>
  );
}

export function ago(ms) {
  const m = Math.max(0, Math.round(ms / 60000));
  if (m < 1) return 'hace menos de 1 minuto';
  if (m < 60) return `hace ${m} min`;
  const h = Math.floor(m / 60);
  return h < 24 ? `hace ${h} h` : `hace ${Math.floor(h / 24)} d`;
}
export const kdaOf = (k, d, a) => ((k + a) / Math.max(d, 1)).toFixed(2);
export const short = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${Math.round(n / 1e3)}K` : String(n));

export function CountUp({ to }) {
  const ref = useRef(null);
  const [v, setV] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setV(to); return; }
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const t0 = performance.now();
      const step = (t) => { const k = Math.min(1, (t - t0) / 1400); setV(Math.round(to * (1 - Math.pow(1 - k, 3)))); if (k < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    });
    io.observe(el);
    return () => io.disconnect();
  }, [to]);
  return <span ref={ref}>{v.toLocaleString('es-ES')}</span>;
}

export function Wr({ wins, games }) {
  const v = pct(wins, games);
  return <span className="wr"><i><b style={{ width: `${v}%` }} /></i><span>{v}%</span></span>;
}

export function heatStyle(w, g) {
  if (!g) return {};
  const v = (w / g) * 100;
  const a = Math.min(0.42, 0.06 + (Math.abs(v - 50) / 50) * 0.5);
  return { background: v >= 50 ? `rgba(10,200,185,${a})` : `rgba(232,64,87,${a})` };
}
