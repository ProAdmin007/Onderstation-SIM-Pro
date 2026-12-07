
// ============================================================ opslaan en later verder spelen (vrije dienst en dag-/avonddienst)
// De toestand van de installatie wordt bewaard; geplande gebeurtenissen (reparaties, TenneT, monteurs) worden bij het hervatten
// opnieuw ingepland op basis van die toestand, want stukjes programma kun je niet opslaan.
var RESUMING=false;
const SAVE_KEY='osz-save',SAVE_V=2;
// opslagplekken: 'auto' (elke 2 min en bij afsluiten; dit is ook de plek van oudere opgeslagen spellen) en drie vaste plekken
const SAVE_SLOTS=['auto','1','2','3'],slotKey=k=>k==='auto'?SAVE_KEY:SAVE_KEY+'-'+k,slotName=k=>k==='auto'?'Automatisch':'Opslagplek '+k;
let SAVE_SLOT='auto';   // waar Ctrl+S naartoe schrijft: de plek waaruit je hervatte of laatst handmatig opsloeg
// oudere opgeslagen spellen stap voor stap omzetten naar de huidige opbouw
const SAVE_MIGRATE={1:d=>{for(const id in d.D||{}){const x=d.D[id];if(x.stuck){delete x.stuck;x.refusals=Math.max(1,x.refusals||0);}}d.LS??={busy:0,orders:[]};return d;}};
const BASE0=new Map(CONS.map(c=>[c.id,c.base]));   // normale belasting per afnemer (voor het opruimen van een lopend incident)
const KEYS={dev:['lr','lrLock','state','ops','wear','refusals','year','wearWarn','oil','tap','avr','fans','fanFail','blocked','resettable','blockText','blockKind','ratio','gas','hot'],
  feed:['eta','etaAt','aOff','aOffAt','lsOff','lsOffAt','lsManual','shed','called','relay','relayYear','relayKnown','fault','outFrac','clp','offSince','oc','temp','hotWarn','backfed','interruptible','base','unplanned','wait','wasOn'],
  lvg:['nul','pvTrip','ovAt','lsOff','lsOffAt','lsManual','shed','called','outFrac','lvf','backfed','cut','base','offSince','clp'],sec:['fault','located','temp','ovl','hot','spot','repairAt','meas'],
  st:['theft','burn','efFlag','tapLv','gs','eta','etaAt','aOff','aOffAt','ovFixed','flag','damaged','evac','fuse','genset','trOt','trWarn','unplanned','wait','wasOn','rtuUntil','rtuSnap']};
const grab=(o,keys)=>{const r={};keys.forEach(k=>{if(o[k]!==undefined)r[k]=o[k];});return r;};
const canSave=()=>['free','day','eve'].includes(GAME.mode)&&!GAME.ended&&!RP.on&&$('#intro').classList.contains('hidden');
// ---- werkopdracht: welk soort opdracht en met welke keuzes, zodat hij exact opnieuw te maken is
const TASKF={relayTask,cbMaintTask,thermoTask,stationTask,ringTask,lineTask,reserveTask,railTask,railBTask,feederTask};
function specOf(t){if(!t)return null;if(t.relayF)return['relayTask',t.relayF];if(t.cbm)return['cbMaintTask',t.cbm];if(t.hot)return['thermoTask',t.hot,t.route,t.temp];if(t.station)return['stationTask',t.station];
  if(t.sec)return['ringTask',t.sec];if(t.line)return['lineTask',t.line];if(t.tr)return['reserveTask',t.tr];if(t.bus==='RD')return['railTask'];if(t.bus==='RB')return['railBTask'];
  if(t.feeder)return['feederTask',t.feeder];return null;}
function taskSave(){const t=TASK;if(!t)return null;
  return{spec:t.aborted?null:specOf(t),origSpec:t.origSpec||null,i:t.i,code:t.code,until:t.steps.map(s=>s.until??null),found:!!t.found,kit:t.kit||null,approved:!!t.approved,briefMode:!!t.briefMode,tries:t.tries||0,brief:t.brief||null,
    aborted:t.aborted?{title:t.title,acts:t.steps.map(s=>s.act)}:null};}
