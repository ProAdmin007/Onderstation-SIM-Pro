
// ============================================================ markeringen in SCADA en onbetrouwbare standen (roadmap F9)
// Markeringen: een veld (bay) markeren als 'in werkzaamheden', 'geaard' of 'niet schakelen'. Een gemarkeerd veld is niet via SCADA te bedienen,
// alleen ter plaatse. De markering staat als badge in het schema en in het veldpaneel. Bewaard in GAME.marks (bay → soort).
// Onbetrouwbare standen: valt de verbinding met de RTU van een MS-station weg, dan toont SCADA de laatst bekende standen met een vraagteken,
// zijn de meetwaarden onbekend en kan er op afstand niet geschakeld worden. Wat er intussen echt gebeurt, zie je pas als de verbinding terug is.
var SCADA_MARKS={werk:{icon:'🔧',name:'In werkzaamheden',tip:'Er wordt aan dit veld gewerkt'},aarde:{icon:'⏚',name:'Geaard',tip:'Werkplek geaard – niet inschakelen'},nietsch:{icon:'⛔',name:'Niet schakelen',tip:'Niet schakelen zonder overleg'}};
var SW_TYPES=['cb','ds','es','lbs','lvs'];   // var: SCADA kan getekend worden voordat dit bestand geladen is
function markOf(id){const b=D[id]?.bay;return b?GAME.marks?.[b]||null:null;}
function setMark(id,kind){const d=D[id];if(!d?.bay)return;GAME.marks??={};const b=d.bay,old=GAME.marks[b];if(old===(kind||undefined))return;
  if(kind)GAME.marks[b]=kind;else delete GAME.marks[b];
  pushAlarm(kind?`Markering ${SCADA_MARKS[kind].icon} ${SCADA_MARKS[kind].name} op veld ${b} – bedienen via SCADA geblokkeerd`:`Markering op veld ${b} verwijderd`,'op');
  renderDevPanel();updateSLD();}
// ---- RTU-verbinding van een MS-station
function rtuDown(s){return !!s&&(s.rtuUntil||0)>SIM.t;}
function rtuStationOf(id){const b=D[id]?.bay;return b?RING.stations.find(s=>s.id===b):null;}
function rtuFail(stId,min){const c=RING.stations.filter(s=>!rtuDown(s)&&!s.damaged&&(!stId||s.id===stId));if(!c.length)return null;const s=pick(c);
  s.rtuUntil=SIM.t+(min??rnd(30,60));s.rtuSnap={};Object.values(D).forEach(d=>{if(d.bay===s.id&&SW_TYPES.includes(d.type))s.rtuSnap[d.id]=d.state;});
  SLD.rtuNodes=null;SLD.rtuAny=true;GAME.stats.rtu=(GAME.stats.rtu||0)+1;
  pushAlarm(`RTU ${s.id} ${s.name}: geen verbinding (glasvezel en LTE weg) – standen en meetwaarden van ${s.id} zijn onbetrouwbaar (?) en schakelen op afstand kan niet. Monteur onderweg, verwacht hersteld rond ${fmtClock(s.rtuUntil)}`,'warn');
  updateSLD();return s;}
// nodes van stations zonder verbinding (voor nodeClass: grijs gestippeld)
function rtuNodes(){if(SLD.rtuNodes)return SLD.rtuNodes;const n=new Set();RING.stations.forEach(s=>{if(!rtuDown(s))return;[s.node,s.node+'t',s.node+'v',...s.groups.map(g=>g.node)].forEach(x=>n.add(x));});return SLD.rtuNodes=n;}
// stand zoals SCADA hem toont (laatst bekend bij een RTU-storing)
function shownState(id){const s=rtuStationOf(id);return rtuDown(s)&&s.rtuSnap&&id in s.rtuSnap?s.rtuSnap[id]:D[id].state;}
// blokkade voor bedienen via SCADA (aangeroepen vanuit operate)
function markBlock(id,loc){if(loc||SIM.localTest)return null;const s=rtuStationOf(id);
  if(rtuDown(s))return `Geen verbinding met de RTU van ${s.id} – de standen in SCADA zijn onbetrouwbaar en schakelen op afstand kan niet. Loop erheen (V) en bedien ter plaatse`;
  const m=markOf(id);if(m)return `Veld ${D[id].bay} is gemarkeerd als ${SCADA_MARKS[m].icon} ${SCADA_MARKS[m].name} – bedienen via SCADA is geblokkeerd. Haal eerst de markering weg (veldpaneel)`;return null;}
