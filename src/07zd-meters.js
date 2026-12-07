
// ============================================================ slimme meters: last-gasp meldingen en de spanning per adres
// Elke LS-groep heeft een rij meters langs de LS-kabel (f = plek langs de kabel, 0 = MS-station, 1 = eind van de straat).
// Valt een deel van de straat uit (LS-storing), dan sturen de meters achter de fout een laatste bericht (last gasp):
// na ±1 minuut staat de storing in de alarmen en in Lopende storingen, nog voordat de eerste klant belt.
// De telefoon blijft nodig voor wat de meters niet zien, zoals een storing in de eigen installatie (de meter heeft dan gewoon spanning).
const METER={reach:0.8};   // deel van de meters waarvan het last-gasp bericht aankomt
// vaste reeks per groep (zelfde adressen bij elk spel)
function meterRand(s){let h=2166136261;for(const ch of s)h=Math.imul(h^ch.charCodeAt(0),16777619);
  return ()=>{h=Math.imul(h^(h>>>15),2246822507);h^=h>>>13;return (h>>>0)/4294967296;};}
function meters(g){if(g.meters)return g.meters;const r=meterRand(g.id),m=g.name.match(/^(Woningen|Appartementen) (.+)$/),out=[];
  if(m){const n=clamp(Math.round(g.cust/35),5,12);for(let i=0;i<n;i++){const f=(i+0.6)/n*0.95+r()*0.04;out.push({addr:`${m[2]} ${Math.round(2+f*120+r()*3)}`,f,n:(r()-0.5)*2.5});}}
  else{const n=g.cust>3?2:1;for(let i=0;i<n;i++)out.push({addr:n>1?`${g.name} (${i?'hal':'kantoor'})`:g.name,f:0.5+i*0.4,n:(r()-0.5)*2});}
  return g.meters=out;}
// spanning aan het begin van de straat (LS-rail van het MS-station)
function lvBusU(g){const src=lvSource(g);if(!src||!EN.has(g.node))return 0;return U_NOM*1.044*((FLOW.UN?.[src.node]||10.5)/10.5)*(1+0.025*src.tapLv);}
// spanning op één meter: tussen de rail en het eind van de straat; achter een LS-storing 0 V
function meterU(g,m){if(g.backfed&&g.st?.gs?.state==='aan')return 231+m.n*0.3;if(!g.U)return 0;if(g.lvf&&m.f>1-g.lvf.frac)return 0;
  const u0=lvBusU(g)||g.U,u=u0+(g.U-u0)*m.f+m.n;return g.nul&&m.f>g.nul.f0?u*nulFactor(g,m):u;}
const meterCol=(g,u)=>u<1?(g.lvf?.gasp?'#ff3b3b':'#7a828a'):u>U_MAX||u<U_MIN?'#ff3b3b':u>248||u<212?'#ff9a2a':'#3fcf72';
function meterRange(g){const us=meters(g).map(m=>meterU(g,m)).filter(u=>u>0);return us.length?[Math.round(Math.min(...us)),Math.round(Math.max(...us))]:null;}
// ---- last gasp: één melding per LS-storing, niet als SCADA de uitval al ziet (dan is het MS-net de oorzaak)
function meterTick(dm){nulTick(dm);LVG.forEach(g=>{const L=g.lvf;if(!L||L.theft||L.gasp||SIM.t-L.at<1||knownOut(g))return;
  L.gasp=SIM.t;L.gn=Math.max(1,Math.round(g.cust*L.frac*METER.reach));GAME.stats.gasp=(GAME.stats.gasp||0)+1;
  pushAlarm(`📶 Slimme meters: ${L.gn} last-gasp meldingen uit ${g.st.id} ${g.name} – vermoedelijk een LS-storing in LS-veld ${g.id}. Stuur een monteur (LS-venster, N)`,'warn');});}
// voor Lopende storingen (07u-faults.js)
function meterFaults(add){nulFaults(add);LVG.forEach(g=>{const L=g.lvf;if(!L?.gasp||L.theft||knownOut(g))return;
  add('mg'+g.id,'warn',`LS-storing ${g.st.id} ${g.name}`,`📶 ${L.gn} slimme meters zonder spanning (last gasp)${L.disp?' · monteur onderweg':' · stuur een monteur (LS-venster, N)'}`,{tab:'L'},Math.round(g.cust*L.frac));});}
// monteur sturen vanuit het LS-venster
// id = een LS-groep (knop in het LS-venster) of een MS-station
function meterDispatch(id){const g=LVG.find(x=>x.id===id),s=g?g.st:RING.stations.find(x=>x.id===id);if(!s)return;
  if(g?.nul)return void nulDispatch(s,null,g);if(s.groups.some(x=>x.lvf?.disp))return deny('Er is al een monteur onderweg');dispatchLV(s.id,null);}
// ---- meter uitlezen tijdens een telefoongesprek: welke spanning ziet de meter van de beller?
function meterRead(c){const g=c.g,ms=meters(g);
  if(c.mi==null){const dead=g.lvf?ms.map((m,i)=>i).filter(i=>ms[i].f>1-g.lvf.frac):[];const bad=g.nul?ms.map((m,i)=>i).filter(i=>ms[i].f>g.nul.f0&&Math.abs(nulFactor(g,ms[i])-1)>0.15):[];c.mi=c.kind==='lv'&&dead.length?pick(dead):c.kind==='nul'&&bad.length?pick(bad):c.kind==='pv'?ms.length-1:Math.floor(Math.random()*ms.length);}
  const u=Math.round(meterU(g,ms[c.mi]));
  return u<1?`<b class="bad">0 V</b> – de meter heeft geen spanning${g.lvf?.gasp?` (last gasp om ${fmtClock(g.lvf.gasp)})`:''}`
    :u>U_MAX?`<b class="bad">${u} V</b> – boven de 253 V`
    :u<U_MIN?`<b class="bad">${u} V</b> – onder de 207 V`
    :`<b style="color:var(--green)">${u} V</b> – de meter heeft gewoon spanning`;}
// ---- kabeltablet: meters als stipjes langs de LS-kabels en een lijstje in de kabelkaart
function meterDraw(g2,cv){if(!TAB.layers.meter||!TAB.layers.ls||TAB.zoom<1.4)return;
  for(const c of CABLES){if(c.kind!=='ls'||!cableVisible(c))continue;const L=polyLen(c.pts);
    for(const m of meters(c.g)){const [x,z]=polyAt(c.pts,m.f*L),[a,b]=tabXY(x,z,cv);if(a<-4||b<-4||a>cv.lw+4||b>cv.lh+4)continue;
      g2.fillStyle=meterCol(c.g,meterU(c.g,m));g2.strokeStyle='#1c2228';g2.lineWidth=1;g2.beginPath();g2.arc(a,b,2.8,0,7);g2.fill();g2.stroke();}}}
function meterCard(c){if(c.kind!=='ls')return '';const g=c.g,ms=meters(g);
  return `<div class="gt-meters"><b>📶 Slimme meters</b>${g.lvf?.gasp?` <span style="color:#ff3b3b">· last gasp ${fmtClock(g.lvf.gasp)}</span>`:''}<table>${ms.map(m=>{const u=meterU(g,m);
    return `<tr><td>${m.addr}</td><td style="color:${meterCol(g,u)};text-align:right"><b>${u<1?'0 V':Math.round(u)+' V'}</b></td></tr>`;}).join('')}</table><small>Grens 207–253 V (EN 50160). Verder van het station = meer spanningsverschil.</small></div>`;}
