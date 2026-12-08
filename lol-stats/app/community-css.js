export const COMMUNITY_CSS = `
.cm-pl{display:flex;flex-direction:column;gap:6px;min-width:0}
.cm-pl q{font-size:13px;line-height:1.35;font-style:italic;opacity:.9;overflow-wrap:anywhere;quotes:"«" "»"}
.cm-pc{display:flex;flex-wrap:wrap;gap:6px}
.cm-chip{display:inline-flex;align-items:center;gap:5px;height:22px;padding:0 8px;font-size:12px;white-space:nowrap;border:1px solid rgba(200,170,110,.4);background:rgba(200,170,110,.08)}
.cm-chip img{width:16px;height:16px;border-radius:50%;object-fit:cover}
.cm-goal{display:flex;flex-direction:column;gap:4px;min-width:0;width:100%}
.cm-gt{display:flex;justify-content:space-between;gap:8px;font-size:12px;flex-wrap:wrap}
.cm-gt b{color:var(--gold,#c8aa6e)}
.cm-bar{display:block;height:6px;background:rgba(127,127,127,.25);overflow:hidden;min-width:0}
.cm-bar b{display:block;height:100%;background:var(--gold,#c8aa6e);transition:width .4s}
.cm-bar b.ok{background:#19f0e0}
.cm-cnt{float:right;opacity:.6}
.cm-two{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.cm-two>label{min-width:0}
.mf select{width:100%;box-sizing:border-box;min-width:0}
.mnote{font-size:12px;opacity:.65;line-height:1.35}
.kvmodal .mtabs{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:6px}
.kvmodal .mtabs button{width:100%;min-width:0;padding-left:4px;padding-right:4px;text-align:center;justify-content:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.kvmodal .mtabs button:only-child,.kvmodal .mtabs:has(button:nth-child(2):last-child) button{white-space:normal}

.cm-lfg{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;margin:10px 0;padding:8px 12px;border:1px solid rgba(25,240,224,.4);background:rgba(25,240,224,.06)}
.cm-lfg-t{display:inline-flex;align-items:center;gap:7px;font-size:12px;font-weight:700;letter-spacing:.08em;color:#19f0e0;white-space:nowrap}
.cm-lfg-t i{width:8px;height:8px;border-radius:50%;background:#19f0e0;box-shadow:0 0 8px #19f0e0}
.cm-lfg-l{display:flex;flex-wrap:wrap;gap:6px;flex:1 1 200px;min-width:0}
.cm-lfg-l .chip small{opacity:.7}
.cm-lfg-p{flex:1 1 100%;display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.cm-lfg-p input{flex:1 1 220px;min-width:0;box-sizing:border-box}
.cm-lfg-d{display:flex;gap:4px}
.cm-lfg-d button{min-width:0;padding-left:10px;padding-right:10px}

.cm-votes,.cm-chs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;margin-bottom:6px}
.cm-chs{grid-template-columns:repeat(2,minmax(0,1fr));margin-top:14px}
.cm-chs.two{grid-template-columns:repeat(2,minmax(0,1fr))}
.cm-card{display:flex;flex-direction:column;gap:10px;min-width:0;padding:14px;border:1px solid rgba(200,170,110,.35);background:rgba(127,127,127,.06)}
.cm-card header{display:flex;gap:10px;align-items:center;min-width:0}
.cm-card h4{margin:0;font-size:16px;line-height:1.2;overflow-wrap:anywhere}
.cm-card header small,.cm-card footer small{font-size:12px;opacity:.7;line-height:1.3}
.cm-ic{flex:none;width:36px;height:36px;display:grid;place-items:center;font-size:20px;border:1px solid rgba(200,170,110,.45);background:rgba(200,170,110,.08)}
.cm-card footer{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-top:auto}
.cm-list,.cm-hist{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:4px}
.cm-hist li{font-size:14px;line-height:1.4;padding:6px 0;border-bottom:1px solid rgba(127,127,127,.2)}
.cm-hist li:last-child{border:0}
.cm-hist small{opacity:.65}
.cm-row,.cm-cand{display:grid;grid-template-columns:minmax(0,92px) minmax(0,1fr) auto;gap:8px;align-items:center;width:100%;min-height:32px;padding:3px 8px;box-sizing:border-box;text-align:left;font:inherit;color:inherit;background:transparent;border:1px solid transparent}
.cm-row .cm-sc{grid-column:2/4;justify-self:end;font-size:13px}
.cm-n{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:14px}
.cm-v{font-size:13px;font-weight:700;color:var(--gold,#c8aa6e);white-space:nowrap}
.cm-cand{grid-template-columns:28px minmax(0,1fr) auto;min-height:44px}
.cm-cn{display:flex;flex-direction:column;min-width:0}
.cm-cn b{font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cm-cn small{font-size:12px;opacity:.7}
button.can{cursor:pointer;border-color:rgba(200,170,110,.25)}
button.can:hover{border-color:var(--gold,#c8aa6e);background:rgba(200,170,110,.08)}
.cm-row.mine,.cm-cand.mine{border-color:#19f0e0;background:rgba(25,240,224,.1)}
.cm-none{font-size:13px;padding:6px 8px}
.cm-new{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:12px}
.cm-new select{flex:1 1 220px;min-width:0;max-width:320px}

.mnt{min-height:100vh;display:grid;place-items:center;padding:24px;text-align:center}
.mnt-box{width:min(460px,100%);padding:32px 24px;border:1px solid rgba(200,170,110,.5);background:#06101f;color:#e8dcc4}
.mnt-box h1{margin:8px 0 10px;font-size:34px;line-height:1.1;color:var(--gold,#c8aa6e)}
.mnt-box p{margin:0 0 20px;opacity:.8}
.mnt-box details{font-size:13px;opacity:.85}
.mnt-box summary{cursor:pointer;opacity:.7}
.mnt-f{display:flex;gap:8px;margin-top:12px}
.mnt-f input{flex:1;min-width:0}
.mnt-bar{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;margin:10px 0;padding:8px 12px;border:1px solid rgba(255,70,85,.5);background:rgba(255,70,85,.08)}
.cm-tabs{display:flex;gap:6px;margin:0 0 12px}
.cm-tabs button{min-width:0}
.cm-note{margin:0 0 12px;font-size:13px;opacity:.8}
.cm-hs{display:flex;flex-direction:column;gap:2px;overflow-x:auto}
.cm-h{display:grid;grid-template-columns:minmax(110px,1.1fr) repeat(3,minmax(0,1fr));gap:8px;padding:7px 4px;font-size:13px;border-bottom:1px solid rgba(127,127,127,.2);min-width:480px}
.cm-h:last-child{border:0}
.cm-hh{font-size:12px;opacity:.7;text-transform:uppercase;letter-spacing:.05em}
.cm-bank{margin-left:auto;padding:4px 10px;border:1px solid rgba(200,170,110,.5);background:rgba(200,170,110,.08);font-size:14px;white-space:nowrap}
.cm-bank small{opacity:.7}
.cm-stk{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:0 0 12px;font-size:13px}
.cm-stk button{min-width:0;padding:3px 10px;font-size:13px}
.cm-sc2{font-size:13px;text-align:right;opacity:.85;white-space:nowrap}
.cm-scroll{max-height:360px;overflow:auto}
.cm-favs{display:flex;flex-wrap:wrap;gap:6px}
.cm-favs button{min-width:0}
.cm-favhint{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;margin:10px 0;padding:8px 12px;border:1px dashed rgba(200,170,110,.45);font-size:13px}
.cm-fs{margin:12px 0;padding:10px 12px;border:1px solid rgba(200,170,110,.4);background:rgba(127,127,127,.05)}
.cm-fh{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;font-size:14px}
.cm-fg{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
.cm-fav{display:grid;grid-template-columns:40px minmax(0,1fr) auto;grid-template-rows:auto 26px;gap:2px 10px;align-items:center;padding:8px;border:1px solid rgba(200,170,110,.25);color:var(--gold,#c8aa6e)}
.cm-fav>*:first-child{grid-row:1/3}
.cm-fi{display:flex;flex-direction:column;min-width:0;color:inherit}
.cm-fi strong{font-size:15px;color:var(--text,#e8dcc4);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;display:flex;align-items:center}
.cm-fi small,.cm-fd small{font-size:12px;opacity:.7;color:var(--text,#e8dcc4)}
.cm-fd{display:flex;flex-direction:column;align-items:flex-end;font-size:14px}
.cm-fd.up b{color:#19f0e0}
.cm-fd.down b{color:#ff4655}
.cm-spark{grid-column:2/4;width:100%;height:26px;color:var(--gold,#c8aa6e);opacity:.85}
.cm-hof{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin-bottom:6px}
.cm-rec{flex-direction:row;align-items:stretch;gap:12px}
.cm-rb{display:flex;flex-direction:column;gap:3px;min-width:0;flex:1}
.cm-rb .dim{margin-top:auto;padding-top:4px}
.cm-rec .cm-ic{align-self:flex-start}
.cm-rb small{font-size:12px;opacity:.7}
.cm-rb strong{font-size:20px;line-height:1.15;color:var(--gold,#c8aa6e)}
.cm-rw{display:flex;align-items:center;gap:7px;font-size:14px}
.lp-which{margin:0 0 12px;display:inline-flex}
.who .altsw,.rolecard h3 .altsw{margin-left:10px;vertical-align:middle}
.cmp-side{display:flex;flex-direction:column;gap:8px;flex:1;min-width:0}
.cmp-side select{width:100%}
.cmp-sw{display:flex}

/* Resumen de la semana: columnas fijas para que todo quede alineado en cada fila */
.wrap .wk-row{display:grid;grid-template-columns:minmax(170px,1.1fr) minmax(0,1.5fr) 150px 190px 120px;gap:14px;align-items:center}
.wrap .wk-row .wk-elo{text-align:left}
.wrap .wk-row .promo{justify-self:start}
.wrap .wk-row .delta{text-align:right;white-space:nowrap;min-width:0;flex:none}
@media (max-width:860px){
  .wrap .wk-row{grid-template-columns:minmax(0,1fr) auto;row-gap:4px}
  .wrap .wk-row .dim{grid-column:1;order:3}
  .wrap .wk-row .wk-elo{grid-column:2;order:4;text-align:right}
  .wrap .wk-row .promo{grid-column:1 / -1;order:5}
  .wrap .wk-row .promo.none{display:none}
}
/* Premios: dos grupos de 4 */
.awards.aw4{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;margin-bottom:22px}
/* Campeones del equipo: cuatro columnas */
.cards.teamc{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px}
/* Mapa de horarios */
.hm-grid{display:grid;grid-template-columns:46px repeat(24,minmax(0,1fr)) 90px;gap:5px;align-items:center}
.hm-grid i{display:block;height:34px;background:#c8aa6e}
.hm-grid i.peak{outline:2px solid #19f0e0;outline-offset:1px}
.hm-d,.hm-th{font-size:12px;opacity:.75}
.hm-th{text-align:right}
.hm-h{font-size:11px;opacity:.6;text-align:center;white-space:nowrap;overflow:visible}
.hm-tot{display:flex;flex-direction:column;align-items:stretch;gap:4px;font-size:13px}
.hm-tot b{font-weight:600;color:#c8aa6e;text-align:right}
.hm-tot u{display:block;height:3px;background:#19f0e0;opacity:.75}
.hm-hb{display:flex;align-items:flex-end;height:48px;margin-top:6px}
.hm-hb u{display:block;width:100%;background:rgba(25,240,224,.55)}
.hm .hsum{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;margin-top:22px;padding-top:20px;border-top:1px solid rgba(200,170,110,.35)}
.hm .hsum>div{padding:14px 16px;background:rgba(200,170,110,.06);border:1px solid rgba(200,170,110,.25)}
@media (max-width:1299px){.cards.teamc{grid-template-columns:repeat(2,minmax(0,1fr))}.awards.aw4{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (max-width:760px){
  .hm-grid{grid-template-columns:34px repeat(24,minmax(0,1fr));gap:3px}
  .hm-grid i{height:26px}.hm-tot,.hm-th{display:none}
  .hm-h:not(.m){visibility:hidden}
  .hm .hsum{grid-template-columns:repeat(2,minmax(0,1fr))}
}
@media (max-width:640px){.cards.teamc,.awards.aw4{grid-template-columns:minmax(0,1fr)}}

/* Panel de administración */
.admin{border-style:solid;padding:22px 24px;gap:18px}
.adm-head{display:flex;align-items:flex-end;justify-content:space-between;gap:14px;flex-wrap:wrap}
.adm-head h3{font-size:1.6rem;color:var(--gold-hi)}
.adm-head p{margin:2px 0 0}
.adm-chips{display:flex;gap:8px;flex-wrap:wrap}
.adm-chip{padding:3px 12px;border:1px solid var(--goldline);font-size:.82rem;color:var(--muted)}
.adm-chip.ok{color:var(--win);border-color:rgba(10,200,185,.5)}
.adm-chip.bad{color:var(--loss);border-color:rgba(232,64,87,.55)}
.adm-tabs{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));border:1px solid var(--goldline)}
.adm-tabs button{border:0;border-radius:0;padding:11px 8px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.adm-tabs button+button{border-left:1px solid var(--goldline)}
.adm-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;align-items:stretch}
.adm-grid.one{grid-template-columns:minmax(0,1fr)}
.adm-card{display:grid;align-content:start;gap:12px;padding:18px 20px;border:1px solid var(--goldline);background:rgba(9,20,40,.72);min-width:0}
.adm-card h4{font-family:var(--head);font-weight:400;font-size:1.2rem;color:var(--gold-hi);margin:0}
.adm-card.wide{grid-column:1 / -1}
.adm-help{margin:0;font-size:.9rem}
.adm-msg{margin:0;padding:8px 12px;border-left:3px solid var(--gold);background:rgba(200,170,110,.07);font-size:.92rem}
.adm-card .row input{flex:1 1 200px;min-width:0}
.adm-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px}
.adm-kpis>div{padding:14px 16px;border:1px solid var(--goldline);background:rgba(9,20,40,.72)}
.adm-kpis>div{display:flex;flex-direction:column;justify-content:center;gap:2px;min-height:86px}
.adm-kpis b{display:block;font-family:var(--body);font-weight:600;font-variant-numeric:lining-nums tabular-nums;font-size:1.55rem;color:var(--gold);line-height:1.15;white-space:nowrap}
.adm-kpis+.adm-card,.adm-kpis+.adm-grid{margin-top:16px}
.adm-kpis span{color:var(--muted);font-size:.84rem}
.adm-list{display:grid;border:1px solid var(--line)}
.adm-row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 14px;border-bottom:1px solid var(--line);flex-wrap:wrap}
.adm-row:last-child{border-bottom:0}
.adm-row small{display:block}
.adm-row .row{gap:8px}
.adm-row button,.adm-danger{padding:5px 12px;font-size:.86rem}
.adm-danger{border-color:rgba(232,64,87,.55);color:var(--loss)}
.adm-danger:hover{background:rgba(232,64,87,.1);border-color:var(--loss)}
.adm-tags{display:flex;gap:6px;flex-wrap:wrap}
.adm-tags em{font-style:normal;font-size:.76rem;padding:1px 8px;border:1px solid var(--goldline);color:var(--muted)}
.adm-tags em.ok{color:var(--win);border-color:rgba(10,200,185,.5)}
[data-theme="light"] .adm-card,[data-theme="light"] .adm-kpis>div{background:rgba(255,255,255,.8)}
@media (max-width:860px){
  .admin{padding:16px 14px}
  .adm-tabs{display:flex;overflow-x:auto}
  .adm-tabs button{flex:none;padding:11px 14px}
  .adm-grid{grid-template-columns:minmax(0,1fr)}
  .adm-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}
}

@media (max-width:1000px){.cm-goals{grid-template-columns:repeat(2,minmax(0,1fr))}.cm-hof{grid-template-columns:repeat(2,minmax(0,1fr))}.cm-fg{grid-template-columns:minmax(0,1fr)}.cm-bank{margin-left:0}}
@media (max-width:520px){.cm-goals{grid-template-columns:minmax(0,1fr)}.cm-tabs button{flex:1}.cm-hof{grid-template-columns:minmax(0,1fr)}}

.wrap .wk-row .promo{display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;width:152px;min-width:152px;white-space:nowrap;text-align:center}
.wrap .wk-row .promo.none{visibility:hidden}
.wrap .wk-row .wk-elo{display:inline-block;min-width:104px}
@media (max-width:720px){.wrap .wk-row .promo{width:auto;min-width:0}.wrap .wk-row .promo.none{display:none}}
.cm-goals{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin-bottom:6px}
.cm-goal2 .cm-gv{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap}
.cm-goal2 .cm-gv strong{font-size:26px;line-height:1;color:var(--gold,#c8aa6e)}
.cm-goal2 .cm-gv span{font-size:13px;opacity:.7}
.cm-bar2{height:8px}
.cm-st{font-size:12px;letter-spacing:.04em;text-transform:uppercase}
.cm-goal2.done .cm-bar b{background:#19f0e0}.cm-goal2.done .cm-st{color:#19f0e0}
.cm-goal2.ahead .cm-st{color:var(--gold,#c8aa6e)}
.cm-goal2.behind .cm-st{color:#ff4655}.cm-goal2.behind .cm-bar b{background:#ff4655}
.mnt-main{display:block;width:100%;margin:0 0 16px;padding:10px 12px}

@media (max-width:1000px){.cm-votes{grid-template-columns:minmax(0,1fr)}.cm-chs,.cm-chs.two{grid-template-columns:minmax(0,1fr)}}
@media (max-width:520px){.cm-two{grid-template-columns:minmax(0,1fr)}.cm-card{padding:12px}.cm-lfg{padding:8px 10px}.cm-row{grid-template-columns:minmax(0,84px) minmax(0,1fr) auto}}
`;