// verbinding terug: vergelijken met wat SCADA liet zien
function markTick(){SLD.rtuAny=RING.stations.some(rtuDown);RING.stations.forEach(s=>{if(!s.rtuUntil||rtuDown(s))return;const snap=s.rtuSnap||{};s.rtuUntil=0;s.rtuSnap=null;SLD.rtuNodes=null;
  const diff=Object.keys(snap).filter(id=>D[id].state!==snap[id]);
  readyNotice(`RTU ${s.id}: verbinding hersteld – SCADA is weer actueel${diff.length?`. Let op: ${diff.map(id=>`${id} is nu ${D[id].state?'dicht/in':'open/uit'}`).join(', ')}`:''}`,null);updateSLD();});}
// ---- tekenen: badges bij gemarkeerde velden, vraagtekens en onbekende meetwaarden bij een RTU-storing
function markRender(){const svg=$('#sld');if(!svg||!SW_TYPES||!D)return;
  for(const [id,els] of Object.entries(SLD.devs)){const d=D[id];if(!SW_TYPES.includes(d.type))continue;const m=markOf(id),unk=rtuDown(rtuStationOf(id)),key=(m||'')+(unk?'?':'');
    els.forEach(el=>{el.classList.toggle('unk',unk);el.classList.toggle('marked',!!m);if(el.dataset.mk===key)return;el.querySelector(':scope>.mkb')?.remove();if(!key){el.dataset.mk='';return;}
      let bb;try{bb=el.getBBox();}catch(e){return;}if(!bb.width&&!bb.height)return;el.dataset.mk=key;const t=document.createElementNS('http://www.w3.org/2000/svg','text');t.setAttribute('class','mkb'+(m?' '+m:'')+(unk?' unkb':''));
      t.setAttribute('x',(bb.x+bb.width+1).toFixed(1));t.setAttribute('y',(bb.y+8).toFixed(1));t.textContent=(m?SCADA_MARKS[m].icon:'')+(unk?'?':'');el.appendChild(t);});}
  RING.stations.forEach(s=>{if(!rtuDown(s))return;setM('stp'+s.id,'? MW','unkm');setM('stu'+s.id,'? kV','unkm');setM('fi'+s.id,'');});}
// ---- veldpaneel: markeerknoppen
function markButtons(d){if(!d?.bay||!SW_TYPES.includes(d.type))return '';const m=markOf(d.id),s=rtuStationOf(d.id);
  return `<div class="dp-mark"><span>Markering veld ${d.bay}</span>${Object.entries(SCADA_MARKS).map(([k,v])=>`<button class="mini ${m===k?'on':''}" data-mark="${k}" title="${v.tip}">${v.icon} ${v.name}</button>`).join('')}${m?'<button class="mini" data-mark="" title="Markering weghalen">✕</button>':''}</div>
    ${rtuDown(s)?`<div class="dp-unk">? Geen verbinding met de RTU van ${s.id}: de stand hierboven is de laatst bekende, niet per se de echte.</div>`:''}`;}
document.addEventListener('click',e=>{const b=e.target.closest('#devpanel [data-mark]');if(!b||!SEL)return;setMark(SEL,b.dataset.mark||null);});
// ---- Lopende storingen
function markFaults(add){RING.stations.forEach(s=>{if(rtuDown(s))add('rtu'+s.id,'warn',`RTU ${s.id}: geen verbinding`,`standen en metingen onbetrouwbaar (?) – schakelen alleen ter plaatse · hersteld rond ${fmtClock(s.rtuUntil)}`,{tab:'R',dev:s.id+'-R'});});}