function taskLoad(s){if(!s)return;
  if(s.aborted){const o=s.origSpec?TASKF[s.origSpec[0]](...s.origSpec.slice(1)):null;
    TASK={aborted:true,code:s.code,title:s.aborted.title,origSpec:s.origSpec,tr:o?.tr,feeder:o?.feeder,afterAbort:o?.afterAbort,i:s.i,
      desc:'De ploeg is van het werk gehaald. Zet de installatie terug in de normale toestand, in omgekeerde volgorde van het vrijschakelen.',
      steps:s.aborted.acts.map(([id,to])=>({t:'Herstel: '+actLabel(actKey([id,to])),act:[id,to],why:'Terug naar de normale situatie, in omgekeerde volgorde.',ok:()=>D[id].state===to}))};return;}
  if(!s.spec||!TASKF[s.spec[0]])return;const t=TASKF[s.spec[0]](...s.spec.slice(1));if(s.found&&t.reveal)t.reveal();if(s.kit&&t.kit){t.kit=s.kit;const w=t.steps.find(x=>/Relais vervangen/.test(x.t));if(w&&s.kit.verdict==='reject')w.wait=20;}
  t.code=s.code;t.i=s.i;briefInit(t);Object.assign(t,{approved:s.approved,briefMode:s.briefMode,tries:s.tries});if(s.brief)t.brief=s.brief;
  t.steps.forEach((st,k)=>{if(s.until[k]!=null)st.until=s.until[k];});TASK=t;
  const st=t.steps[t.i];if(st&&st.wait!=null&&st.until!=null&&t.crew){const c=t.crew();if(c)crewDispatch({...c,until:()=>!TASK||TASK.steps[TASK.i]!==st});}}
// ---- opslaan
function saveGame(silent,slot){if(!canSave())return false;slot=slot||(silent?'auto':SAVE_SLOT);
  const data={v:SAVE_V,slot,at:Date.now(),mode:GAME.mode,diff:GAME.diff,rly:JSON.parse(JSON.stringify(RLY)),mpUntil:MP_ACCESS.until,season:Object.keys(SEASONS).find(k=>SEASONS[k]===SEASON),
    SIM:{...grab(SIM,['t','speed','cml','incidents','tasksDone','nextEvent','nextTaskAt','interlock']),lines:JSON.parse(JSON.stringify(SIM.lines)),meppel:{...SIM.meppel}},
    GAME:{...grab(GAME,['score','stats','flags','marks','endT','t0','countdown','planCb','hold']),obj:GAME.obj.map(o=>o.state)},
    ho:GAME.handover?GAME.handover.items.map(i=>({id:i.id,done:!!i.done,f:grab(i,['L','until'])})):null,hoOp:GAME.handover?.op,
    D:Object.fromEntries(Object.values(D).map(d=>[d.id,grab(d,KEYS.dev)])),F:Object.fromEntries(FEEDERS.map(f=>[f.id,grab(f,KEYS.feed)])),
    LV:Object.fromEntries(LVG.map(g=>[g.id,grab(g,KEYS.lvg)])),SEC:Object.fromEntries(RING.secs.map(s=>[s.id,grab(s,KEYS.sec)])),
    ST:Object.fromEntries(RING.stations.map(s=>[s.id,grab(s,KEYS.st)])),BUSF:Object.keys(BUSF),
    WX:{type:WX.type,lock:WX.lock,next:WX.next,cur:{...WX.cur},cover:WX.cover},FLEX:FLEX.map(f=>({id:f.id,req:f.req,at:f.at,live:f.live,calls:f.calls,nf:f.nf,viol:f.viol,violEnd:f.violEnd,violN:f.violN})),PROT:JSON.parse(JSON.stringify(PROT)),
    TASK:taskSave(),taskSeq,taskCycle,INC:{next:INC.next,done:INC.done,active:INC.active?.def.id||null},PHONE:{...PHONE.stats},EF:EF.on,LS:{busy:GENSET.busy,orders:LS_ORDERS.map(o=>({...o}))},
    REC:{samples:REC.samples.slice(-600),events:REC.events.slice(-1500)},
    GIS:{m:Object.fromEntries(CABLES.map(c=>[c.id,c.moffen.map(m=>[m.d,m.x,m.z,m.year])])),w:Object.fromEntries(CABLES.filter(c=>c.work).map(c=>[c.id,c.work])),k:{next:KLIC.next,seq:KLIC.seq,jobs:KLIC.jobs.map(j=>({...j,c:j.c.id}))}}};
  try{localStorage.setItem(slotKey(slot),JSON.stringify(data));}catch(e){if(!silent)deny('Opslaan mislukt: niet genoeg ruimte in de browser');return false;}
  if(!silent){SAVE_SLOT=slot;pushAlarm(`💾 Spel opgeslagen in ${slotName(slot).toLowerCase()} (${MODES[GAME.mode].name}, ${fmtClock(SIM.t)})`,'ok');toastSaved(`Opgeslagen · ${slotName(slot)}`);}else toastSaved('Automatisch opgeslagen');return true;}
