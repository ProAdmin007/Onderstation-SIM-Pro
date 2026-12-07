
// ============================================================ trendgrafieken per meetwaarde (roadmap F14)
// Elke spelminuut (vanuit recTick) wordt een vaste set meetwaarden vastgelegd, tot 24 uur terug.
// Klik in SCADA op een meetwaarde (of op 📈 in het tabblad Kabels, of op een spanning in het LS-venster) voor het verloop,
// met de grenswaarden erin en een schatting wanneer de grens bij deze stijging bereikt wordt.
const TREND={t:[],s:{},key:null,range:4,defs:null,marked:false,hover:null};
const TREND_MAX=1440;
// definities: sleutel → naam, eenheid, decimalen, waarde (null = geen meting), grenzen en verwante reeksen (knoppen in het venster)
function trendDefs(){if(TREND.defs)return TREND.defs;const D2={},add=(k,o)=>{D2[k]=o;};
  const cab=[{v:CABLE.warn,lvl:'warn',t:'waarschuwing'},{v:CABLE.max,lvl:'crit',t:'max. 90 °C'}];
  TR.forEach(T=>{const g=['tr'+T,'to'+T];
    add('tr'+T,{name:`${T} · belasting`,short:'belasting',unit:'%',dec:0,g,get:()=>{const t=D[T];return EN.has(T+'h')?t.S/(t.fans&&!t.fanFail?t.rAF:t.rON)*100:null;},lim:()=>[{v:100,lvl:'crit',t:'nominaal vermogen'}]});
    add('to'+T,{name:`${T} · olietemperatuur`,short:'olie',unit:'°C',dec:0,g,get:()=>D[T].oil,lim:()=>[{v:90,lvl:'warn',t:'alarm'},{v:105,lvl:'crit',t:'gasvorming'}]});});
  add('bb',{name:'110 kV-rail · spanning',short:'spanning',unit:'kV',dec:1,get:()=>EN.has('BB')?FLOW.U110:null,lim:()=>[]});
  LINES.forEach(L=>add('ln'+L,{name:`Lijn ${L} ${SIM.lines[L].name} · vermogen`,short:'vermogen',unit:'MW',dec:1,get:()=>SIM.lines[L].avail?FLOW.lineP[L]:null,lim:()=>[]}));
  BUS_IDS.forEach(b=>{const B=BUSES[b];add(b,{name:`Rail ${B.nm} · spanning`,short:'spanning',unit:'kV',dec:2,get:()=>EN.has(b)?FLOW.U[b]:null,
    lim:()=>[{v:B.band[0],lvl:'warn',t:'ondergrens',lo:true},{v:B.band[1],lvl:'warn',t:'bovengrens'}]});});
  FEEDERS.forEach(f=>{const hasT=!f.gen,g=hasT?['fI'+f.id,'ft'+f.id]:null;
    add('fI'+f.id,{name:`${f.cb} ${f.name} · stroom`,short:'stroom',unit:'A',dec:0,g,get:()=>EN.has(f.node)?Math.abs(D[f.cb].I):null,lim:()=>[{v:f.rate*kA(f.bus),lvl:'crit',t:'rating'}]});
    if(hasT)add('ft'+f.id,{name:`${f.cb} ${f.name} · kabeltemperatuur`,short:'temperatuur',unit:'°C',dec:0,g,get:()=>f.temp??null,lim:()=>cab});});
  RING.secs.forEach(s=>{const g=['si'+s.id,'sk'+s.id],nm=secName(s);
    add('si'+s.id,{name:`Kabel ${nm} · stroom`,short:'stroom',unit:'A',dec:0,g,get:()=>EN.has(s.node)&&!s.fault?s.I:null,lim:()=>[{v:s.rate,lvl:'crit',t:'rating'}]});
    add('sk'+s.id,{name:`Kabel ${nm} · temperatuur`,short:'temperatuur',unit:'°C',dec:0,g,get:()=>s.temp??null,lim:()=>cab});});
  RING.stations.forEach(s=>{const g=['sl'+s.id,'su'+s.id];
    add('sl'+s.id,{name:`${s.id} ${s.name} · distributietrafo`,short:'trafobelasting',unit:'%',dec:0,g,get:()=>EN.has(s.node+'v')?Math.abs(s.trLoad||0)*100:null,lim:()=>[{v:100,lvl:'crit',t:`${s.kva} kVA`}]});
    add('su'+s.id,{name:`${s.id} ${s.name} · spanning 10 kV`,short:'spanning',unit:'kV',dec:2,g,get:()=>EN.has(s.node)?nodeU(s.node):null,lim:()=>[{v:9.9,lvl:'warn',t:'te laag',lo:true}]});});
  LVG.filter(x=>x.cust>0&&x.kind!=='ovl').forEach(x=>add('lu'+x.id,{name:`${x.st.id} ${x.name} · spanning LS`,short:'spanning',unit:'V',dec:0,get:()=>x.U||null,
    lim:()=>[{v:U_MIN,lvl:'crit',t:'min. 207 V',lo:true},{v:U_MAX,lvl:'crit',t:'max. 253 V'}]}));
  return TREND.defs=D2;}
