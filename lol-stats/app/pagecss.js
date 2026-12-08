// Estilos propios de la página principal (se cargan junto con la página)
export const PAGE_CSS = `
/* Celda de jugador: nombre y etiqueta arriba, botón de cuenta debajo (así la fila no se alarga al ver la secundaria) */
.c-who .wbox{display:flex;flex-direction:column;align-items:flex-start;gap:5px;min-width:0}
.c-who .wline{display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0}
.c-who .wsub{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.who .wsub .altsw{margin-left:0}
/* Roles y Objetivos suben a la barra cuando caben */
@media (min-width:1480px){.nav .links a.wide{display:inline-block}.nav .links a{padding:8px 6px}.moremenu a.wide{display:none}}
/* La barra superior sigue el mismo ancho que el contenido */
@media (min-width:1400px){.nav{padding-inline:max(24px,calc((100vw - 1480px)/2 + 28px))}}
@media (min-width:1700px){.nav{padding-inline:max(24px,calc((100vw - 1600px)/2 + 28px))}}
/* Clasificación con más aire cuando hay sitio */
@media (min-width:1400px){
  .rank th,.rank td{padding:13px 12px}
  .rank .pos{width:44px}
  .rank .wr i{width:56px}
  .rank .form{gap:4px}.rank .form i{width:9px;height:9px}
  .rank .dist{font-size:.9rem}
}
/* Texto largo en dos columnas para no dejar medio bloque vacío */
@media (min-width:1100px){.about{max-width:none;columns:2;column-gap:56px}.about p{break-inside:avoid}}
/* En pantallas anchas la página se extiende por los dos lados a la vez */
@media (min-width:1400px){main#top{max-width:1480px}}
@media (min-width:1700px){main#top{max-width:1600px}}

.rails{position:fixed;inset:0;pointer-events:none;z-index:0}
.rail{position:absolute;top:0;bottom:0;width:1px;--ex:clamp(12px,1.6vw,32px);
  background:linear-gradient(to bottom,transparent,rgba(200,170,110,.34) 14%,rgba(200,170,110,.34) 86%,transparent)}
.rail.l{left:var(--ex)}
.rail.r{right:var(--ex)}
/* rombos repartidos a lo largo de la línea */
.rail::before{content:"";position:absolute;top:0;bottom:0;left:-6px;width:13px;
  background:var(--gold,#c8aa6e);opacity:.6;
  -webkit-mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='13' height='260'%3E%3Cpath d='M6.5 124.5l5 5-5 5-5-5z'/%3E%3C/svg%3E") repeat-y center top/13px 260px,linear-gradient(to bottom,transparent,#000 14%,#000 86%,transparent);
  -webkit-mask-composite:source-in;
  mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='13' height='260'%3E%3Cpath d='M6.5 124.5l5 5-5 5-5-5z'/%3E%3C/svg%3E") repeat-y center top/13px 260px,linear-gradient(to bottom,transparent,#000 14%,#000 86%,transparent);
  mask-composite:intersect}
/* segunda línea fina, hacia dentro, a modo de marco doble */
.rail::after{content:"";position:absolute;top:9%;bottom:9%;width:1px;background:linear-gradient(to bottom,transparent,rgba(200,170,110,.16) 20%,rgba(200,170,110,.16) 80%,transparent)}
.rail.l::after{left:11px}
.rail.r::after{right:11px}
/* tramo recorrido: crece con el scroll (solo transform, sin repintar) */
.rail .fill{position:absolute;left:-1px;top:0;bottom:0;width:3px;transform-origin:top;transform:scaleY(var(--sp,0));
  background:linear-gradient(to bottom,transparent,var(--gold,#c8aa6e));opacity:.75;will-change:transform}
.rail .gem{position:absolute;left:-4px;top:0;width:9px;height:9px;margin-top:-5px;background:var(--gold,#c8aa6e);
  box-shadow:0 0 10px var(--gold,#c8aa6e);transform:translateY(calc(var(--sp,0)*(100vh - 9px))) rotate(45deg);will-change:transform}
@media (max-width:1300px){.rails{display:none}}
/* Cabecera de la historia: texto a la izquierda, vídeo a la derecha (alineado con la tercera columna de abajo) */
.story .story-hero.kh{display:grid;grid-template-columns:minmax(0,760px) auto;justify-content:space-between;column-gap:32px;max-width:none;width:100%}
.story .story-hero.kh>:not(.kvid){grid-column:1}
.kvid{grid-column:2;grid-row:1 / span 3;align-self:center;justify-self:end;position:relative;display:block;width:120px;aspect-ratio:9/16;padding:0;overflow:hidden;cursor:pointer;color:#fff;font:inherit;text-align:left;background:#05101c;
  border:1px solid rgba(200,170,110,.55);box-shadow:0 12px 34px rgba(0,0,0,.45);transition:border-color .15s,box-shadow .15s,transform .15s}
.kvid:hover{border-color:var(--gold,#c8aa6e);box-shadow:0 14px 40px rgba(0,0,0,.55),0 0 0 1px rgba(200,170,110,.25);transform:translateY(-2px)}
.kvid:focus-visible{outline:2px solid var(--gold,#c8aa6e);outline-offset:3px}
.kvid video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;pointer-events:none}
.kvid::after{content:"";position:absolute;inset:0;background:linear-gradient(to top,rgba(2,9,18,.92) 0,rgba(2,9,18,.35) 40%,transparent 64%)}
.kvid-play{position:absolute;z-index:1;left:50%;top:44%;width:40px;height:40px;margin:-20px 0 0 -20px;border-radius:50%;background:rgba(2,9,18,.72);border:1px solid var(--gold,#c8aa6e);transition:transform .15s}
.kvid-play::after{content:"";position:absolute;left:15px;top:11px;border-left:12px solid var(--gold,#c8aa6e);border-top:8px solid transparent;border-bottom:8px solid transparent}
.kvid:hover .kvid-play{transform:scale(1.1)}
.kvid-len{position:absolute;z-index:1;right:6px;top:6px;padding:1px 5px;font-size:11px;font-weight:600;color:#fff;background:rgba(2,9,18,.78)}
.kvid-tx{position:absolute;z-index:1;left:10px;right:10px;bottom:9px;display:flex;flex-direction:column;gap:2px}
.kvid-tx strong{font-size:14px;line-height:1.15}
.kvid-tx small{font-size:11px;opacity:.75}
.mbrs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:20px}
.mbr{display:grid;grid-template-columns:120px minmax(0,1fr);gap:16px;align-items:center;padding:12px;text-align:left;color:inherit;font:inherit;background:transparent;border:1px solid rgba(200,170,110,.3);transition:border-color .15s,transform .15s}
button.mbr{cursor:pointer}
button.mbr:hover{border-color:var(--gold,#c8aa6e);transform:translateY(-2px)}
button.mbr:hover .kvid-play{transform:scale(1.1)}
button.mbr:focus-visible{outline:2px solid var(--gold,#c8aa6e);outline-offset:3px}
.mbr-th{position:relative;display:block;aspect-ratio:9/16;overflow:hidden;background:#05101c;border:1px solid rgba(200,170,110,.5)}
.mbr-th img,.mbr-th video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.mbr-th video{opacity:0;transition:opacity .2s;pointer-events:none}
.mbr-th video.ok{opacity:1}
.mbr-tx{display:flex;flex-direction:column;gap:6px;min-width:0}
.mbr-tx strong{font-size:22px;line-height:1.1;overflow-wrap:anywhere}
.mbr-rk{display:flex;align-items:center;gap:8px;font-size:14px}
.mbr-tx small{opacity:.7;font-size:13px}
.mbr-tx em{margin-top:6px;font-style:normal;font-size:13px;color:var(--gold,#c8aa6e)}
@media (max-width:1000px){.mbrs{grid-template-columns:minmax(0,1fr)}}
.ptag{display:inline-flex;align-items:center;flex:none;height:18px;padding:0 7px;margin-left:8px;vertical-align:middle;font-size:11px;font-weight:700;line-height:1;letter-spacing:.05em;white-space:nowrap;box-shadow:0 0 0 1px rgba(255,255,255,.3),0 0 0 2px rgba(0,0,0,.35)}
[data-theme="light"] .ptag{box-shadow:0 0 0 1px rgba(0,0,0,.4)}
.ico-btn.mebtn.on{color:#0b1220}
.ico-btn.mebtn.on svg{stroke-width:2.4}
.kvmodal .mbox{position:relative;width:min(400px,94vw);max-height:92vh;overflow:auto;padding:24px 22px 22px;background:#06101f;color:#e8dcc4;border:1px solid rgba(200,170,110,.55);box-shadow:0 20px 60px rgba(0,0,0,.6)}
.kvmodal .mbox h3{margin:0 40px 6px 0;font-size:22px;line-height:1.15}
.kvmodal .mbox p{margin:0 0 14px;font-size:13px;opacity:.75}
.mtabs{display:flex;gap:6px;margin:12px 0 14px}
.mtabs button{flex:1;min-width:0}
.mf{display:flex;flex-direction:column;gap:12px}
.mf label{display:flex;flex-direction:column;gap:5px;font-size:12px;opacity:.9}
.mf input[type=text],.mf input[type=password]{width:100%;box-sizing:border-box}
.mnote{font-size:12px;opacity:.7}
.merr{padding:8px 10px;font-size:13px;color:#ff8a93;background:rgba(255,70,85,.1);border:1px solid rgba(255,70,85,.4)}
.mok{padding:8px 10px;font-size:13px;color:#7fe3c0;background:rgba(25,240,224,.08);border:1px solid rgba(25,240,224,.35)}
.mprev{display:flex;align-items:center;min-height:44px;padding:0 14px;font-size:17px;background:rgba(255,255,255,.03);border:1px solid rgba(200,170,110,.3)}
.mcol{display:flex;flex-direction:column;gap:6px;font-size:12px}
.msw{display:flex;flex-wrap:wrap;align-items:center;gap:6px}
.msw button{width:24px;height:24px;min-width:0;padding:0;border-radius:50%;border:2px solid rgba(255,255,255,.18)}
.msw button.on{border-color:#fff;box-shadow:0 0 0 2px rgba(0,0,0,.5)}
.msw input[type=color]{width:34px;height:28px;padding:0;border:1px solid rgba(255,255,255,.25);background:none;cursor:pointer}
.mfrow{display:flex;gap:8px}
.mfrow button{flex:1}
.mout{align-self:flex-start;background:none;border:0;text-decoration:underline;opacity:.7;cursor:pointer;padding:4px 0}
.mcode{font-size:16px;letter-spacing:.12em;color:var(--gold,#c8aa6e)}
@media (max-width:900px){.story .story-hero.kh{grid-template-columns:minmax(0,1fr)}.kvid{grid-column:1;grid-row:auto;justify-self:start;margin-top:20px}}
.kvmodal{position:fixed;inset:0;z-index:2000;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(1,6,12,.88)}
.kvbox{position:relative;height:min(84vh,780px);aspect-ratio:9/16;max-width:94vw;background:#000;border:1px solid rgba(200,170,110,.55);box-shadow:0 20px 60px rgba(0,0,0,.6)}
.kvbox video{width:100%;height:100%;object-fit:contain;display:block}
.kvclose{position:absolute;right:10px;top:10px;z-index:1;width:34px;height:34px;padding:0;border-radius:50%;cursor:pointer;background:rgba(2,9,18,.72);border:1px solid var(--gold,#c8aa6e)}
.kvclose::before,.kvclose::after{content:"";position:absolute;left:50%;top:50%;width:14px;height:2px;margin:-1px 0 0 -7px;background:#fff;border-radius:1px}
.kvclose::before{transform:rotate(45deg)}
.kvclose::after{transform:rotate(-45deg)}
.kvclose:hover{border-color:#fff}
.kvclose:focus-visible{outline:2px solid var(--gold,#c8aa6e);outline-offset:2px}

/* ===== Accesibilidad ===== */
.sr{position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0}
.skip{position:fixed;left:12px;top:-70px;z-index:300;padding:10px 16px;background:var(--gold);color:#1a1405;font-weight:600;text-decoration:none;border-radius:2px;transition:top .15s}
.skip:focus{top:12px}
[data-theme="light"] .skip{background:#ebd18a;color:#2a1f04}
a:focus-visible,summary:focus-visible,[tabindex]:focus-visible,.plink:focus-visible{outline:2px solid var(--cyan);outline-offset:2px}
main#top:focus,.mbox:focus,.kvbox:focus{outline:none}

/* ===== Estados vacíos y carga diferida ===== */
.empty2{display:flex;flex-direction:column;align-items:center;text-align:center;gap:6px;padding:34px 20px}
.empty2 i{width:9px;height:9px;background:var(--gold);transform:rotate(45deg);margin-bottom:8px;opacity:.85}
.empty2 b{font-family:var(--head);font-weight:400;font-size:1.08rem;color:var(--gold-hi)}
.empty2 p{margin:0;max-width:54ch;color:var(--muted);font-size:.92rem;line-height:1.5}
.empty2 .mini{margin:10px 0 0}
.card .empty2,.cards .empty2{padding:20px 14px}
.defer{border:1px dashed var(--goldline);opacity:.3}
@media (prefers-reduced-motion:no-preference){.defer{animation:deferp 1.4s ease-in-out infinite alternate}@keyframes deferp{to{opacity:.6}}}

/* ===== Gráfica de LP ===== */
.lp-ctl{display:flex;flex-wrap:wrap;gap:10px 14px;align-items:center;margin:0 0 12px}
.lp-ctl .altsw{margin-left:0}
.lp-ctl .altsw button{padding:5px 12px;font-size:.78rem}
.lp-promo rect{filter:drop-shadow(0 0 3px rgba(240,230,210,.5))}
.lp-key{display:inline-flex;align-items:center;gap:9px;font-size:.84rem;color:var(--muted);padding:3px 6px}
.lp-key u{display:inline-block;width:9px;height:9px;background:var(--gold-hi);border:2px solid var(--gold);transform:rotate(45deg);text-decoration:none}
.chartbox svg{overflow:hidden;min-width:0}

/* ===== Mapa de duos ===== */
.duoview{margin-left:0}
.duomap .wrap{padding:6px 8px;position:relative}
.dm td,.dm thead th{position:relative}
table.dm{border-collapse:separate;border-spacing:4px;width:100%;table-layout:fixed;min-width:600px}
.dm th{font-weight:600;font-size:.8rem;color:var(--gold-hi);background:none;border:0;text-align:center;padding:6px 2px;overflow:hidden;text-overflow:ellipsis}
.dm tbody th{text-align:left;padding-left:8px;position:sticky;left:0;z-index:1;background:var(--navy,#091428);width:104px}
.dm thead th:first-child{width:104px}
.dm td{text-align:center;padding:6px 2px;border:1px solid var(--line);height:56px;vertical-align:middle}
.dm td b{display:block;font-size:.98rem;font-variant-numeric:tabular-nums}
.dm td small{display:block;color:var(--muted);font-size:.72rem}
.dm .dm-self{background:repeating-linear-gradient(135deg,transparent 0 6px,rgba(200,170,110,.1) 6px 7px);border-color:transparent}
.dm .dm-none{border-style:dashed}
.dm td.best{outline:2px solid var(--gold);outline-offset:-2px}
.dm-leg{display:flex;flex-wrap:wrap;gap:8px 20px;margin:12px 2px 0;color:var(--muted);font-size:.84rem;align-items:center}
.dm-leg i{display:inline-block;width:12px;height:12px;margin-right:7px;vertical-align:-1px}
.dm-leg i.g{background:rgba(10,200,185,.4)}.dm-leg i.r{background:rgba(232,64,87,.4)}.dm-leg i.b{border:2px solid var(--gold)}
[data-theme="light"] .dm tbody th{background:var(--navy,#fbf8f1)}
@media(max-width:700px){table.dm{min-width:640px}.dm td{height:50px}.dm th{font-size:.72rem}.dm tbody th{width:84px}.dm thead th:first-child{width:84px}}

/* ===== Ficha: compartir ===== */
.shrow{display:flex;align-items:center;flex-wrap:wrap;gap:10px;margin-top:10px;font-size:.85rem}
.shrow .mini{margin-left:0}

/* ===== Pestaña oculta: el fondo animado se detiene ===== */
html.bg-paused .aurora::before,html.bg-paused .aurora::after,html.bg-paused .aurora *,html.bg-paused .rails *,html.bg-paused .rails *::before,html.bg-paused .rails *::after{animation-play-state:paused!important}
.cm-zero{display:flex;flex-direction:column;align-items:center;gap:2px;padding:14px 8px;text-align:center;color:var(--muted);font-size:.85rem;list-style:none}
.cm-zero b{color:var(--gold-hi);font-weight:600}

.combos .lp-ctl{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;margin-bottom:12px}
.combo-cols{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;align-items:start}
.combo-cols section{min-width:0}
.combo-h.gold{color:#c8aa6e}
.combo-cols .combo{padding:10px 12px;gap:8px 12px}
.combo-cols .combo-ch{gap:6px}
.combo-cols .combo-ch li{width:54px}
.combo-cols .combo-ch img{width:42px;height:42px}
.combo-cols .combo-st{margin-left:auto}
.combo-cols .combo-st strong{font-size:1.3rem}
@media(max-width:1100px){.combo-cols{grid-template-columns:1fr}}
.combo-none{display:flex;gap:10px;align-items:center;min-height:62px;border-style:dashed}
.combo-none b{font-size:.68rem;letter-spacing:.06em;text-transform:uppercase;color:#19f0e0;min-width:58px}
.combo-none span{font-size:.8rem;color:#a09b8c}
.combo-duel{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:14px}
.combo-duel>div{min-width:0}
.combo-h{margin:0 0 6px;font-size:.78rem;letter-spacing:.1em;text-transform:uppercase;font-weight:600;color:#19f0e0}
.combo-h.bad{color:#ff4655}
.combo-one{margin:0;padding:12px 14px;border:1px dashed rgba(200,170,110,.3)}
@media(max-width:760px){.combo-duel{grid-template-columns:1fr}}
.combos .note{font-size:.82rem;color:#a09b8c}
.combo-list{list-style:none;margin:0;padding:0;display:grid;gap:8px}
.combo{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px 18px;padding:12px 14px;background:var(--panel,#0e1a24);border:1px solid rgba(200,170,110,.22)}
.combo-ch{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:10px}
.combo-ch li{display:grid;justify-items:center;gap:2px;width:64px;min-width:0}
.combo-ch img{width:48px;height:48px;border:1px solid rgba(200,170,110,.45);background:#0a1118}
.combo-ch b{font-size:.68rem;letter-spacing:.06em;text-transform:uppercase;color:#19f0e0;font-weight:600}
.combo-ch small{font-size:.7rem;color:#a09b8c;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.combo-st{display:grid;justify-items:end;gap:2px;margin-left:auto;text-align:right}
.combo-st strong{font-size:1.5rem;color:#c8aa6e;line-height:1}
.combo.t-good{border-color:#19f0e0;box-shadow:inset 3px 0 0 #19f0e0}
.combo.t-bad{border-color:#ff4655;box-shadow:inset 3px 0 0 #ff4655}
.combo.t-n{border-color:#c8aa6e;box-shadow:inset 3px 0 0 #c8aa6e}
.combo.t-good .combo-st strong{color:#19f0e0}
.combo.t-bad .combo-st strong{color:#ff4655}
.combo-st span{font-size:.78rem;color:#a09b8c}
@media(max-width:560px){.combo-ch li{width:56px}.combo-ch img{width:42px;height:42px}.combo-st{justify-items:start;text-align:left;margin-left:0}}
@media(max-width:860px){.rank .c-r5{grid-column:1/-1}}
.seg button{white-space:nowrap}
@media(max-width:560px){.nav .seg button{padding:9px 5px;font-size:.8rem}}
`;