function toastSaved(t){const el=$('#saved');el.textContent='💾 '+t;el.classList.remove('show');void el.offsetWidth;el.classList.add('show');}
function readSave(slot='auto'){try{let d=JSON.parse(localStorage.getItem(slotKey(slot))||'null');if(!d||!MODES[d.mode]||!(d.v>=1&&d.v<=SAVE_V))return null;
  while(d.v<SAVE_V){d=SAVE_MIGRATE[d.v](d);d.v++;}return d;}catch(e){return null;}}
function deleteSave(slot='auto'){try{localStorage.removeItem(slotKey(slot));}catch(e){}}
const listSaves=()=>SAVE_SLOTS.map(k=>({k,d:readSave(k)})).filter(x=>x.d);
const saveInfo=d=>`${MODES[d.mode].name} · ${fmtClock(d.SIM.t)} · ${DIFFS[d.diff].label} · ${SEASONS[d.season].name} · score ${Math.round(d.GAME.score).toLocaleString('nl-NL')} · ${new Date(d.at).toLocaleString('nl-NL',{weekday:'short',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}`;
// keuzevenster: in welke plek opslaan?
function openSlots(){if(!canSave())return deny('Opslaan kan in de vrije dienst en in de dag- en avonddienst');
  $('#slotWin').innerHTML=`<div class="card pm"><div class="eyebrow">Spel opslaan</div><h2>Kies een opslagplek</h2>${SAVE_SLOTS.map(k=>{const d=readSave(k);return `<div class="slot"><div><b>${slotName(k)}</b><span>${d?saveInfo(d):'leeg'}${k==='auto'?'<br><i>wordt ook elke 2 minuten automatisch overschreven</i>':''}</span></div><button class="${k===SAVE_SLOT?'primary':''}" data-slot="${k}">${d?'Overschrijven':'Opslaan'}</button></div>`;}).join('')}<div class="rep-btns"><button data-slotclose>Annuleren</button></div></div>`;
  $('#slotWin').classList.remove('hidden');}
const slotsOpen=()=>!$('#slotWin').classList.contains('hidden');
function closeSlots(){$('#slotWin').classList.add('hidden');}
$('#slotWin').addEventListener('click',e=>{if(e.target.closest('[data-slotclose]')||e.target.id==='slotWin')return closeSlots();const b=e.target.closest('[data-slot]');if(!b)return;
  if(saveGame(false,b.dataset.slot)){closeSlots();closeMenu();}});