// sleutel van een meetwaarde in het SCADA-schema (data-m) naar een trendreeks
function trendKeyOf(m){const d=trendDefs();if(d[m])return m;let r;
  if((r=m.match(/^stp(.+)$/)))return 'sl'+r[1];if((r=m.match(/^stu(.+)$/)))return 'su'+r[1];if((r=m.match(/^fa(.+)$/))&&d['fI'+r[1]])return 'fI'+r[1];
  if((r=m.match(/^f(.+)$/))&&d['fI'+r[1]])return 'fI'+r[1];return null;}
// vastleggen (elke spelminuut, vanuit recTick in 07h-replay.js)
function trendTick(){const d=trendDefs();TREND.t.push(SIM.t);
  for(const k in d){let v=null;try{v=d[k].get();}catch(e){}(TREND.s[k]??=[]).push(v==null||!isFinite(v)?null:+v);}
  if(TREND.t.length>TREND_MAX){TREND.t.shift();for(const k in TREND.s)TREND.s[k].shift();}
  if(!TREND.marked){TREND.marked=true;document.querySelectorAll('#sld [data-m]').forEach(el=>{if(trendKeyOf(el.dataset.m))el.classList.add('trk');});}
  if(trendOpen())renderTrend();}
// stijging over de laatste 15 minuten (kleinste kwadraten), per minuut
function trendSlope(ts,vs){const P=[];for(let i=ts.length-1;i>=0&&ts[i]>=ts[ts.length-1]-15;i--)if(vs[i]!=null)P.push([ts[i],vs[i]]);if(P.length<5)return 0;
  const n=P.length,mx=P.reduce((a,p)=>a+p[0],0)/n,my=P.reduce((a,p)=>a+p[1],0)/n;let sxy=0,sxx=0;P.forEach(([x,y])=>{sxy+=(x-mx)*(y-my);sxx+=(x-mx)**2;});return sxx?sxy/sxx:0;}
// wanneer wordt een grens bereikt bij deze stijging of daling?
function trendEta(def,v,sl){if(v==null||Math.abs(sl)<1e-4)return null;let best=null;
  for(const L of def.lim()){const up=L.v>v&&sl>0&&!L.lo,dn=L.v<v&&sl<0&&L.lo;if(!up&&!dn)continue;const m=(L.v-v)/sl;if(m>0&&m<=240&&(!best||m<best.m))best={m,L};}return best;}
