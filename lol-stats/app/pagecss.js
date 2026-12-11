// Estilos propios de la página principal (se cargan junto con la página)
export const PAGE_CSS = `
/* Celda de jugador: nombre y etiqueta arriba, botón de cuenta debajo (así la fila no se alarga al ver la secundaria) */
.c-who .wbox{display:flex;flex-direction:column;align-items:flex-start;gap:5px;min-width:0}
.c-who .wline{display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0}
.c-who .wsub{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.who .wsub .altsw{margin-left:0}
/* Roles y Objetivos suben a la barra cuando caben */
@media (min-width:1700px){.nav .links a.wide{display:inline-block}.nav .links a{padding:8px 6px}.moremenu a.wide{display:none}}
/* La barra superior sigue el mismo ancho que el contenido */
@media (min-width:1400px){.nav{padding-inline:max(24px,calc((100vw - 1480px)/2 + 28px))}}
@media (min-width:1700px){.nav{padding-inline:max(24px,calc((100vw - 1780px)/2 + 28px))}}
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

/* ---------- Secciones nuevas (insights.js) ---------- */
.ix-box{border:1px solid var(--goldline);background:rgba(9,20,40,.8);padding:16px 18px;min-width:0}
.ix-hint{margin:0 0 12px;font-size:.88rem;color:var(--muted)}
.ix-chips{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:14px}
.ix-chips button{padding:5px 12px;font-size:.84rem;border:1px solid var(--goldline);background:transparent;color:var(--muted);border-radius:0;cursor:pointer}
.ix-chips button.on{background:var(--gold);color:#1a1405;font-weight:600;border-color:var(--gold)}
.ix-chips button:not(.on):hover{color:var(--gold-hi);border-color:var(--gold)}
.ix-sumhead{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:14px}
.ix-sumhead>div{display:flex;flex-direction:column;gap:2px;min-width:0}
.ix-big{font-family:var(--head);font-size:1.7rem;color:var(--gold-hi)}
.ix-tiles{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}
.ix-tile{display:flex;flex-direction:column;gap:4px;padding:14px;border:1px solid var(--line);background:rgba(1,10,19,.45);min-width:0}
.ix-tile:hover{border-color:rgba(25,240,224,.45)}
.ix-tile img{width:48px;height:48px;border:1px solid var(--goldline)}
.ix-tile b{font-size:1.1rem;color:var(--gold-hi);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ix-tile .ix-num{font-family:var(--head);font-size:2rem;color:var(--neon-c)}
.ix-tile small,.ix-k{font-size:.78rem;color:var(--muted)}
.ix-k{text-transform:uppercase;letter-spacing:.06em}
.ix-msg{min-height:1.2em;margin:10px 0 0;font-size:.82rem;color:var(--muted)}
.ix-race-ctl{display:flex;align-items:center;gap:12px;margin-bottom:12px}
.ix-race-ctl input{flex:1;min-width:0;accent-color:var(--gold)}
.ix-race-ctl .mini{margin:0;min-width:84px}
.ix-date{min-width:7.5em;text-align:right;font-variant-numeric:tabular-nums;color:var(--gold-hi);font-size:.9rem}
.ix-race{position:relative;overflow:hidden}
.ix-rrow{position:absolute;left:0;right:0;top:0;display:grid;grid-template-columns:minmax(64px,110px) minmax(0,1fr) minmax(86px,130px);gap:10px;align-items:center;transition:transform .8s cubic-bezier(.3,.7,.2,1),opacity .4s;will-change:transform}
.ix-rn{font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ix-rbar{display:block;height:100%;background:rgba(255,255,255,.05)}
.ix-rbar i{display:block;height:100%;background:var(--gold);transition:width .8s cubic-bezier(.3,.7,.2,1)}
.ix-rrow.lead .ix-rbar i{background:linear-gradient(90deg,var(--neon-c),#6ff7ea)}
.ix-rv{font-size:.84rem;color:var(--muted);text-align:right;white-space:nowrap}
.ix-lineup{display:flex;flex-direction:column;gap:8px}
.ix-line{display:grid;grid-template-columns:72px minmax(70px,120px) minmax(0,1fr) auto;gap:12px;align-items:center;padding:10px 12px;border:1px solid var(--line);background:rgba(1,10,19,.45)}
.ix-role{font-size:.78rem;text-transform:uppercase;letter-spacing:.08em;color:var(--gold)}
.ix-who{font-weight:600;color:var(--gold-hi);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ix-pick{display:flex;align-items:center;gap:8px;min-width:0}
.ix-pick img{width:32px;height:32px;border:1px solid var(--goldline)}
.ix-pick small{color:var(--muted);white-space:nowrap}
.ix-lwr{justify-self:end}
.ix-q{padding:12px 0;border-top:1px solid var(--line)}
.ix-q:first-of-type{border-top:0}
.ix-opts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:10px 0 6px}
.ix-opts button{padding:9px 12px;text-align:left;border:1px solid var(--goldline);background:transparent;color:var(--text);border-radius:0;cursor:pointer}
.ix-opts button:not(:disabled):hover{border-color:var(--neon-c);background:rgba(25,240,224,.06)}
.ix-opts button:disabled{cursor:default;opacity:.7}
.ix-opts button.right{opacity:1;border-color:var(--win);background:rgba(10,200,185,.14)}
.ix-opts button.wrong{opacity:1;border-color:var(--loss);background:rgba(232,64,87,.12)}
.ix-score{margin:12px 0 0;font-family:var(--head);font-size:1.3rem;color:var(--gold-hi)}
.ix-grid2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
.ix-panel{padding:14px;border:1px solid var(--line);background:rgba(1,10,19,.45);min-width:0}
.ix-panel h4{margin:0 0 10px;font-size:1.05rem;color:var(--gold-hi)}
.ix-hrow{display:grid;grid-template-columns:minmax(0,9.5em) minmax(0,1fr);gap:10px;align-items:center;padding:4px 0;font-size:.88rem}
.ix-hbar{position:relative;display:block;height:20px;background:rgba(232,64,87,.18)}
.ix-hbar i{position:absolute;left:0;top:0;bottom:0;background:linear-gradient(90deg,var(--neon-c),#6ff7ea);opacity:.85}
.ix-hbar em{position:relative;display:block;padding:0 8px;font-style:normal;line-height:20px;font-variant-numeric:tabular-nums;color:#fff;text-shadow:0 1px 2px rgba(0,0,0,.7)}
.ix-hbar small{opacity:.75}
.ix-tip{margin:14px 0 4px;padding:10px 14px;border-left:3px solid var(--gold);background:rgba(200,170,110,.08)}
.ix-foot{margin:8px 0 0;font-size:.78rem}
.ix-mwrap{overflow-x:auto}
.ix-mtable{width:100%;border-collapse:collapse;font-size:.9rem}
.ix-mtable th{padding:10px 12px;text-align:left;font-weight:500;font-size:.76rem;text-transform:uppercase;letter-spacing:.05em;color:var(--muted);white-space:nowrap}
.ix-mtable td{padding:9px 12px;border-top:1px solid var(--line);white-space:nowrap;font-variant-numeric:tabular-nums}
.ix-up{color:var(--win)}.ix-down{color:var(--loss)}
.ix-champ{width:min(460px,94vw)!important}
.ix-chead{display:flex;gap:14px;align-items:center;margin-bottom:12px}
.ix-chead img{width:64px;height:64px;border:1px solid var(--gold)}
.ix-chead h3{margin:0}.ix-chead p{margin:2px 0 0}
.ix-champ h4{margin:14px 0 6px;font-size:1rem;color:var(--gold-hi)}
.ix-crow{display:grid;grid-template-columns:minmax(0,1fr) auto auto auto;gap:10px;align-items:center;padding:6px 0;border-top:1px solid var(--line);font-size:.9rem}
.ix-cn{display:flex;align-items:center;gap:8px;min-width:0}.ix-cn img{width:26px;height:26px;border:1px solid var(--goldline)}
.champ.pickable{cursor:pointer}
.champ.pickable:focus-visible{outline:2px solid var(--gold);outline-offset:-2px}
@media(max-width:900px){.ix-tiles{grid-template-columns:repeat(2,minmax(0,1fr))}.ix-grid2{grid-template-columns:1fr}}
@media(max-width:560px){.ix-box{padding:12px}.ix-opts{grid-template-columns:1fr}.ix-line{grid-template-columns:62px minmax(0,1fr);row-gap:6px}.ix-line .ix-pick,.ix-line .ix-lwr{grid-column:1/-1;justify-self:start}.ix-rrow{grid-template-columns:62px minmax(0,1fr) 76px;gap:6px}.ix-rv{font-size:.74rem}.ix-date{min-width:5.5em;font-size:.8rem}.ix-hrow{grid-template-columns:minmax(0,7em) minmax(0,1fr)}}
@media(prefers-reduced-motion:reduce){.ix-rrow,.ix-rbar i{transition:none}}
.adm-bad{color:var(--loss)!important}
.adm-meter{height:12px;margin:8px 0;background:rgba(255,255,255,.08);border:1px solid var(--goldline)}
.adm-meter i{display:block;height:100%;background:linear-gradient(90deg,var(--neon-c),#6ff7ea)}
.adm-meter.warn i{background:var(--loss)}
/* Barra superior algo más grande en escritorio */
@media(min-width:861px){
.nav{padding-top:17px;padding-bottom:17px}
.nav .brand{font-size:1.85rem}
.nav .links a{font-size:.94rem;padding:10px 7px}
.nav .seg button{font-size:.98rem;padding:11px 14px}
.nav .cta{padding:10px 16px;font-size:.98rem}
}
.ix-sw{margin:0 0 12px!important}
/* ---------- Apps: ventanas encima de la página (appshell.js) ---------- */
.appsep{display:block;padding:9px 12px 3px;margin-top:4px;border-top:1px solid rgba(200,170,110,.2);font-size:.7rem;letter-spacing:.1em;text-transform:uppercase;color:var(--muted)}
.moremenu .appbtn{display:block;width:100%;padding:9px 12px;text-align:left;background:none;border:0;color:var(--gold-hi);font:inherit;cursor:pointer}
.moremenu .appbtn:hover{background:rgba(200,170,110,.1)}
.app-overlay{align-items:center;backdrop-filter:blur(3px);-webkit-backdrop-filter:blur(3px)}
.app-win{position:relative;display:flex;flex-direction:column;width:min(980px,100%);height:min(88vh,780px);overflow:hidden;padding:24px 26px 22px;background:linear-gradient(180deg,#07142a,#050d1a);color:var(--text);border:1px solid rgba(200,170,110,.6);box-shadow:0 24px 70px rgba(0,0,0,.65),0 0 0 1px rgba(25,240,224,.06) inset;animation:appin .28s cubic-bezier(.2,.8,.2,1)}
.app-win:focus{outline:none}
.app-body{flex:1;min-height:0;overflow:auto;padding-right:4px}
.app-head{margin:0 44px 14px 0;flex:none}
.app-head h3{margin:2px 0 4px;font-family:var(--head);font-size:1.9rem;line-height:1.1;color:var(--gold-hi)}
.app-head p{margin:0;font-size:.9rem;color:var(--muted)}
@keyframes appin{from{opacity:0;transform:translateY(14px) scale(.98)}to{opacity:1;transform:none}}
/* ---------- Ruleta (roulette.js) ---------- */
.rl-machine{position:relative;overflow:hidden;padding:18px;border:1px solid var(--goldline);background:rgba(1,8,18,.7)}
.rl-machine::before{content:"";position:absolute;inset:0;pointer-events:none;border:2px solid transparent;background:repeating-linear-gradient(90deg,var(--gold) 0 10px,transparent 10px 22px) top/100% 2px no-repeat,repeating-linear-gradient(90deg,var(--gold) 0 10px,transparent 10px 22px) bottom/100% 2px no-repeat;opacity:.35}
.rl-machine.on::before{opacity:1;background-image:repeating-linear-gradient(90deg,var(--neon-c) 0 10px,transparent 10px 22px),repeating-linear-gradient(90deg,var(--neon-c) 0 10px,transparent 10px 22px);animation:rlled .5s linear infinite}
.rl-machine.won{border-color:var(--gold);box-shadow:0 0 34px rgba(200,170,110,.22) inset}
@keyframes rlled{to{background-position:22px 0,22px 100%}}
.rl-bg{position:absolute;inset:0;background-size:cover;background-position:center 18%;opacity:0;transition:opacity 1.1s}
.rl-bg.show{opacity:.2}
.rl-bg::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(2,9,18,.35),rgba(2,9,18,.92))}
.rl-machine>*:not(.rl-bg){position:relative}
.rl-intro{margin:0;padding:34px 10px;text-align:center;font-size:1rem;line-height:1.55;color:var(--text)}
.rl-steps{display:flex;flex-wrap:wrap;gap:6px 18px;margin:0 0 16px;padding:0;list-style:none}
.rl-steps li{display:flex;align-items:center;gap:7px;font-size:.78rem;letter-spacing:.06em;text-transform:uppercase;color:var(--muted)}
.rl-steps i{display:grid;place-items:center;width:22px;height:22px;border:1px solid var(--goldline);font-style:normal;font-size:.72rem}
.rl-steps li.cur{color:var(--neon-c)}.rl-steps li.cur i{border-color:var(--neon-c);box-shadow:0 0 10px rgba(25,240,224,.45)}
.rl-steps li.done{color:var(--gold-hi)}.rl-steps li.done i{background:var(--gold);border-color:var(--gold);color:#1a1405}
.rl-grid{display:grid;grid-template-columns:auto minmax(0,1fr);gap:26px;align-items:start}
.rl-hero{position:relative;display:flex;flex-direction:column;align-items:center;gap:16px;padding-right:26px;border-right:1px solid var(--line)}
.rl-build{display:flex;flex-direction:column;gap:20px;min-width:0}
.rl-build h4{margin:0 0 10px;font-size:1.05rem;color:var(--gold-hi)}
.rl-runes{display:flex;flex-wrap:wrap;gap:22px}
.rl-grp{display:flex;flex-direction:column;gap:8px}
.rl-tree{min-height:1.2em;font-size:.76rem;letter-spacing:.06em;text-transform:uppercase;color:var(--gold)}
.rl-row{display:flex;flex-wrap:wrap;gap:12px}
.rl-slot{display:flex;flex-direction:column;align-items:center;gap:6px;max-width:92px}
.rl-g-champ,.rl-g-line{max-width:170px}
.rl-win{position:relative;overflow:hidden;display:flex;align-items:center;justify-content:center;border:1px solid var(--goldline);background:#050d18;box-shadow:inset 0 0 14px rgba(0,0,0,.8)}
.rl-win::after{content:"";position:absolute;inset:0;pointer-events:none;background:linear-gradient(180deg,rgba(0,0,0,.6),transparent 30%,transparent 70%,rgba(0,0,0,.6))}
.rl-win.rl-spin{border-color:var(--neon-c);box-shadow:0 0 20px rgba(25,240,224,.4),inset 0 0 14px rgba(0,0,0,.8)}
.rl-win.rl-done{border-color:var(--gold);animation:rlpop .4s ease-out}
.rl-win.rl-done::after{display:none}
.rl-g-champ .rl-win.rl-done{box-shadow:0 0 26px rgba(200,170,110,.45)}
.rl-payline{position:absolute;left:0;right:0;top:50%;height:1px;background:rgba(25,240,224,.55);z-index:2}
.rl-strip{width:100%;will-change:transform}
.rl-cell{display:flex;align-items:center;justify-content:center;width:100%}
.rl-cell img{width:100%;height:100%;object-fit:cover;display:block}
.rl-linetxt{font-family:var(--head);font-size:1.7rem;color:var(--gold-hi)}
.rl-q{font-family:var(--head);font-size:1.6rem;color:var(--goldline)}
.rl-lab{min-height:2.4em;font-size:.78rem;line-height:1.2;text-align:center;color:var(--text);overflow-wrap:anywhere}
.rl-g-champ .rl-lab{font-family:var(--head);font-size:1.15rem;color:var(--gold-hi)}
.rl-final{margin:18px 0 0;padding:12px 16px;border-left:3px solid var(--gold);background:rgba(200,170,110,.1);font-size:1.05rem}
.rl-sparks{position:absolute;left:50%;top:56px;width:0;height:0;pointer-events:none}
.rl-sparks i{position:absolute;left:-3px;top:-3px;width:6px;height:6px;background:var(--gold);opacity:0;animation:rlspark .9s ease-out forwards}
@keyframes rlspark{0%{opacity:1;transform:rotate(var(--a)) translateX(0)}100%{opacity:0;transform:rotate(var(--a)) translateX(var(--d))}}
@keyframes rlpop{0%{transform:scale(.88)}60%{transform:scale(1.07)}100%{transform:scale(1)}}
@keyframes rlblur{0%{filter:blur(2.5px)}18%{filter:blur(2px)}38%{filter:blur(.8px)}55%,100%{filter:blur(0)}}
.rl-foot{display:flex;flex-wrap:wrap;gap:10px 16px;align-items:center;justify-content:space-between;margin-top:16px}
.rl-foot .ix-chips{margin:0}
.rl-foot .ix-chips button:disabled{opacity:.5;cursor:default}
.rl-btns{display:flex;flex-wrap:wrap;gap:8px}
.rl-btns button{padding:10px 18px;border-radius:0;cursor:pointer}
.rl-btns button:disabled{opacity:.5;cursor:default}
.rl-go{min-width:200px;font-weight:700;letter-spacing:.04em}
.rl-go.pulse{animation:rlpulse 1.6s ease-in-out infinite}
@keyframes rlpulse{0%,100%{box-shadow:0 0 0 0 rgba(200,170,110,.5)}50%{box-shadow:0 0 22px 4px rgba(200,170,110,.45)}}
.rl-msg{flex-basis:100%;margin:0}
@media(max-width:760px){.rl-grid{grid-template-columns:1fr}.rl-hero{flex-direction:row;flex-wrap:wrap;justify-content:center;padding:0 0 16px;border-right:0;border-bottom:1px solid var(--line)}.rl-sparks{top:56px}}
@media(max-width:560px){.app-win{padding:18px 14px 16px;height:92vh}.app-head h3{font-size:1.5rem}.rl-machine{padding:12px}.rl-row{gap:9px}.rl-go{width:100%}.rl-btns{width:100%}.rl-btns button{flex:1}}
@media(prefers-reduced-motion:reduce){.app-win,.rl-win.rl-done,.rl-go.pulse,.rl-machine.on::before{animation:none}}

.pt-grid{display:grid;grid-template-columns:200px 1fr;gap:16px;height:100%}
.pt-nav{display:flex;flex-direction:column;gap:6px;min-height:0;overflow:auto;padding-right:4px}
.pt-item{display:grid;grid-template-columns:auto 1fr;gap:0 10px;align-items:center;text-align:left;padding:9px 11px;background:rgba(200,170,110,.05);border:1px solid rgba(200,170,110,.2);color:var(--text);font:inherit;cursor:pointer}
.pt-item b{font-family:var(--head);font-size:1.15rem;color:var(--gold-hi);grid-row:span 2}
.pt-item span{font-size:.8rem;color:var(--muted)}
.pt-item small{font-size:.74rem;color:var(--muted);opacity:.8}
.pt-item:hover{background:rgba(200,170,110,.1)}
.pt-item.on{border-color:var(--gold-hi);background:rgba(200,170,110,.14)}
.pt-new-badge{font-style:normal;font-size:.7rem;letter-spacing:.08em;text-transform:uppercase;color:#0b0e14;background:var(--gold-hi);padding:1px 6px;justify-self:start}
.pt-detail{min-width:0;min-height:0;display:flex;flex-direction:column}
.pt-top{display:flex;justify-content:space-between;gap:10px;align-items:flex-start;margin-bottom:10px}
.pt-top h4{margin:0;font-family:var(--head);font-size:1.5rem;color:var(--gold-hi)}
.pt-top p{margin:2px 0 0;font-size:.88rem;color:var(--muted)}
.pt-link{white-space:nowrap;padding:6px 11px;border:1px solid rgba(200,170,110,.35);color:var(--gold-hi);text-decoration:none;font-size:.84rem}.pt-link:hover{background:rgba(200,170,110,.12)}
.pt-msg{margin:10px 0;font-size:.9rem;color:var(--muted)}
.pt-err{color:#e8a0a0}
.pt-tabs{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px}
.pt-tabs button{padding:6px 10px;background:none;border:1px solid rgba(200,170,110,.25);color:var(--muted);font:inherit;font-size:.84rem;cursor:pointer}
.pt-tabs button.on{color:var(--gold-hi);border-color:var(--gold-hi);background:rgba(200,170,110,.12)}
.pt-tabs small{opacity:.7}
.pt-search{width:100%;margin-bottom:10px;padding:8px 10px;background:rgba(0,0,0,.25);border:1px solid rgba(200,170,110,.25);color:var(--text);font:inherit}
.pt-list{flex:1;min-height:0;overflow:auto;padding-right:4px;display:flex;flex-direction:column;gap:6px}
.pt-blocks{margin:0 0 6px;padding-left:18px;font-size:.88rem;line-height:1.5}
.pt-ent{border:1px solid rgba(200,170,110,.2);background:rgba(200,170,110,.04)}
.pt-ent-h{display:flex;justify-content:space-between;align-items:center;width:100%;padding:9px 12px;background:none;border:0;color:var(--gold-hi);font:inherit;cursor:pointer}
.pt-ent-h small{color:var(--muted)}
.pt-ent-b{padding:2px 12px 12px;font-size:.88rem}
.pt-note{margin:0 0 8px;color:var(--muted);font-style:italic;line-height:1.45}
.pt-ent-b h5{margin:10px 0 4px;font-size:.88rem;color:var(--gold-hi)}
.pt-ent-b ul{margin:0;padding-left:18px;line-height:1.55}
.pt-k{color:var(--muted)}.pt-old{color:var(--muted)}.pt-arrow{color:var(--gold-hi)}.pt-new{color:var(--text)}
@media(max-width:700px){.pt-grid{grid-template-columns:1fr;height:auto}.pt-nav{flex-direction:row;overflow-x:auto;padding:0 0 6px}.pt-item{min-width:132px}.pt-list{overflow:visible}}

.dr-bar{display:flex;flex-wrap:wrap;gap:8px 16px;margin-bottom:6px}
.dr-lineup{display:flex;flex-direction:column;gap:6px;margin-top:10px}
.dr-row{display:grid;grid-template-columns:62px 110px 1fr auto;gap:10px;align-items:center;padding:8px 12px;border:1px solid rgba(200,170,110,.2);background:rgba(200,170,110,.04)}
.dr-top{border-color:var(--gold-hi);background:rgba(200,170,110,.12)}
.dr-empty{opacity:.7}
.dr-champ{display:flex;align-items:center;gap:10px;min-width:0}
.dr-champ img{width:40px;height:40px;border:1px solid rgba(200,170,110,.5)}
.dr-champ b,.dr-champ small{display:block}
.dr-champ small,.dr-wr small{color:var(--muted);font-size:.76rem}
.dr-wr{text-align:right;font-size:.86rem}.dr-wr small{display:block}
.dr-foot{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:12px 0 4px}
.ac-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:10px}
.ac-card{display:flex;gap:12px;padding:11px 12px;border:1px solid rgba(200,170,110,.2);background:rgba(200,170,110,.04)}
.ac-card.lv0{opacity:.62}
.ac-card h5{margin:0;font-size:.98rem;color:var(--gold-hi)}.ac-card h5 small{font-weight:400;color:var(--muted);margin-left:4px}
.ac-card p{margin:2px 0 6px;font-size:.8rem;color:var(--muted);line-height:1.35}
.ac-badge{flex:none;width:46px;height:54px;display:grid;place-items:center;font-family:var(--head);font-size:1.2rem;color:#0b0e14;clip-path:polygon(50% 0,100% 14%,100% 62%,50% 100%,0 62%,0 14%);background:#3a4558}
.lv1 .ac-badge{background:linear-gradient(160deg,#d89a63,#8a5427)}.lv2 .ac-badge{background:linear-gradient(160deg,#f0f4fa,#8f9bb0)}.lv3 .ac-badge{background:linear-gradient(160deg,#ffe28a,#c8962c)}
.ac-bar{height:5px;background:rgba(255,255,255,.1);margin:2px 0 3px}.ac-bar i{display:block;height:100%;background:var(--gold-hi)}
.ac-prog{color:var(--muted);font-size:.76rem}
.ac-rank{list-style:none;margin:12px 0;padding:0;display:flex;flex-direction:column;gap:6px}
.ac-rank li{display:grid;grid-template-columns:28px 140px 1fr 130px;gap:10px;align-items:center;padding:8px 12px;border:1px solid rgba(200,170,110,.2);background:rgba(200,170,110,.04)}
.ac-pos{font-family:var(--head);font-size:1.15rem;color:var(--gold-hi)}
.ac-who{background:none;border:0;color:var(--text);font:inherit;text-align:left;cursor:pointer;text-decoration:underline;text-decoration-color:rgba(200,170,110,.4)}
.cx-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(84px,1fr));gap:8px;margin-top:10px}
.cx-tile{display:flex;flex-direction:column;align-items:center;gap:4px;padding:8px 4px;background:rgba(200,170,110,.04);border:1px solid rgba(200,170,110,.18);color:var(--text);font:inherit;cursor:pointer}
.cx-tile:hover{border-color:var(--gold-hi);background:rgba(200,170,110,.1)}
.cx-tile img{width:48px;height:48px}.cx-tile span{font-size:.74rem;text-align:center;line-height:1.2}
.cx-back{margin-bottom:10px;padding:6px 12px;background:none;border:1px solid rgba(200,170,110,.35);color:var(--gold-hi);font:inherit;cursor:pointer}
.cx-hero{display:flex;gap:14px;align-items:center;padding:16px;background-size:cover;background-position:center 20%;border:1px solid rgba(200,170,110,.3);margin-bottom:12px}
.cx-hero img{width:72px;height:72px;border:2px solid var(--gold-hi)}.cx-hero h4{margin:0;font-family:var(--head);font-size:1.6rem;color:var(--gold-hi)}
.cx-hero p{margin:2px 0 0;font-size:.88rem;color:var(--muted)}.cx-tags{color:var(--text)!important}
.cx-item{background:rgba(200,170,110,.05)}
.cx-sec{margin:14px 0}.cx-sec h5{margin:0 0 6px;font-family:var(--head);font-size:1.05rem;color:var(--gold-hi)}
.cx-cols{display:grid;grid-template-columns:1fr 1fr;gap:18px}
.cx-stats{width:100%;border-collapse:collapse;font-size:.88rem}.cx-stats tr,.cx-stats th,.cx-stats td{padding:2px 0!important;border:0!important;height:auto!important;background:none!important}.cx-stats th{text-align:left;font-weight:400;color:var(--muted);padding:3px 0}.cx-stats td{text-align:right}.cx-stats small{color:var(--muted)}
.cx-bar{display:grid;grid-template-columns:78px 1fr 34px;gap:8px;align-items:center;font-size:.84rem;margin:4px 0}.cx-bar div{height:6px;background:rgba(255,255,255,.1)}.cx-bar i{display:block;height:100%;background:var(--gold-hi)}.cx-bar small{color:var(--muted)}
.cx-spell{display:flex;gap:10px;margin:0 0 10px}.cx-spell img{width:40px;height:40px;flex:none;border:1px solid rgba(200,170,110,.4)}
.cx-spell p{margin:2px 0;font-size:.86rem;line-height:1.45;color:var(--text)}.cx-spell small{color:var(--muted)}
.cx-key{display:inline-block;min-width:20px;text-align:center;background:var(--gold-hi);color:#0b0e14;font-size:.78rem;padding:0 4px;margin-right:4px}
.cx-sec ul{margin:0;padding-left:18px;font-size:.86rem;line-height:1.5}.cx-desc{list-style:none;padding-left:0!important}
.cx-mini{display:flex;flex-wrap:wrap;gap:6px}.cx-mini button{display:flex;flex-direction:column;align-items:center;width:74px;padding:6px 2px;background:rgba(200,170,110,.04);border:1px solid rgba(200,170,110,.18);color:var(--text);font:inherit;cursor:pointer}.cx-mini img{width:36px;height:36px}.cx-mini small{font-size:.68rem;text-align:center;line-height:1.15}
.cx-chg{margin:8px 0;padding:8px 12px;border:1px solid rgba(200,170,110,.2);background:rgba(200,170,110,.04);font-size:.86rem}.cx-chg h5{font-size:.86rem}
.cal-hero{padding:18px;text-align:center;border:1px solid var(--gold-hi);background:linear-gradient(180deg,rgba(200,170,110,.14),rgba(200,170,110,.03));margin-bottom:12px}
.cal-hero h4{margin:2px 0;font-family:var(--head);font-size:2rem;color:var(--gold-hi)}
.cal-sub{margin:4px 0;font-size:.88rem;color:var(--muted)}.cal-now{margin:10px 0;color:var(--text)}
.cal-count{display:flex;justify-content:center;gap:10px;margin:12px 0}.cal-count div{min-width:64px;padding:8px 6px;background:rgba(0,0,0,.3);border:1px solid rgba(200,170,110,.3)}
.cal-count b{display:block;font-family:var(--head);font-size:1.8rem;color:var(--gold-hi);font-variant-numeric:tabular-nums}.cal-count small{color:var(--muted);font-size:.72rem;text-transform:uppercase;letter-spacing:.06em}
.cal-h{margin:16px 0 8px;font-family:var(--head);font-size:1.1rem;color:var(--gold-hi)}
.cal-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px}
.cal-list li{display:grid;grid-template-columns:56px 1fr auto;gap:12px;align-items:center;padding:9px 12px;border:1px solid rgba(200,170,110,.2);background:rgba(200,170,110,.04)}
.cal-list li b{font-family:var(--head);font-size:1.2rem;color:var(--gold-hi)}.cal-list li span::first-letter{text-transform:uppercase}.cal-list small{display:block;color:var(--muted);font-size:.78rem}
.cal-list em{font-style:normal;font-size:.74rem;text-transform:uppercase;letter-spacing:.06em;color:var(--muted)}.cal-list em.ok{color:var(--gold-hi)}.cal-list li.done{opacity:.6}
.cal-events{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:10px}
.cal-events article{padding:12px;border:1px solid rgba(200,170,110,.2);background:rgba(200,170,110,.04)}.cal-events h6{margin:0 0 4px;font-family:var(--head);font-size:1.1rem;color:var(--gold-hi)}.cal-events p{margin:0 0 6px;font-size:.84rem;color:var(--muted);line-height:1.4}.cal-when{color:var(--text)}
@media(max-width:700px){.dr-row{grid-template-columns:50px 1fr;gap:4px 10px}.dr-champ,.dr-wr{grid-column:1/-1;text-align:left}.ac-rank li{grid-template-columns:24px 1fr;}.ac-rank .ac-bar,.ac-rank small{grid-column:1/-1}.cx-cols{grid-template-columns:1fr}.cal-count div{min-width:54px}}

/* Rendimiento: lo que queda fuera de la pantalla no se calcula ni se dibuja hasta que se acerca (la página es muy larga) */
main>.wrap,main>.cards,main>.combos,main>.ix-box,main>.chartbox,main>.hours,main>.cmp,main>.week,main>.story{content-visibility:auto;contain-intrinsic-size:auto 600px;overflow-clip-margin:14px}
.away .mark,.away .dot,.away .live i{animation-play-state:paused}

.rl-crawl{border-color:var(--gold)!important;box-shadow:0 0 26px rgba(240,200,90,.6),inset 0 0 14px rgba(0,0,0,.8)!important}
.rl-crawl .rl-payline{background:rgba(255,215,110,.95);animation:rlpay .32s ease-in-out infinite alternate}
@keyframes rlpay{from{opacity:.3}to{opacity:1}}
@media(prefers-reduced-motion:reduce){.rl-crawl .rl-payline{animation:none}}

.tools a.dcbtn{display:inline-flex;align-items:center;justify-content:center;color:var(--gold-hi);background:transparent;border:1px solid var(--goldline);border-radius:2px;text-decoration:none;transition:background .15s,border-color .15s,color .15s}
.tools a.dcbtn:hover{border-color:#8c9eff;color:#c5cdff;background:rgba(88,101,242,.16)}
.tools a.dcbtn:focus-visible{outline:2px solid var(--cyan);outline-offset:2px}

@media(max-width:560px){.nav .brand{font-size:1.3rem}.tools{gap:3px}.tools .ico-btn{min-width:34px!important;padding:7px 8px!important}.nav .cta{padding:8px 10px}.nav .seg button{font-size:.78rem;padding:9px 4px}}
@media(max-width:560px){.nav{column-gap:6px}}
@media(max-width:400px){.nav .brand{display:none}}

/* ===== Capa de diseño v2 (solo CSS: sin coste de rendimiento) ===== */
:root{--r:3px;--ease:cubic-bezier(.2,.7,.2,1);--sh1:0 1px 0 rgba(255,255,255,.04) inset,0 6px 22px rgba(0,0,0,.28);--gline:linear-gradient(90deg,transparent,var(--gold),transparent)}
html{color-scheme:dark;scrollbar-color:var(--gold-lo) var(--abyss);scrollbar-width:thin}
[data-theme="light"]{color-scheme:light}
::selection{background:rgba(25,240,224,.28);color:#fff}
::-webkit-scrollbar{width:10px;height:10px}::-webkit-scrollbar-track{background:var(--abyss)}
::-webkit-scrollbar-thumb{background:var(--goldline);border:2px solid var(--abyss);border-radius:8px}::-webkit-scrollbar-thumb:hover{background:var(--gold-lo)}
h1,h2,h3{letter-spacing:.01em}
body{font-feature-settings:"tnum" 1,"lnum" 1}

/* Barra superior */
.nav{box-shadow:0 1px 0 rgba(200,170,110,.18),0 10px 30px rgba(0,0,0,.35)}
.nav a,.nav button{transition:color .18s,background .18s,border-color .18s,transform .12s}
.nav .seg{border-radius:var(--r);flex:none}
.tools .ico-btn{border-radius:var(--r);min-width:38px;height:36px;padding:0 10px;display:inline-flex;align-items:center;justify-content:center}
button:active:not(:disabled){transform:translateY(1px)}
.nav .cta{border-radius:var(--r);background:linear-gradient(180deg,rgba(200,170,110,.16),rgba(200,170,110,.04));box-shadow:0 0 0 1px rgba(200,170,110,.15) inset}
.nav .cta:hover:not(:disabled){box-shadow:0 0 18px rgba(25,240,224,.18),0 0 0 1px rgba(25,240,224,.4) inset;border-color:var(--neon-c)}

/* Portada compacta */
main{padding-top:26px}
.top{padding-bottom:16px;gap:18px}
.mark{font-size:clamp(2.8rem,6vw,4.6rem);letter-spacing:.1em;filter:drop-shadow(0 2px 14px rgba(200,170,110,.25))}
.tagline{margin-top:6px;font-size:.95rem;letter-spacing:.02em}
.fresh{display:inline-flex;align-items:center;gap:8px;margin:10px 0 0;padding:4px 12px 4px 10px;border:1px solid var(--goldline);border-radius:99px;background:rgba(9,20,40,.55);font-size:.84rem;color:var(--muted)}
.notice,.lfgbar,.mnt-bar{border-radius:var(--r)}
.podium-cap{display:flex;align-items:center;gap:12px;margin:26px 0 0;font-family:var(--head);font-size:1.05rem;letter-spacing:.14em;text-transform:uppercase;color:var(--gold)}
.podium-cap .mini{font-family:var(--body);letter-spacing:.02em;text-transform:none;font-size:.82rem}

/* Podio */
.podium{margin-top:22px;gap:18px}
.pod{border-radius:var(--r);box-shadow:var(--sh1);transition:transform .3s var(--ease),box-shadow .3s,border-color .3s}
.pod:hover{transform:translateY(-4px);border-color:var(--gold);box-shadow:0 18px 44px rgba(0,0,0,.45),0 0 34px rgba(200,170,110,.14)}
.pod::before{content:"";position:absolute;inset:6px;border:1px solid rgba(200,170,110,.14);pointer-events:none;z-index:0}
.pod.first{box-shadow:0 0 0 1px rgba(200,170,110,.35),0 0 60px rgba(200,170,110,.16),0 20px 50px rgba(0,0,0,.4)}
.pod .place{font-size:3rem;text-shadow:0 2px 14px rgba(0,0,0,.6)}
.pod h3{font-size:1.85rem;text-shadow:0 2px 12px rgba(0,0,0,.7)}
.pod .sub{padding-top:12px;border-top:1px solid rgba(200,170,110,.18);gap:6px 18px}
.lp{height:5px;border-radius:3px;overflow:hidden;background:rgba(255,255,255,.1)}
.lp b{background:linear-gradient(90deg,var(--gold-lo),var(--gold),var(--gold-hi));box-shadow:0 0 10px rgba(200,170,110,.5)}

/* Títulos de sección con ornamento */
.sec{margin:58px 0 18px;font-size:1.55rem;letter-spacing:.03em;position:relative}
.sec::before{content:"";flex:none;width:9px;height:9px;background:var(--gold);transform:rotate(45deg);box-shadow:0 0 12px rgba(200,170,110,.6),0 0 0 3px rgba(200,170,110,.12)}
.hint{font-size:.9rem;max-width:70ch}

/* Tarjetas, tablas, gráficos: una sola familia */
.card,.wrap,.chartbox,.ix-box,.hours,.cmp,.week,.story,.combo,.mtile,.ix-tile{border-radius:var(--r)}
.card,.chartbox,.ix-box{box-shadow:var(--sh1)}
.card{background:linear-gradient(180deg,rgba(14,30,52,.86),rgba(9,20,40,.86))}
.wrap{box-shadow:var(--sh1);background:rgba(9,20,40,.72)}
th{position:sticky;top:0;z-index:1;font-size:.78rem;letter-spacing:.09em;text-transform:uppercase;color:var(--gold);background:linear-gradient(180deg,#0c1b2e,#091428);border-bottom:1px solid var(--goldline)}
td{font-variant-numeric:tabular-nums}
tbody tr:nth-child(even){background:rgba(255,255,255,.018)}
tbody tr{box-shadow:inset 3px 0 0 transparent}
tbody tr:hover{background:rgba(200,170,110,.07);box-shadow:inset 3px 0 0 var(--gold)}
.wrap tbody tr:hover{transform:none}

/* Botones y selectores */
button,input,select{border-radius:var(--r)}
button.on{box-shadow:0 0 16px rgba(200,170,110,.25)}
input:hover,select:hover{border-color:var(--gold-lo)}
input:focus,select:focus{border-color:var(--neon-c);box-shadow:0 0 0 3px rgba(25,240,224,.12)}
.seg button+button{border-left:1px solid var(--goldline)}

/* Modales y apps: misma entrada */
@keyframes kbtIn{from{opacity:0;transform:translateY(10px) scale(.985)}to{opacity:1;transform:none}}
.app-win,.kvmodal,.mcol{animation:kbtIn .22s var(--ease) both}
.app-overlay{backdrop-filter:blur(3px)}
.app-win{border-radius:var(--r);border:1px solid var(--gold-lo);box-shadow:0 30px 80px rgba(0,0,0,.65),0 0 0 1px rgba(200,170,110,.12) inset}
.app-head{position:relative;padding:14px 18px;background:linear-gradient(180deg,#0f2036,#0a1628);border-bottom:1px solid var(--goldline)}
.app-head::after{content:"";position:absolute;left:0;right:0;bottom:-1px;height:1px;background:var(--gline);opacity:.7}
.app-head h2,.app-head h3{font-size:1.25rem;color:var(--gold-hi);letter-spacing:.04em}
.app-body{padding:18px;scrollbar-gutter:stable}
.pt-item,.dr-row,.ac-card,.cx-tile,.cal-list>*{border-radius:var(--r)}
.ac-card,.cx-tile,.pt-item{box-shadow:var(--sh1)}
.ac-card:hover,.cx-tile:hover,.pt-item:hover{border-color:var(--gold)}

/* Administración */
.admin{border:1px solid var(--goldline);border-radius:var(--r);background:linear-gradient(180deg,rgba(12,27,46,.7),rgba(9,20,40,.7));padding:20px;gap:16px}
.adm-head{display:flex;align-items:center;gap:12px;padding-bottom:12px;border-bottom:1px solid var(--goldline)}
.adm-tabs{display:flex;gap:2px;flex-wrap:wrap;border-bottom:1px solid var(--goldline)}
.adm-tabs button{border:0;border-bottom:2px solid transparent;border-radius:0;background:none;padding:10px 16px;color:var(--muted)}
.adm-tabs button:hover{color:var(--gold-hi);background:rgba(200,170,110,.06)}
.adm-tabs button.on{background:none;color:var(--gold-hi);border-bottom-color:var(--gold);box-shadow:none}
.adm-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:14px}
.adm-card{border:1px solid var(--goldline);border-radius:var(--r);padding:16px;background:rgba(1,10,19,.45);box-shadow:var(--sh1);display:flex;flex-direction:column;gap:10px;min-width:0}
.adm-card.wide{grid-column:1/-1}
.adm-card h3,.adm-card h4{font-size:1.05rem;color:var(--gold-hi);margin:0}
.adm-card>h3::before,.adm-card>h4::before{content:"";display:inline-block;width:6px;height:6px;margin-right:10px;background:var(--gold);transform:rotate(45deg);vertical-align:middle}
.adm-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px}
.adm-kpis b{display:block;font-size:clamp(1.1rem,1.6vw,1.4rem);line-height:1.2;overflow-wrap:anywhere}
.adm-kpis span{display:block;overflow-wrap:anywhere}
.adm-kpis>*{min-width:0;overflow:hidden;padding:12px 14px;border:1px solid var(--goldline);border-radius:var(--r);background:rgba(9,20,40,.6)}
.adm-row{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;padding:11px 16px;border-bottom:1px solid var(--line);transition:background .15s}
.adm-row:hover{background:rgba(200,170,110,.05)}
.adm-row small{display:block;margin-top:2px}
.adm-row:last-child{border-bottom:0}
.adm-list{display:grid;gap:0;border:1px solid var(--goldline);border-radius:var(--r);background:rgba(9,20,40,.4);overflow:hidden}
.adm-help{font-size:.85rem;line-height:1.45}
.adm-chip{border-radius:99px;padding:3px 10px;border:1px solid var(--goldline);font-size:.8rem}
.adm-danger{border-color:rgba(232,64,87,.45)!important;background:rgba(232,64,87,.05)}
.adm-danger button{border-color:rgba(232,64,87,.6);color:#ff8d9b}
.adm-danger button:hover{background:rgba(232,64,87,.14);border-color:var(--loss)}
.adm-meter{border-radius:3px;overflow:hidden}

/* Pie y accesibilidad de movimiento */
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important}}

/* Tema claro: coherente con la capa nueva */
[data-theme="light"] th{background:#efe6cf;color:#6b4f14}
[data-theme="light"] tbody tr:nth-child(even){background:rgba(0,0,0,.025)}
[data-theme="light"] .card{background:#fff}
[data-theme="light"] .adm-card,[data-theme="light"] .admin,[data-theme="light"] .adm-kpis>*{background:#fffdf7}
[data-theme="light"] .app-head{background:#f4ecd8}
[data-theme="light"] .fresh{background:#fff}

/* App instalada (PWA): sin barra del navegador */
@media (display-mode:standalone){
  body{overscroll-behavior-y:contain;-webkit-tap-highlight-color:transparent}
  .nav{padding-top:max(env(safe-area-inset-top),0px)}
  main{padding-bottom:calc(90px + env(safe-area-inset-bottom))}
}

/* Móvil: zonas táctiles de 44px y menos ruido */
@media (max-width:560px){
  main{padding:18px 14px 90px}
  .mark{font-size:2.6rem}
  .tools .ico-btn{height:38px}
  select,input{min-height:40px}
  .podium-cap{font-size:.95rem}
  .app-body{padding:12px}
  .app-head{padding:12px 14px}
  .adm-tabs{flex-wrap:nowrap;overflow-x:auto}
  .adm-tabs button{white-space:nowrap}
  .adm-grid{grid-template-columns:1fr}
  .pod:hover,.card:hover{transform:none}
  .app-win,.kvmodal{animation-duration:.16s}
}

/* Foto de perfil de miembros */
.av img{object-fit:cover;width:100%;height:100%}
.pod .art.artup,.banner img.artup{object-fit:cover;filter:blur(3px) saturate(1.1);transform:scale(1.12)}
.avpick{display:flex;flex-direction:column;align-items:center;gap:12px;padding:18px 16px;border:1px solid var(--goldline);border-radius:var(--r);background:linear-gradient(180deg,rgba(14,30,52,.6),rgba(1,10,19,.4));text-align:center}
.avbig{display:grid;place-items:center;width:96px;height:96px;border-radius:50%;overflow:hidden;border:2px solid var(--gold);background:var(--navy2);box-shadow:0 0 0 4px rgba(200,170,110,.12),0 0 22px rgba(200,170,110,.18)}
.avbig img{width:100%;height:100%;object-fit:cover}
.avbig i{font-style:normal;font-family:var(--head);font-size:2.2rem;color:var(--gold)}
.avbtns{display:flex;flex-direction:column;align-items:center;gap:8px;width:100%;min-width:0}
.avbtns b{font-family:var(--head);font-weight:400;font-size:1.1rem;color:var(--gold-hi)}
.avbtns small{max-width:34ch;line-height:1.4}
.avctl{display:grid;grid-template-columns:1fr 1fr;gap:8px;width:100%;margin-top:4px}
.avctl>*{height:42px;min-height:42px;margin:0;padding:0 12px;width:100%;display:flex;align-items:center;justify-content:center;text-align:center;font-size:.95rem;border-radius:var(--r)}
.avctl select{text-align-last:center;padding:0 8px}
.avctl>button:last-child:nth-child(odd){grid-column:1/-1}
.avup{cursor:pointer;border:1px solid var(--gold);color:var(--gold-hi);font:inherit;font-size:.95rem;background:rgba(200,170,110,.08);transition:background .15s}
.avup:hover{background:rgba(200,170,110,.18)}

.avzoom{padding:0;border:0;background:none;border-radius:50%;cursor:zoom-in;flex:none;line-height:0;transition:transform .2s,box-shadow .2s}
.avzoom:hover{transform:scale(1.05);box-shadow:0 0 0 3px rgba(200,170,110,.35),0 0 18px rgba(200,170,110,.3)}
.avzoom:focus-visible{outline:2px solid var(--cyan);outline-offset:3px}
.avlight{position:fixed;inset:0;z-index:400;display:grid;place-items:center;background:rgba(1,6,12,.9);cursor:zoom-out;animation:kbtIn .2s var(--ease) both}
.avlight img{width:min(80vmin,540px);height:min(80vmin,540px);object-fit:cover;border:2px solid var(--gold);border-radius:var(--r);box-shadow:0 0 0 6px rgba(200,170,110,.12),0 30px 80px rgba(0,0,0,.7);background:var(--navy2)}
.avlight .mclose{position:fixed;right:18px;top:18px}

/* Barra: «Más» pegado al selector de modos (a la derecha de los enlaces) */
@media (min-width:861px){.nav .more.mm{margin-left:auto;margin-right:0}.nav .more.am{margin:0 6px 0 0}.nav .links{padding-right:8px}}
/* Portadas fijas de los vídeos (se cargan en vez del propio vídeo) */
.kvid img.kposter{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;pointer-events:none}
.mbr-th img.kposter{z-index:1}

/* Marco de liga en las burbujas de los miembros (como los bordes de perfil del juego). Sin animaciones: solo sombras fijas. */
.av.fr{box-shadow:0 0 0 1px var(--navy),0 0 0 2px color-mix(in srgb,var(--fr) 45%,transparent)}
.av.fr-iron,.av.fr-bronze,.av.fr-silver{box-shadow:0 0 0 1px var(--navy)}
.av.fr-diamond{box-shadow:0 0 0 1px var(--navy),0 0 0 2px color-mix(in srgb,var(--fr) 60%,transparent),0 0 8px color-mix(in srgb,var(--fr) 35%,transparent)}
.av.fr-master,.av.fr-grandmaster{box-shadow:0 0 0 1px var(--navy),0 0 0 2px var(--fr),0 0 12px color-mix(in srgb,var(--fr) 50%,transparent)}
.av.fr-challenger{box-shadow:0 0 0 1px var(--navy),0 0 0 2px var(--fr),0 0 0 3px rgba(25,240,224,.35),0 0 16px color-mix(in srgb,var(--fr) 55%,transparent)}

/* App «¿Qué juego hoy?» */
.qp .ix-hint{margin:12px 0 6px}
.qp-row{grid-template-columns:62px 1fr}
.qp-best{margin:14px 0 0;padding:8px 12px;border-left:2px solid var(--gold);background:rgba(200,170,110,.06);font-size:.9rem}
.qp-best b,.qp-luck b{color:var(--gold-hi)}
.qp-luck{font-size:.92rem}
@media(max-width:700px){.qp-row{grid-template-columns:50px 1fr}.qp-row .dr-champ{grid-column:auto}}
/* App «Builds y runas» */
.bd-filters{display:flex;flex-wrap:wrap;gap:4px 18px;align-items:flex-start}
.bd-filters .ix-chips{margin-bottom:10px}
.bd-who{display:flex;align-items:center;gap:8px;margin-bottom:10px;font-size:.84rem;color:var(--muted)}
.bd-who select,.bd-pick input{background:var(--navy);color:var(--text);border:1px solid var(--goldline);padding:5px 10px;font-size:.86rem;border-radius:0}
.bd-pick input{width:100%;max-width:280px;margin:4px 0 10px}
.bd-who select:focus,.bd-pick input:focus{outline:none;border-color:var(--gold)}
.bd-champs{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:14px}
.bd-champs button{position:relative;width:46px;height:46px;padding:0;border:1px solid rgba(200,170,110,.25);background:var(--navy);cursor:pointer;border-radius:0}
.bd-champs button img{width:100%;height:100%;display:block;opacity:.75}
.bd-champs button small{position:absolute;right:1px;bottom:0;padding:0 3px;font-size:.66rem;background:rgba(1,6,12,.8);color:var(--muted)}
.bd-champs button:hover img,.bd-champs button.on img{opacity:1}
.bd-champs button.on{border-color:var(--gold);box-shadow:0 0 0 1px var(--gold),0 0 10px rgba(200,170,110,.35)}
.bd-detail{transition:opacity .15s}
.bd-busy{opacity:.55}
.bd-head{display:flex;align-items:center;gap:14px;margin:4px 0 12px}
.bd-head img{width:58px;height:58px;border:1px solid var(--gold)}
.bd-head h4{margin:0;font-size:1.3rem;color:var(--gold-hi)}
.bd-head p{margin:2px 0 0;font-size:.88rem;color:var(--muted)}
.bd-warn{margin:0 0 12px;padding:6px 12px;border-left:2px solid #19f0e0;background:rgba(25,240,224,.05);font-size:.85rem;color:var(--muted)}
.bd-card{margin-bottom:12px;padding:12px 14px;border:1px solid rgba(200,170,110,.2);background:rgba(200,170,110,.03)}
.bd-card h5{margin:0 0 10px;font-size:.8rem;letter-spacing:.08em;text-transform:uppercase;color:var(--gold)}
.bd-card h5 small{margin-left:6px;text-transform:none;letter-spacing:0;font-weight:400;color:var(--muted)}
.bd-two{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.bd-two .bd-card{margin-bottom:12px}
.bd-row{display:flex;align-items:center;gap:10px;padding:6px 8px;border:1px solid transparent}
.bd-row+.bd-row{border-top-color:rgba(200,170,110,.1)}
.bd-row.rec{border-color:rgba(200,170,110,.55);background:rgba(200,170,110,.07)}
.bd-icons{display:flex;align-items:center;gap:5px;flex:1;min-width:0}
.bd-item{width:34px;height:34px;border:1px solid rgba(200,170,110,.35);background:var(--navy)}
.bd-key{width:38px;height:38px}
.bd-rune{width:26px;height:26px}
.bd-txt{font-size:.78rem;color:var(--muted)}
.bd-sep{width:1px;height:22px;margin:0 4px;background:rgba(200,170,110,.3)}
.bd-name,.bd-pname{font-size:.84rem;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.bd-pname{flex:0 1 180px}
.bd-stat{display:flex;flex-direction:column;align-items:flex-end;min-width:70px;line-height:1.15}
.bd-stat b{color:var(--gold-hi);font-size:.95rem}
.bd-stat small{font-size:.72rem;color:var(--muted)}
.bd-rec{padding:2px 7px;font-size:.68rem;letter-spacing:.06em;text-transform:uppercase;color:#1a1405;background:var(--gold)}
.bd-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:8px}
.bd-cell{display:flex;align-items:center;gap:8px}
.bd-cell span{display:flex;flex-direction:column;line-height:1.15}
.bd-cell b{font-size:.9rem;color:var(--text)}
.bd-cell small{font-size:.72rem;color:var(--muted)}
.bd-shards{margin:10px 0 0;font-size:.82rem;color:var(--muted)}
.bd-shards span{display:inline-block;margin:2px 4px 2px 0;padding:1px 7px;border:1px solid rgba(200,170,110,.3);color:var(--text)}
.bd-players{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:.88rem}
.bd-players small{color:var(--muted)}
.bd-foot{margin:6px 0 0;font-size:.76rem;color:var(--muted)}
@media(max-width:700px){.bd-two{grid-template-columns:1fr}.bd-row{gap:6px;padding:6px 4px}.bd-icons{gap:3px}.bd-rec{font-size:0;padding:2px 5px}.bd-rec::before{content:'★';font-size:.8rem}.bd-stat{min-width:56px}.bd-pname{display:none}.bd-item{width:30px;height:30px}.bd-key{width:32px;height:32px}.bd-rune{width:22px;height:22px}}
.bd-tabs{margin-bottom:14px}
/* Recomendador */
.bd-form{display:grid;grid-template-columns:minmax(220px,1fr) 2fr;gap:12px 22px;margin-bottom:14px}
.bd-lbl{display:block;margin-bottom:6px;font-size:.78rem;letter-spacing:.08em;text-transform:uppercase;color:var(--gold)}
.bd-lbl small{text-transform:none;letter-spacing:0;color:var(--muted)}
.bd-form .ix-chips{margin-top:8px;flex-wrap:wrap}
.bd-form>div,.bd-cin{min-width:0}
.bd-foes{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:6px}
.bd-cin{position:relative;display:flex;align-items:center;gap:6px;padding:3px 6px;background:var(--navy);border:1px solid var(--goldline)}
.bd-cin.ok{border-color:rgba(200,170,110,.6)}
.bd-cin:focus-within{border-color:var(--gold)}
.bd-cin img,.bd-cin-empty{width:28px;height:28px;flex:none;border:1px solid rgba(200,170,110,.3)}
.bd-cin-empty{background:rgba(200,170,110,.05)}
.bd-cin input{flex:1;min-width:0;background:transparent;border:0;color:var(--text);font-size:.86rem;padding:4px 0}
.bd-cin input:focus{outline:none}
.bd-cin-x{background:none;border:0;color:var(--muted);font-size:1.1rem;cursor:pointer;padding:0 2px}
.bd-cin-x:hover{color:var(--gold-hi)}
.bd-conf{color:var(--gold-hi)}
.bd-conf.baja{color:#19f0e0}
.bd-dmg{display:flex;height:22px;font-size:.74rem;line-height:22px;overflow:hidden;border:1px solid rgba(200,170,110,.25)}
.bd-dmg span{white-space:nowrap;padding:0 8px;overflow:hidden;min-width:0}
.bd-dmg .ad{background:rgba(200,110,60,.35);color:#f3d2bd}
.bd-dmg .ap{background:rgba(80,120,230,.35);color:#cdd9ff;text-align:right}
.bd-tips{margin:0 0 12px;padding:8px 12px 8px 28px;border-left:2px solid var(--gold);background:rgba(200,170,110,.06);font-size:.88rem}
.bd-tips li+li{margin-top:4px}
.bd-step{display:inline-flex;align-items:center;gap:5px}
.bd-step i{color:var(--gold);font-style:normal}
.bd-why{font-size:.78rem;color:var(--muted);text-align:right}
@media(max-width:700px){.bd-form{grid-template-columns:1fr}.bd-foes{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}.bd-why{font-size:.72rem}}
.bd-dl{display:grid;grid-template-columns:1fr auto;gap:2px 14px;align-items:center;margin:0 0 14px;padding:10px 14px;border:1px solid rgba(25,240,224,.35);background:linear-gradient(90deg,rgba(25,240,224,.07),rgba(200,170,110,.04));color:var(--text);text-decoration:none}
.bd-dl b{color:var(--gold-hi);font-size:.92rem}
.bd-dl span{grid-column:1;font-size:.8rem;color:var(--muted)}
.bd-dl em{grid-column:2;grid-row:1/3;font-style:normal;padding:7px 14px;background:var(--gold);color:#1a1405;font-weight:600;font-size:.84rem}
.bd-dl:hover{border-color:#19f0e0}
.bd-dl:hover em{background:var(--gold-hi)}
@media(max-width:700px){.bd-dl{grid-template-columns:1fr}.bd-dl em{grid-column:1;grid-row:auto;justify-self:start;margin-top:6px}}
/* Tarjeta temporal «Prueba KBT Builds» en la cabecera */
.promo{position:relative;align-self:center;flex:0 1 860px;min-width:380px;max-width:860px;padding:14px 38px 14px 16px;border:1px solid rgba(200,170,110,.55);background:linear-gradient(135deg,rgba(10,20,40,.92),rgba(1,10,19,.92));box-shadow:0 0 0 1px rgba(25,240,224,.08),0 0 18px rgba(25,240,224,.08);display:grid;gap:6px}
.promo::before{content:"";position:absolute;left:0;top:0;bottom:0;width:2px;background:linear-gradient(var(--gold),#19f0e0)}
.promo-tag{justify-self:start;padding:1px 8px;font-size:.66rem;letter-spacing:.12em;text-transform:uppercase;color:#19f0e0;border:1px solid rgba(25,240,224,.45)}
.promo b{font-size:1rem;color:var(--gold-hi);font-weight:600}
.promo p{margin:0;font-size:.84rem;line-height:1.4;color:var(--muted)}
.promo-btn{justify-self:start;margin-top:4px;padding:7px 16px;background:var(--gold);color:#1a1405;font-weight:600;font-size:.86rem;text-decoration:none}
.promo-btn:hover{background:var(--gold-hi)}
.promo-x{position:absolute;right:6px;top:4px;background:none;border:0;color:var(--muted);font-size:1.2rem;line-height:1;padding:4px 6px;cursor:pointer}
.promo-x:hover{color:var(--gold-hi)}
@media(min-width:861px){.top:has(.promo){flex-wrap:nowrap}.top:has(.promo)>div:first-child{flex:none}}
@media(max-width:860px){.promo{max-width:none;min-width:0;width:100%;flex-basis:100%}}
.bd-learn{margin:-4px 0 14px;font-size:.82rem;color:var(--muted)}
.bd-learn b{color:var(--gold-hi)}
/* Resumen de la semana: etiqueta «Subió/Bajó de división» más baja (casi la mitad), mismo ancho */
.wrap .wk-row .promo{padding:3px 10px;gap:0;line-height:1.2;font-size:.78rem;min-height:0}
.wrap .wk-row .promo.down{box-shadow:0 0 0 1px rgba(232,64,87,.10),0 0 18px rgba(232,64,87,.10)}
.wrap .wk-row .promo.down::before{background:linear-gradient(#ff8a9a,var(--loss));box-shadow:0 0 6px rgba(232,64,87,.6)}
/* ===== Diseño suave (mismo toque que la app KBT Builds): esquinas más redondeadas, bordes más tenues,
   sombras y transiciones suaves. Solo CSS, sin coste de rendimiento. Para volver atrás basta con borrar este bloque. ===== */
:root{--r:12px;--r-sm:8px;--soft:rgba(255,255,255,.06);--soft2:rgba(255,255,255,.1);--gsoft:rgba(200,170,110,.2);--sh1:0 1px 0 rgba(255,255,255,.04) inset,0 8px 26px rgba(0,0,0,.24)}
/* Botones, campos y selectores: esquina media */
button,input,select,.nav .seg,.tools .ico-btn,.nav .cta,.avctl>*{border-radius:var(--r-sm)}
.seg,.altsw{border-radius:var(--r-sm);overflow:hidden}
.seg button,.altsw button{border-radius:0}
.mini{border-radius:6px}
.rl-btns button,.ix-opts button,.ix-chips button,.tools a.dcbtn,.bd-who select,.bd-pick input{border-radius:var(--r-sm)}
button{transition:background .22s var(--ease),border-color .22s var(--ease),color .22s,box-shadow .25s var(--ease),transform .12s}
button.on{box-shadow:0 2px 12px rgba(200,170,110,.2)}
.seg button.on,.altsw button.on{box-shadow:none}
/* Paneles: más redondeados y con borde dorado tenue en vez de la línea marrón */
.wk-tiles>div,.duo-top,.founder,.livebar,.cm-card,.mnt-box,.kvbox,.empty2,.adm-list,.adm-card,.adm-kpis>*,.avpick,.admin,.notice,.lfgbar,.mnt-bar{border-radius:var(--r)}
.card,.wrap,.chartbox,.ix-box,.hours,.cmp,.week,.mtile,.wk-tiles>div,.adm-card,.adm-list,.adm-kpis>*,.admin,.avpick{border-color:var(--gsoft)}
.ix-tile{border-color:var(--soft2)}
.combo,.pt-item,.dr-row,.ac-card,.cx-tile{border-radius:var(--r-sm)}
.wk-tiles>div{background:linear-gradient(180deg,rgba(14,30,52,.72),rgba(9,20,40,.55));box-shadow:var(--sh1)}
.duo-top{border-color:rgba(200,170,110,.5);box-shadow:0 0 30px rgba(200,170,110,.07),var(--sh1)}
.notice{border-left:0;box-shadow:inset 3px 0 0 rgba(200,170,110,.6)}
/* Podio: el marco interior sigue la curva de la tarjeta */
.pod{border-color:rgba(200,170,110,.28)}
.pod.first{border-color:rgba(200,170,110,.75)}
.pod::before{border-radius:calc(var(--r) - 5px);border-color:rgba(200,170,110,.1)}
/* Tablas: filas con cambio de color suave y marca dorada más fina */
th{border-bottom-color:var(--soft2)}
td{border-bottom-color:var(--soft)}
tbody tr{transition:background .25s var(--ease),box-shadow .25s var(--ease)}
tbody tr:hover{background:rgba(200,170,110,.06);box-shadow:inset 2px 0 0 rgba(200,170,110,.75)}
.wk-row{border-bottom-color:var(--soft)}
/* Imágenes de campeón con esquinas suaves */
.champ img,.combo-ch img,.ix-tile img,.dr-champ img,.cx-spell img,.bd-head img{border-radius:6px}
.mtile img{border-radius:0}
.badge{border-radius:5px}
/* Movimiento: el mismo deslizamiento suave en tarjetas, mosaicos y listas */
.card,.mtile,.wk-tiles>div,.combo,.ix-tile,.cx-tile,.ac-card,.pt-item,.chartbox,.ix-box{transition:transform .35s var(--ease),border-color .3s var(--ease),box-shadow .35s var(--ease),background .25s}
.card:hover{border-color:rgba(25,240,224,.35);box-shadow:0 14px 34px rgba(0,0,0,.32),0 0 22px rgba(25,240,224,.06)}
.mtile:hover,.wk-tiles>div:hover,.combo:hover,.ix-tile:hover{border-color:rgba(200,170,110,.45)}
.ac-card:hover,.cx-tile:hover,.pt-item:hover{border-color:rgba(200,170,110,.6)}
/* Tarjeta «Prueba KBT Builds» */
aside.promo{border-radius:var(--r);overflow:hidden;border-color:rgba(200,170,110,.4)}
.promo-tag{border-radius:999px;padding:1px 9px}
.promo-btn{border-radius:var(--r-sm);transition:background .22s var(--ease),box-shadow .25s var(--ease)}
.promo-btn:hover{box-shadow:0 0 14px rgba(200,170,110,.3)}
/* Ventanas de apps y modales */
.app-win{border-color:rgba(200,170,110,.35);border-radius:16px}
.kvmodal .mbox{border-radius:var(--r)}
.app-head{border-radius:var(--r-sm) var(--r-sm) 0 0}
.rl-machine,.rl-win{border-radius:var(--r)}
.app-overlay{backdrop-filter:blur(4px)}
/* Tema claro: bordes visibles sobre blanco */
[data-theme="light"] aside.promo{background:#fffdf7}
[data-theme="light"] .promo-btn{color:#fff}
[data-theme="light"]{--soft:rgba(0,0,0,.07);--soft2:rgba(0,0,0,.12);--gsoft:rgba(120,90,40,.28)}
/* Maestrías: el botón Principal | Secundaria va en el hueco libre encima del 2.º y 3.º campeón, así todas las tarjetas quedan a la misma altura */
.mastery .mrow{position:relative}
.altsw-mst{position:absolute;top:0;right:0;z-index:3;line-height:1}
.altsw-mst .altsw{margin:0;background:rgba(1,10,19,.55)}
.altsw-mst .altsw button{padding:3px 9px;font-size:.7rem}
@media (max-width:860px){.mtile.top1{height:156px}}
.mastery h3{flex-wrap:nowrap;white-space:nowrap;overflow:hidden;min-width:0}
.mastery h3>*{flex-shrink:0}
.mastery h3 .acc{flex-shrink:1;min-width:0;overflow:hidden;text-overflow:ellipsis}
`;