// ---- hervatten
function resumeGame(d){$('#intro').classList.add('hidden');SAVE_SLOT=d.slot||'auto';AudioSys.init();controls.autoRotate=false;
  GAME.diff=d.diff;GAME.season=d.season;RESUMING=true;try{applyMode(d.mode);}finally{RESUMING=false;}
  Object.assign(SIM,d.SIM);LINES.forEach(L=>Object.assign(SIM.lines[L],d.SIM.lines[L]));if(d.rly)Object.assign(RLY,d.rly);if(d.mpUntil!=null)MP_ACCESS.until=d.mpUntil;
  Object.assign(GAME,d.GAME,{obj:GAME.obj,ended:false});GAME.obj.forEach((o,k)=>{o.state=d.GAME.obj[k]??null;});
  if(d.ho){GAME.handover={op:d.hoOp,open:false,dev:[],items:d.ho.map(h=>{const o=Object.create(HO_POOL.find(x=>x.id===h.id));Object.assign(o,h.f);o.done=h.done;return o;})};}
  for(const id in d.D)if(D[id])Object.assign(D[id],d.D[id]);
  // oudere saves: een vastzittende schakelaar telt nu als één weigering
  Object.values(D).forEach(x=>{if(x.stuck){delete x.stuck;x.refusals=Math.max(1,x.refusals||0);}});
  FEEDERS.forEach(f=>Object.assign(f,d.F[f.id]||{}));LVG.forEach(g=>Object.assign(g,d.LV[g.id]||{}));
  RING.secs.forEach(s=>Object.assign(s,d.SEC[s.id]||{}));RING.stations.forEach(s=>Object.assign(s,d.ST[s.id]||{}));
  for(const k in BUSF)delete BUSF[k];d.BUSF.forEach(b=>BUSF[b]=true);
  setSeason(d.season);Object.assign(WX,d.WX);WX.cur={...d.WX.cur};applySnowCover?.();
  for(let i=FLEX.length-1;i>=0;i--)if(!FLEX_DEF.some(x=>x.id===FLEX[i].id))FLEX.splice(i,1);
  d.FLEX.forEach(s=>{const f=FLEX.find(x=>x.id===s.id);if(f){f.req=s.req;f.at=s.at;f.live=s.live??s.req;f.calls=s.calls||[];f.nf=s.nf||0;f.viol=s.viol||0;f.violEnd=s.violEnd||0;f.violN=s.violN||0;}});
  for(const k of ['f','ln','tr'])for(const id in d.PROT[k])if(PROT[k][id])Object.assign(PROT[k][id],d.PROT[k][id]);
  TASK=null;taskSeq=d.taskSeq;taskCycle=d.taskCycle;taskLoad(d.TASK);
  Object.assign(PHONE.stats,d.PHONE);EF.on=d.EF||null;if(d.LS){GENSET.busy=d.LS.busy;LS_ORDERS.splice(0,LS_ORDERS.length,...d.LS.orders);}REC.samples=d.REC.samples;REC.events=d.REC.events;REC.lastM=null;
  INC.next=d.INC.next;INC.done=d.INC.done;INC.active=null;if(d.INC.active)clearIncident(d.INC.active);
  if(d.GIS){CABLES.forEach(c=>{const m=d.GIS.m[c.id];if(m)c.moffen=m.map(([d,x,z,year])=>({d,x,z,year}));c.work=d.GIS.w?.[c.id]||null;if(c.work)digStart(c.work);});buildMofMesh();
    KLIC.next=d.GIS.k.next;KLIC.seq=d.GIS.k.seq;KLIC.jobs=d.GIS.k.jobs.map(j=>({...j,c:CABLES.find(c=>c.id===j.c)})).filter(j=>j.c);
    KLIC.jobs.forEach(j=>{if(j.state==='graaf')digStart(j);if(j.order&&!j.marked)addTimer(rnd(3,6),()=>klicMarked(j));});}
  resumeTimers();computeFlows();FEEDERS.concat(RING.stations).forEach(f=>{f.wasOn=EN.has(f.node);});
  updateSky(hourOf());refreshAll();renderTasks();setSpeed(d.SIM.speed||30);
  const v=VIEWPOS[0];flyTo(v[0].clone(),v[1].clone(),2);
  pushAlarm(`💾 Spel hervat: ${MODES[d.mode].name} (${DIFFS[d.diff].label}), opgeslagen ${new Date(d.at).toLocaleString('nl-NL',{weekday:'short',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}`,'ok');}
// een incident dat liep tijdens het opslaan: netjes afronden
function clearIncident(id){GAME.flags.scadaDown=false;GAME.flags.dcAlarm=false;GAME.flags.dcDanger=false;dcRestore();$('#scada').classList.remove('down');GAME.flags.mustOpen=null;GAME.flags.lineLimit=null;FIRE.on=false;if(INC_WATER)INC_WATER.visible=false;
  RING.stations.forEach(s=>{if(s.damaged||s.evac){s.damaged=false;s.evac=false;}if(s.genset&&TASK?.station!==s.id){s.genset=false;s.groups.forEach(g=>g.backfed=false);}});
  CONS.forEach(c=>{if(BASE0.has(c.id))c.base=BASE0.get(c.id);});D.T1.fanFail=false;
  const def=INCIDENTS.find(x=>x.id===id);pushAlarm(`Het incident “${def?def.name:id}” is tijdens het opslaan afgerond`,'info');}