const trendFmt=(def,v)=>v==null?'—':v.toFixed(def.dec).replace('.',',');
const trendOpen=()=>!$('#trendWin').classList.contains('hidden');
function openTrend(k){if(!trendDefs()[k])return;TREND.key=k;TREND.hover=null;$('#trendWin').classList.remove('hidden');renderTrend();}
function closeTrend(){$('#trendWin').classList.add('hidden');TREND.key=null;}
// ---- grafiek: één lijn, grenslijnen (waarschuwing oranje, grens rood) met label, kruisdraad en tooltip
function renderTrend(){const el=$('#trendWin'),def=trendDefs()[TREND.key];if(!el||!def)return;
  const now=SIM.t,t0=now-TREND.range*60,ts=[],vs=[];TREND.t.forEach((t,i)=>{if(t>=t0){ts.push(t);vs.push(TREND.s[TREND.key]?.[i]??null);}});
  const cur=(()=>{try{return def.get();}catch(e){return null;}})(),lims=def.lim(),W=420,H=170,L=44,R=10,T=10,B=22,pw=W-L-R,ph=H-T-B;
  const vals=vs.filter(v=>v!=null);let lo=Math.min(...vals,...lims.map(l=>l.v)),hi=Math.max(...vals,...lims.map(l=>l.v));if(!isFinite(lo)){lo=0;hi=1;}
  if(hi-lo<1e-6){hi+=1;lo-=1;}const pad=(hi-lo)*0.08;lo-=pad;hi+=pad;
  const x=t=>L+(t-t0)/(now-t0||1)*pw,y=v=>T+(1-(v-lo)/(hi-lo))*ph;
  // assen: 4 waarden op de y-as, uren op de x-as
  const step=(()=>{const raw=(hi-lo)/4,p=10**Math.floor(Math.log10(raw)),m=raw/p;return (m<1.5?1:m<3.5?2:m<7.5?5:10)*p;})(),yt=[];for(let v=Math.ceil(lo/step)*step;v<=hi;v+=step)yt.push(v);
  const hstep=TREND.range<=1?15:TREND.range<=4?60:TREND.range<=12?120:240,xt=[];for(let t=Math.ceil(t0/hstep)*hstep;t<=now;t+=hstep)xt.push(t);
  const dec=step<0.1?2:step<1?1:0,o=[];
  yt.forEach(v=>o.push(`<line x1="${L}" x2="${W-R}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" class="tg-grid"/><text x="${L-5}" y="${(y(v)+3).toFixed(1)}" text-anchor="end" class="tg-ax">${v.toFixed(dec).replace('.',',')}</text>`));
  xt.forEach(t=>o.push(`<text x="${x(t).toFixed(1)}" y="${H-6}" text-anchor="middle" class="tg-ax">${fmtClock(t)}</text>`));
  // grenslijnen: labels die te dicht bij elkaar liggen afwisselend rechts en links
  let prevY=-99,side=0;[...lims].sort((a,b)=>b.v-a.v).forEach(l=>{const yy=y(l.v);side=Math.abs(yy-prevY)<12?1-side:0;prevY=yy;
    o.push(`<line x1="${L}" x2="${W-R}" y1="${yy.toFixed(1)}" y2="${yy.toFixed(1)}" class="tg-lim ${l.lvl}"/><text x="${side?L+4:W-R-2}" y="${(yy-3).toFixed(1)}" text-anchor="${side?'start':'end'}" class="tg-ax">${l.t} · ${trendFmt(def,l.v)}</text>`);});
  // lijn met onderbrekingen waar geen meting was
  let d='',pen=false;ts.forEach((t,i)=>{const v=vs[i];if(v==null){pen=false;return;}d+=`${pen?'L':'M'}${x(t).toFixed(1)},${y(v).toFixed(1)}`;pen=true;});
  o.push(`<path d="${d}" class="tg-line"/>`);
  const li=vs.length-1;if(li>=0&&vs[li]!=null)o.push(`<circle cx="${x(ts[li]).toFixed(1)}" cy="${y(vs[li]).toFixed(1)}" r="4" class="tg-dot"/>`);
  const hv=TREND.hover;if(hv!=null&&ts.length){let bi=0;ts.forEach((t,i)=>{if(Math.abs(t-hv)<Math.abs(ts[bi]-hv))bi=i;});const hx=x(ts[bi]).toFixed(1),v=vs[bi];
    o.push(`<line x1="${hx}" x2="${hx}" y1="${T}" y2="${T+ph}" class="tg-cross"/>`);if(v!=null)o.push(`<circle cx="${hx}" cy="${y(v).toFixed(1)}" r="4" class="tg-dot"/>`);
    const tx=Math.min(+hx+8,W-R-96),ty=v==null?T+2:Math.max(T+16,Math.min(T+ph-32,y(v)-40));o.push(`<rect x="${tx}" y="${ty}" width="94" height="30" rx="5" class="tg-tip"/><text x="${tx+6}" y="${ty+12}" class="tg-ax">${fmtClock(ts[bi])}</text><text x="${tx+6}" y="${ty+25}" class="tg-tv">${trendFmt(def,v)} ${def.unit}</text>`);}
  o.push(`<rect x="${L}" y="${T}" width="${pw}" height="${ph}" fill="transparent" class="tg-hit"/>`);
  // kop: huidige waarde, status en verwachting
  const over=cur!=null&&lims.find(l=>l.lvl==='crit'&&(l.lo?cur<l.v:cur>l.v)),warn=!over&&cur!=null&&lims.find(l=>l.lvl==='warn'&&(l.lo?cur<l.v:cur>l.v));
  const sl=trendSlope(TREND.t,TREND.s[TREND.key]||[]),eta=over?null:trendEta(def,cur,sl);
  const st=over?`<span class="tg-st crit">⛔ ${over.lo?'onder':'boven'} de grens: ${over.t}</span>`:warn?`<span class="tg-st warn">⚠ ${warn.t}</span>`:cur==null?'<span class="tg-st dl">geen meting (spanningsloos)</span>':'<span class="tg-st ok">✓ binnen de grenzen</span>';
  const trendTxt=Math.abs(sl)<1e-4?'stabiel':`${sl>0?'↗ stijgt':'↘ daalt'} ${Math.abs(sl*60).toFixed(def.dec?def.dec:1).replace('.',',')} ${def.unit} per uur`;
  const etaTxt=eta?`<div class="tg-eta">⏱ Bij deze ${sl>0?'stijging':'daling'} is de grens <b>${eta.L.t}</b> (${trendFmt(def,eta.L.v)} ${def.unit}) bereikt rond <b>${fmtClock(now+eta.m)}</b>, over ±${Math.round(eta.m)} min.</div>`:'';
  const rel=def.g?`<div class="tg-rel">${def.g.map(k=>`<button class="mini ${k===TREND.key?'on':''}" data-tgk="${k}">${trendDefs()[k].short}</button>`).join('')}</div>`:'';
  el.innerHTML=`<div class="tg-h" data-tgdrag><b>📈 ${def.name}</b><button class="mini" data-tgx title="Sluiten (Esc)">✕</button></div>
    <div class="tg-now"><span class="tg-v">${trendFmt(def,cur)}<small> ${def.unit}</small></span>${st}<span class="tg-tr">${trendTxt}</span></div>${etaTxt}
    ${ts.length<2?'<div class="tg-empty">Nog te weinig gegevens: de trend vult zich elke spelminuut vanaf het begin van de dienst.</div>':`<svg viewBox="0 0 ${W} ${H}" class="tg-svg">${o.join('')}</svg>`}
    <div class="tg-foot">${rel}<div class="tg-rng">${[1,4,12,24].map(h=>`<button class="mini ${TREND.range===h?'on':''}" data-tgr="${h}">${h} u</button>`).join('')}</div></div>`;}
// ---- bediening: klik op een meetwaarde, knoppen, slepen en hover
document.addEventListener('click',e=>{const t=e.target.closest('[data-trend]')||e.target.closest('#sld [data-m]');if(!t)return;
  const k=t.dataset.trend||trendKeyOf(t.dataset.m);if(!k||!trendDefs()[k])return;e.stopPropagation();e.preventDefault();openTrend(k);},true);
$('#trendWin').addEventListener('click',e=>{if(e.target.closest('[data-tgx]'))return closeTrend();const r=e.target.closest('[data-tgr]');if(r){TREND.range=+r.dataset.tgr;return renderTrend();}
  const k=e.target.closest('[data-tgk]');if(k){TREND.key=k.dataset.tgk;renderTrend();}});
$('#trendWin').addEventListener('pointermove',e=>{const sv=e.target.closest('.tg-svg');if(!sv){if(TREND.hover!=null){TREND.hover=null;renderTrend();}return;}
  const b=sv.getBoundingClientRect(),px=(e.clientX-b.left)/b.width*420;if(px<44||px>410){if(TREND.hover!=null){TREND.hover=null;renderTrend();}return;}
  TREND.hover=SIM.t-TREND.range*60+(px-44)/366*TREND.range*60;renderTrend();});
$('#trendWin').addEventListener('pointerleave',()=>{TREND.hover=null;if(trendOpen())renderTrend();});
(()=>{let dr=null;const w=$('#trendWin');w.addEventListener('pointerdown',e=>{if(!e.target.closest('[data-tgdrag]')||e.target.closest('button'))return;const r=w.getBoundingClientRect();dr={dx:e.clientX-r.left,dy:e.clientY-r.top};w.setPointerCapture(e.pointerId);});
  w.addEventListener('pointermove',e=>{if(!dr)return;w.style.left=Math.max(0,Math.min(innerWidth-120,e.clientX-dr.dx))+'px';w.style.top=Math.max(0,Math.min(innerHeight-40,e.clientY-dr.dy))+'px';w.style.right='auto';w.style.bottom='auto';});
  w.addEventListener('pointerup',()=>{dr=null;});})();
addEventListener('keydown',e=>{if(e.key==='Escape'&&trendOpen()&&!document.querySelector('#explWin:not(.hidden)')){e.stopImmediatePropagation();closeTrend();}});