// geplande gebeurtenissen opnieuw inplannen op basis van de opgeslagen toestand
function resumeTimers(){
  RING.stations.forEach(s=>{if(s.theft)crewDispatch({box:VIEWS[s.id].box,n:1,say:`Inbraak ${s.id}: schade opnemen`,until:()=>!s.theft});
    if(s.burn?.phase==='vervangen')crewDispatch({box:VIEWS[s.id].box,n:2,say:`Trafo ${s.id} vervangen`,until:()=>!s.burn});});
  FEEDERS.forEach(f=>{if(!f.fault)return;const F=f.fault,c=cableOf(f);if(F.spot?.known)digStart(F.spot);if(F.meas&&!F.spot?.known){measVan(c,F);addTimer(rnd(2,5),()=>measDone(c,F));}
    const repair=()=>{F.repairAt=F.repairAt>SIM.t?F.repairAt:SIM.t+rnd(25,55);addTimer(F.repairAt-SIM.t,()=>feederRepair(f));};
    if(f.fault.stage==='search')addTimer(rnd(4,10),()=>{if(!f.fault)return;f.fault.stage='isolated';f.outFrac=f.fault.frac;readyNotice(`Storingsdienst: fout in ${f.id} ${f.name} gevonden en weggeschakeld – ${f.cb} mag weer IN`,f.cb,()=>!D[f.cb].state);repair();});else repair();});
  RING.secs.forEach(s=>{if(!s.fault)return;if(!s.located)addTimer(rnd(4,10),()=>{if(s.fault){s.located=true;pushAlarm(`Storingsdienst: kabelfout gevonden tussen ${secName(s)} – isoleer de kabel en voed terug via het normaal-open punt`,'info');}});
    if(s.spot?.known)digStart(s.spot);if(s.meas&&!s.spot?.known){measVan(cableOf(s),s);addTimer(rnd(2,5),()=>measDone(cableOf(s),s));}
    s.repairAt=s.repairAt>SIM.t?s.repairAt:SIM.t+rnd(30,70);addTimer(s.repairAt-SIM.t,()=>ringRepair(s));});
  LINES.forEach(L=>{const ln=SIM.lines[L];if(!ln.avail&&!ln.maint)addTimer(rnd(8,20),()=>lineRestore(L));
    if(ln.maint&&ln.avail)addTimer(3,()=>{if(ln.maint&&ln.avail){ln.avail=false;ln.reason='vrijgeschakeld voor werkzaamheden';pushAlarm(`TenneT: lijn ${L} spanningsloos – aarden toegestaan`,'info');}});});
  TR.forEach(T=>{const t=D[T];if(t.blocked&&!t.resettable&&t.blockKind!=='temp')addTimer(rnd(15,35),()=>{if(!t.blocked)return;t.resettable=true;readyNotice(`${T}: inspectie gereed – reset blokkeerrelais 86`,T,()=>t.blocked);});});
  Object.keys(BUSF).forEach(b=>addTimer(rnd(15,30),()=>{delete BUSF[b];readyNotice(`Rail ${BUSES[b].nm}: fout verholpen – de rail mag weer onder spanning`,null);refreshAll();}));
  if(!SIM.meppel.avail)addTimer(rnd(5,15),()=>{Object.assign(SIM.meppel,{avail:true,reason:''});readyNotice('Netbeheer Noord: OS Meppel weer onder spanning',null);refreshAll();});
  RING.stations.forEach(s=>{if(s.fuse)addTimer(rnd(8,15),()=>{s.fuse=false;readyNotice(`${s.id}: nieuwe zekeringen geplaatst – ${s.id}-T mag weer dicht`,s.id+'-T',()=>!D[s.id+'-T'].state);});});
  LVG.forEach(g=>{if(!g.lvf)return;g.lvf.disp=false;addTimer(rnd(2,5),()=>g.lvf&&callFrom(g,'lv'));addTimer(90,()=>{if(!g.lvf)return;g.lvf=null;g.outFrac=0;pushAlarm(`Storingsdienst (0800-nummer): LS-storing ${g.st.id} ${g.name} verholpen`,'warn');});});}
// ---- automatisch opslaan: elke 2 minuten en bij het sluiten van de pagina
setInterval(()=>{if(canSave()&&!SIM.paused)saveGame(true);},120000);
addEventListener('beforeunload',()=>{if(canSave())saveGame(true);});
addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&(e.key==='s'||e.key==='S')){e.preventDefault();if(canSave())saveGame();else deny('Opslaan kan in de vrije dienst en in de dag- en avonddienst');}});
