
// ============================================================ use cases: kabel verzwaren, storing oplossen, nieuwe klanten aansluiten
// Begeleid zoals een les (stappen links, met besluitkaarten), en het werk is zichtbaar in de wereld: een sleuf langs het tracé,
// een kabelhaspel, graafmachines, een nieuwbouwwijk die verrijst en 's avonds verlicht is.
const UC={};   // toestand van de lopende use case (keuze, werk, nieuwbouw, ongedaan te maken netwijzigingen)
const UCM={soil:mat({color:0x4a3b2c,roughness:1}),sand:mat({color:0xc9b48a,roughness:1}),asph:mat({color:0x26282b,roughness:0.8}),
  cable:mat({color:0xb3141c,roughness:0.5}),drum:mat({color:0x8a6a3c,roughness:0.85}),post:mat({color:0xd8262c,roughness:0.6}),
  brick:[mat({color:0x9a5a44,roughness:0.85}),mat({color:0x7f6a5a,roughness:0.85})],roof:mat({color:0x3a3d42,roughness:0.7}),
  pv:mat({color:0x1d2a44,roughness:0.25,metalness:0.4}),frame:mat({color:0xe8e8e2,roughness:0.6}),
  win:mat({color:0x2a3442,roughness:0.2,emissive:0xffd59a,emissiveIntensity:0}),fence:mat({color:0xb9bec2,roughness:0.6,transparent:true,opacity:0.45}),
  crane:mat({color:0xe2b714,roughness:0.55,metalness:0.2}),hall:mat({color:0xd9d2c3,roughness:0.85})};
const ucStep=(i,j)=>`<span class="uc-st">${i}</span>${j}`;
// ---- tijdsprong binnen de use case (bijvoorbeeld het werk overdag, het resultaat bij de avondpiek)
function ucJump(hour){const d=Math.floor(SIM.t/1440);let t=d*1440+hour*60;if(t<=SIM.t+1)t+=1440;SIM.t=t;
  RING.secs.forEach(s=>{s.temp=undefined;s.ovl=false;s.hot=false;});FEEDERS.forEach(f=>{f.temp=undefined;f.hotWarn=false;});
  computeFlows();updateSky(viewHour());refreshAll();pushAlarm(`⏩ Tijdsprong naar ${fmtClock(SIM.t)}`,'info');}
// kabel op de kabeltablet laten zien
function ucFocusCable(c){if(!c||LITE)return;openTablet();TAB.follow=false;const [x,z]=polyAt(c.pts,c.len/2);TAB.cx=x;TAB.cz=z;TAB.zoom=2.2;TAB.sel=c;TAB.klic=null;renderTabletChrome();refreshInfo();drawTablet();}
function ucLook(x,z,dist=60,h=38){flyTo(V3(x+dist*0.35,h,z-dist*0.8),V3(x,0,z));}

// ---- sleuf langs een tracé: graven (paaltjes, zand, open sleuf, graafmachine aan het front), kabel leggen (haspel), dichten (vers asfalt)
function stripGeo(pts,d0,d1,w,y){const pos=[],idx=[];let acc=0;
  for(let i=1;i<pts.length;i++){const [ax,az]=pts[i-1],[bx,bz]=pts[i],L=Math.hypot(bx-ax,bz-az);if(L<1e-6)continue;const s0=Math.max(d0,acc),s1=Math.min(d1,acc+L);
    if(s1>s0){const t0=(s0-acc)/L,t1=(s1-acc)/L,nx=-(bz-az)/L*w/2,nz=(bx-ax)/L*w/2,x0=ax+(bx-ax)*t0,z0=az+(bz-az)*t0,x1=ax+(bx-ax)*t1,z1=az+(bz-az)*t1,k=pos.length/3;
      pos.push(x0+nx,y,z0+nz,x0-nx,y,z0-nz,x1+nx,y,z1+nz,x1-nx,y,z1-nz);idx.push(k,k+2,k+1,k+1,k+2,k+3);}
    acc+=L;}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();return g;}
function trenchMake(pts){const g=new THREE.Group();g.userData.dyn=true;scene.add(g);const len=polyLen(pts),n=Math.ceil(len/4)*2+4;
  const posts=new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05,0.05,1,6),UCM.post,n);posts.count=0;posts.castShadow=false;g.add(posts);
  // kabelhaspel op een aanhanger aan het begin van het tracé
  const [sx,sz]=pts[0],[qx,qz]=polyAt(pts,Math.min(4,len)),yaw=Math.atan2(qx-sx,qz-sz),dr=new THREE.Group();
  dr.position.set(sx+Math.cos(yaw)*2.6,0,sz-Math.sin(yaw)*2.6);dr.rotation.y=yaw;g.add(dr);
  box(1.7,0.14,2.6,MAT.galvDark,dr,0,0.55,0);for(const s of[-1,1]){const w=cyl(0.36,0.36,0.22,MAT.black,dr,s*0.95,0.36,0,14);w.rotation.z=Math.PI/2;}
  for(const s of[-0.55,0.55]){const f=cyl(1.05,1.05,0.08,UCM.drum,dr,s,1.75,0,20);f.rotation.z=Math.PI/2;}
  const core=cyl(0.8,0.8,1.04,UCM.cable,dr,0,1.75,0,20);core.rotation.z=Math.PI/2;
  return {g,pts,len,posts,drum:dr,m:{},front:null,frontD:-99,dug:0,laid:0,closed:0};}
function trenchStrip(T,k,d0,d1,w,y,m){const o=T.m[k];if(o){T.g.remove(o);o.geometry.dispose();}if(d1-d0<0.2){T.m[k]=null;return;}
  const me=new THREE.Mesh(stripGeo(T.pts,d0,d1,w,y),m);me.receiveShadow=true;me.castShadow=false;T.g.add(me);T.m[k]=me;}
// front: graafmachine (bij graven en dichten), om de ±14 m opnieuw neergezet
function trenchFront(T,d){if(d==null){if(T.front){digStop(T.front);T.front=null;}return;}
  if(T.front&&Math.abs(d-T.frontD)<14)return;if(T.front)digStop(T.front);const [x,z]=polyAt(T.pts,clamp(d,0,T.len));T.front={x,z};T.frontD=d;if(!LITE)digStart(T.front);}
function trenchSet(T,dug,laid,closed){dug=clamp(dug,0,T.len);laid=clamp(laid,0,dug);closed=clamp(closed,0,laid);
  if(Math.abs(dug-T.dug)<1&&Math.abs(laid-T.laid)<1&&Math.abs(closed-T.closed)<1&&T.m.soil!==undefined)return;T.dug=dug;T.laid=laid;T.closed=closed;
  trenchStrip(T,'sand',closed,dug,1.7,0.05,UCM.sand);trenchStrip(T,'soil',closed,dug,0.75,0.06,UCM.soil);
  trenchStrip(T,'cable',closed,laid,0.14,0.07,UCM.cable);trenchStrip(T,'asph',0,closed,1.0,0.055,UCM.asph);
  const M=new THREE.Matrix4();let n=0;
  for(let d=closed;d<=dug&&n<T.posts.instanceMatrix.count-1;d+=4){const [x,z]=polyAt(T.pts,d),[x2,z2]=polyAt(T.pts,Math.min(T.len,d+0.5)),L=Math.hypot(x2-x,z2-z)||1,px=-(z2-z)/L,pz=(x2-x)/L;
    for(const s of[-1.15,1.15]){M.makeTranslation(x+px*s,0.5,z+pz*s);T.posts.setMatrixAt(n++,M);}}
  T.posts.count=n;T.posts.instanceMatrix.needsUpdate=true;}
function trenchEnd(T,keep){if(!T)return;trenchFront(T,null);if(keep){for(const k of['sand','soil','cable'])trenchStrip(T,k,0,0,0,0,null);T.g.remove(T.posts);T.g.remove(T.drum);}
  else{scene.remove(T.g);disposeTree?.(T.g);}}
// werk met fasen: graven, kabel trekken en moffen, dichten. dur in speelminuten
function ucWork(T,dur,phases,done){UC.work={T,t0:SIM.t,dur,phases,done,p:0,fin:false,paused:false};}
function ucWorkTick(){const W=UC.work;if(!W||W.fin)return;const now=SIM.t,dt=now-(W.last??now);W.last=now;
  // stilgelegd: de klok van het werk staat stil
  if(W.hold&&W.hold()){W.t0+=dt;if(!W.paused){W.paused=true;pushAlarm('Werk stilgelegd: de kabel is niet meer veilig (aarding eraf of onder spanning). Herstel de veiligheid, dan gaat de ploeg verder.','crit');renderTasks();}return;}
  if(W.paused){W.paused=false;pushAlarm('Werk hervat','ok');}
  W.p=clamp((SIM.t-W.t0)/W.dur,0,1);const p=W.p,L=W.T?.len||0;
  if(W.T){const dig=clamp(p/0.45,0,1)*L,lay=clamp((p-0.3)/0.4,0,1)*L,cl=clamp((p-0.72)/0.26,0,1)*L;trenchSet(W.T,dig,lay,cl);trenchFront(W.T,p<0.45?dig:p>0.72&&p<0.98?cl:null);}
  if(W.tick)W.tick(p);if(p>=1){W.fin=true;W.done&&W.done();renderTasks();}}
const ucPhase=()=>{const W=UC.work;if(!W)return '';const p=W.p;const ph=W.phases.find(x=>p<x[0])||W.phases[W.phases.length-1];
  return `<div class="uc-prog"><i style="width:${Math.round(p*100)}%"></i></div><div class="uc-ph">${W.paused?'⛔ stilgelegd':ph[1]} · ${Math.round(p*100)}%</div>`;};

// ---- netwijzigingen die bij een nieuw spel weer terug moeten
function ucReset(){
  if(UC.work?.T)trenchEnd(UC.work.T,false);UC.work=null;(UC.trenches||[]).forEach(T=>trenchEnd(T,false));UC.trenches=[];
  if(UC.root){scene.remove(UC.root);disposeTree?.(UC.root);UC.root=null;}
  (UC.undo||[]).reverse().forEach(f=>{try{f();}catch(e){}});UC.undo=[];UC.pick=null;UC.plot=null;UC.opts=null;}
// nieuwe LS-groep in een MS-station (zelfde vorm als bij het opbouwen van het net)
function ucAddGroup(s,name,cust,kind,base){const id=s.id+'-G'+(s.groups.length+1),M=s.node;RING_LV.add(id);
  const g={id,name,short:name,cust,kind,base:base*LOAD_SCALE,node:id,st:s,noise:0,clp:1,offSince:null,outFrac:0,backfed:false,Pc:0,kz:0.05,U:0,pv:kind==='res'?cust*0.0012:0};
  LVG.push(g);CONS.push(g);s.groups.splice(Math.max(0,s.groups.findIndex(x=>x.kind==='ovl')),0,g);s.cust+=cust;
  const d=dev(id,{type:'lvs',bay:s.id,label:'Laagspanningsveld · '+name,a:M+'v',b:id,state:0,lvg:g});(ADJ[d.a]??=[]).push(d);(ADJ[d.b]??=[]).push(d);
  UC.undo.push(()=>{const rm=(a,x)=>{const i=a.indexOf(x);if(i>=0)a.splice(i,1);};rm(LVG,g);rm(CONS,g);rm(s.groups,g);s.cust-=cust;RING_LV.delete(id);rm(ADJ[d.a],d);rm(ADJ[d.b],d);delete D[id];
    const c=cableOf(g);if(c)rm(CABLES,c);});
  return g;}
function ucKva(s,kva){const old=s.kva;s.kva=kva;D[s.id].label=`MS-station ${s.name} · 10/0,4 kV ${kva} kVA`;D[s.id+'-TR'].label=`Distributietransformator 10/0,4 kV · ${kva} kVA`;
  UC.undo.push(()=>{s.kva=old;D[s.id].label=`MS-station ${s.name} · 10/0,4 kV ${old} kVA`;D[s.id+'-TR'].label=`Distributietransformator 10/0,4 kV · ${old} kVA`;});}
// piekbelasting van een station bij de winteravond (17:30), met extra MW
function ucPeak(s,extra=0){let p=0;for(let h=16;h<=20;h+=0.5)p=Math.max(p,s.groups.reduce((a,g)=>a+g.base*profile(g.kind,h)*(SEASONS.winter.load[g.kind]??1),0));return (p+extra)/trMW(s);}
const eur=v=>'€ '+Math.round(v/1000).toLocaleString('nl-NL')+'k';

// ---- besluitvenster: groot midden in beeld (voor een demo goed te zien), met een kaart per optie
const ucDecEl=(()=>{const d=document.createElement('div');d.id='ucDec';d.className='hidden';document.body.appendChild(d);
  d.addEventListener('click',e=>{const b=e.target.closest('[data-uc]');if(b)return ucAct(b.dataset.uc);if(e.target.closest('[data-ucclose]'))ucDecClose();});return d;})();
function ucDecOpen(){const s=GAME.lesson?.steps[GAME.lesson.i];if(!s?.dec)return;closeTablet?.();modalOpen('ucdec');if(FP.on)unlockPointer();ucDecEl.classList.remove('hidden');ucDecRender();}
function ucDecClose(){if(ucDecEl.classList.contains('hidden'))return;ucDecEl.classList.add('hidden');modalClose('ucdec');}
function ucDecRender(){const s=GAME.lesson?.steps[GAME.lesson.i];if(!s?.dec)return;const o=(UC.opts||[]).find(x=>x.k===UC.pick);
  ucDecEl.innerHTML=`<div class="card"><div class="eyebrow">${LESSONS[GAME.lesson.id].name}</div><h2>${s.dec.title}</h2><p class="bf-desc">${s.dec.intro}</p>${ucCards(UC.opts||[],UC.pick,true)}
    ${o?`<div class="uc-why">✓ ${o.why}</div>`:UC.msg?`<div class="uc-why bad">${UC.msg}</div>`:''}<div class="rep-btns">${o?'<button class="primary" data-ucclose>Verder</button>':'<button data-ucclose>Later kiezen</button>'}</div></div>`;}
// ---- besluitkaarten
function ucCards(opts,pick,big){return `<div class="uc-cards${big?' big':''}">${opts.map(o=>`<button class="uc-card ${pick===o.k?'on':''} ${pick&&pick!==o.k?'off':''}" data-uc="pick:${o.k}">${o.ic?`<span class="uc-ic">${o.ic}</span>`:''}<b>${o.t}</b>${o.rows.map(([a,b])=>`<span><i>${a}</i>${b}</span>`).join('')}${o.note?`<em>${o.note}</em>`:''}</button>`).join('')}</div>`;}
function ucAct(a){if(!GAME.lesson||GAME.lesson.done)return;
  if(a.startsWith('pick:')){const k=a.slice(5),o=(UC.opts||[]).find(x=>x.k===k);if(!o||UC.pick)return;
    if(o.bad){pushAlarm(o.bad,'warn');award(-10,'Minder goede keuze');UC.tried=(UC.tried||0)+1;UC.msg='✗ '+o.bad;ucDecRender();renderTasks();return;}
    UC.pick=k;UC.msg=null;award(o.best?40:15,o.best?'Beste keuze':'Werkbare keuze');pushAlarm(o.why,'ok');o.go&&o.go();ucDecRender();renderTasks();return;}
  if(a==='dec')return ucDecOpen();
  if(a==='meet'){const c=cableOf(lsec('K23'));if(c)gisMeasure(c);return;}
  if(a==='look'&&UC.look){const [x,z,d,h]=UC.look;ucLook(x,z,d,h);return;}}
$('#taskBody').addEventListener('click',e=>{const b=e.target.closest('[data-uc]');if(b)ucAct(b.dataset.uc);});

// ============================================================ use case 1: kopkabel verzwaren
// De woonwijk groeit (warmtepompen, laadpalen): de kopkabel F3 (OS – MS1) zit op een winteravond boven 100%.
function uc1Setup(){const rg=RINGS[0],sec=lsec(rg.from),c=cableOf(sec);UC.sec=sec;UC.cab=c;
  const old={rate:sec.rate,type:c.type,year:c.year,moffen:c.moffen.slice()};UC.undo.push(()=>{sec.rate=old.rate;c.type=old.type;c.year=old.year;c.moffen=old.moffen;buildMofMesh();});
  // woonwijk aan de F3-kant zwaarder tot de kopkabel ±115% belast is (de distributietrafo's zijn al verzwaard)
  const fed=rg.stations.slice(0,rg.stations.findIndex(s=>s.id+'-R'===rg.nop)+1),gs=fed.flatMap(s=>s.groups.filter(g=>g.kind==='res'||g.kind==='ev'));
  gs.forEach(g=>{const b=g.base;UC.undo.push(()=>{g.base=b;});});
  for(let k=0;k<4;k++){computeFlows();if(!sec.load)break;const m=clamp(1.15/sec.load,0.9,2.5);gs.forEach(g=>g.base*=m);}
  computeFlows();UC.load0=sec.load;
  fed.forEach(s=>{if(ucPeak(s)>0.9){const k=KVA_SIZES.find(v=>s.P/(v*0.95/1000)<0.85&&v>s.kva)||4000;if(k!==s.kva)ucKva(s,k);}});
  setTab('K');}
const UC1_NEW={type:'XLPE 3×1×630 Al',rate:610};
const uc1Cost=()=>({B:Math.round(UC.cab.len*210+18000),C:Math.round(UC.cab.len*190+145000)});
LESSONS.uc1={uc:true,name:'Use case 1 · Kabel verzwaren',tag:'Use case · asset management',start:17.5,season:'winter',weather:'bewolkt',
  desc:'De woonwijk groeit door warmtepompen en laadpalen. De kopkabel van de ring zit op de winteravond boven 100%. Analyseer, kies de oplossing en laat de kabel verzwaren: vrijschakelen, graven, kabel trekken, in bedrijf nemen.',setup:uc1Setup,steps:[
  {t:'De wijk groeit',next:true,get txt(){const s=UC.sec;return `Het is een koude winteravond. In de woonwijk staan steeds meer <b>warmtepompen</b> en <b>laadpalen</b>. Op het tabblad <b>Kabels</b> zie je de kopkabel <b>F3 (OS – MS1)</b>: <b class="bad">${Math.round((s?.load||0)*100)}%</b> belast (${Math.round(s?.I||0)} A van ${s?.rate} A) en hij warmt op.<br><br>Een kabel die steeds te warm wordt veroudert snel en kan doorbranden. Tijd voor een <b>structurele</b> oplossing.`;}},
  {t:'De kabel in beeld',next:true,enter:()=>{ucFocusCable(UC.cab);const [x,z]=polyAt(UC.cab.pts,UC.cab.len/2);UC.look=[x,z,90,55];ucLook(x,z,90,55);},
    get txt(){const c=UC.cab;return `Op de <b>kabeltablet</b> staat de kabel geselecteerd: <b>${c.type}</b> uit <b>${c.year}</b>, <b>${Math.round(c.len)} m</b> lang, langs de straat van het onderstation naar MS1.<br><br>De capaciteit hangt af van de doorsnede: 150 mm² aluminium kan ±${UC.sec.rate} A hebben. Een <b>630 mm²</b> kabel kan ±${UC1_NEW.rate} A.<br><button class="mini" data-uc="look">📷 Bekijk het tracé</button>`;}},
  {t:'Besluit: hoe lossen we dit op?',enter:()=>{const k=uc1Cost();UC.pick=null;UC.opts=[
      {k:'A',ic:'⚡',t:'Flex inzetten',rows:[['Kosten','± € 25k per jaar'],['Doorlooptijd','direct'],['Capaciteit','+0%']],note:'tijdelijk, lost de groei niet op',bad:'Flex helpt bij een enkele piek, maar de wijk blijft groeien: de kopkabel komt elk jaar vaker boven 100%. Kies een structurele oplossing.'},
      {k:'B',ic:'🔧',t:'Kopkabel verzwaren',rows:[['Kosten',eur(k.B)],['Doorlooptijd','± 6 weken'],['Capaciteit',`+${Math.round((UC1_NEW.rate/UC.sec.rate-1)*100)}%`]],note:`nieuwe kabel ${UC1_NEW.type} in hetzelfde tracé`,best:true,why:'Goed: verzwaren in hetzelfde tracé is snel en het goedkoopst voor deze capaciteit. Het werk wordt gepland op een rustig moment overdag.'},
      {k:'C',ic:'🏗️',t:'Tweede kabel + nieuw veld',rows:[['Kosten',eur(k.C)],['Doorlooptijd','± 6 maanden'],['Capaciteit','+100%']],note:'extra 10 kV-veld in het OS nodig',bad:'Een tweede kabel met een nieuw veld kan, maar is veel duurder en duurt maanden. Voor deze groei is dat niet nodig.'}];},
    dec:{title:'Hoe lossen we de overbelaste kopkabel op?',intro:'Asset management legt drie opties voor. Vergelijk kosten, doorlooptijd en de extra capaciteit, en kies de beste.'},
    check:()=>UC.pick==='B',get txt(){const o=(UC.opts||[]).find(x=>x.k===UC.pick);return `Asset management legt drie opties voor: flex, de kopkabel verzwaren, of een tweede kabel met een nieuw veld.${o?`<div class="uc-why">✓ ${o.t}</div>`:''}<button class="primary" data-uc="dec">Besluitvenster openen</button>`;}},
  {t:'Werk plannen buiten de piek',next:true,txt:'Aan een kabel werk je alleen als hij <b>spanningsloos en geaard</b> is. De hele ring hangt dan aan de andere kopkabel (F4). In de winter is dat ook overdag te veel, dus het werk staat gepland in <b>april</b>, rond het middaguur, als de wijk weinig stroom vraagt.<br><br>Druk op <b>Verder</b>: we spoelen door naar het voorjaar, 13:00.'},
  {t:'Sluit de ring',hl:['MS3-R'],act:['MS3-R',1],enter:()=>{ucDecClose();setSeason('lente');ucJump(13);setTab('R');},check:()=>D['MS3-R'].state===1,txt:'Sluit eerst het <b>normaal-open punt MS3-R</b> (tabblad Ring, klik op MS3). De ring is nu even gesloten, zodat niemand zonder stroom valt als je de kopkabel uitschakelt.'},
  {t:'Kopkabel vrijschakelen',hl:['V-F3','MS1-L'],acts:[['V-F3',0],['MS1-L',0]],check:()=>D['V-F3'].state===0&&D['MS1-L'].state===0&&EN.has('M1'),txt:'Schakel de kabel aan beide kanten vrij: <b>V-F3</b> in het onderstation (tabblad 10 kV of Ring) en de lastscheider <b>MS1-L</b> in MS1. MS1 houdt stroom via de ring.'},
  {t:'Aarden',hl:['F3-Q8'],act:['F3-Q8',1],enter:()=>setTab('10'),check:()=>D['F3-Q8'].state===1,txt:'Sluit de aardschakelaar <b>F3-Q8</b>. De kabel is nu spanningsloos, geaard en kortgesloten: de kabelploeg mag beginnen (BEI BHS).'},
  {t:'Graven, kabel trekken, dichten',enter:()=>{closeTablet?.();const c=UC.cab,T=trenchMake(c.pts);UC.trenches.push(T);const [x,z]=polyAt(c.pts,c.len*0.4);UC.look=[x,z,55,30];ucLook(x,z,55,30);
      const st=RING.stations[0];crewDispatch({box:new THREE.Box3(V3(c.pts[0][0]-1,0,c.pts[0][1]-1),V3(c.pts[0][0]+1,2.5,c.pts[0][1]+1)),n:3,say:'Kabelploeg: kopkabel F3 verzwaren',until:()=>UC.work?.fin,from:V3(st.pos[0]+6,0,st.pos[1]-8)});
      ucWork(T,50,[[0.3,'Sleuf graven langs het tracé'],[0.45,'Sleuf graven, oude kabel vrijleggen'],[0.72,`Nieuwe kabel ${UC1_NEW.type} trekken en moffen maken`],[0.98,'Sleuf dichten, bestrating herstellen'],[1.01,'Kabel testen (VLF en mantelproef)']],()=>{
        const s=UC.sec,c=UC.cab;s.rate=UC1_NEW.rate;c.type=UC1_NEW.type;c.year=GIS_YEAR;c.moffen=[];buildMofMesh();trenchEnd(T,true);
        pushAlarm(`Kabelploeg: nieuwe kopkabel ${UC1_NEW.type} gelegd en getest (VLF en mantelproef) – mag weer in bedrijf`,'ok');AudioSys.chime?.();});
      UC.work.hold=()=>D['F3-Q8'].state!==1||EN.has('F3');},
    check:()=>!!UC.work?.fin,get txt(){return `De kabelploeg graaft langs het hele tracé, trekt de nieuwe kabel <b>${UC1_NEW.type}</b> van de haspel en maakt de eindsluitingen. Kijk in 3D mee (het tracé is in beeld). Versnel met <b>60×</b> als je wilt.${ucPhase()}<button class="mini" data-uc="look">📷 Naar de sleuf</button>`;}},
  {t:'Aarding eraf',hl:['F3-Q8'],act:['F3-Q8',0],check:()=>D['F3-Q8'].state===0,txt:'De nieuwe kabel is getest. Open de aardschakelaar <b>F3-Q8</b>.'},
  {t:'Kabel in bedrijf',hl:['MS1-L','V-F3'],acts:[['MS1-L',1],['V-F3',1]],enter:()=>setTab('R'),check:()=>D['MS1-L'].state===1&&D['V-F3'].state===1,txt:'Sluit <b>MS1-L</b> en schakel <b>V-F3</b> weer in.'},
  {t:'Normaal-open punt terug',hl:['MS3-R'],act:['MS3-R',0],check:()=>D['MS3-R'].state===0,txt:'Open <b>MS3-R</b> weer: de ring wordt weer open bedreven.'},
  {t:'Resultaat bij de winterpiek',next:true,enter:()=>{setSeason('winter');ucJump(17.5);setTab('K');const c=UC.cab;ucFocusCable(c);},get txt(){const s=UC.sec;return `Het is weer winteravond. De kopkabel F3 is nu <b class="ok">${Math.round(s.load*100)}%</b> belast (${Math.round(s.I)} A van ${s.rate} A), was <b class="bad">${Math.round((UC.load0||0)*100)}%</b>.<br><br>Op de kabeltablet staat de nieuwe kabel: <b>${UC.cab.type}</b> uit ${UC.cab.year}, zonder oude moffen. Er is weer ruimte voor de groei van de wijk.`;}},
  {t:'Klaar',next:true,txt:'Samengevat: <b>signaleren</b> (overbelaste kabel) → <b>analyseren</b> (oorzaak, capaciteit) → <b>besluiten</b> (kosten, doorlooptijd, capaciteit) → <b>plannen</b> buiten de piek → <b>veilig uitvoeren</b> (vrijschakelen, aarden) → <b>terug in bedrijf</b> en het resultaat meten.'}]};

// ============================================================ use case 2: storing oplossen, van alarm tot reparatie
LESSONS.uc2={uc:true,name:'Use case 2 · Storing oplossen',tag:'Use case · storingsdienst',start:10.5,season:'herfst',weather:'bewolkt',
  desc:'Een kabelfout in de ring: lees de kortsluitverklikkers, isoleer de fout, voed iedereen terug, laat de foutplaats meten en de kabel repareren, en normaliseer de ring.',
  setup(){UC.t0=SIM.t;UC.cml0=SIM.cml;},steps:[
  {t:'Kabelfout!',next:true,enter:()=>{ringFault(FD('F3'),lsec('K23'),300);setTab('R');UC.tf=SIM.t;},txt:'<b>V-F3</b> is afgeschakeld door de beveiliging: een kabelfout in de ring van de woonwijk. MS1, MS2 en MS3 zitten zonder stroom en de <b>klantminuten</b> lopen op.<br><br>Op het tabblad <b>Ring</b> zie je bij MS1 en MS2 een <b>⚑ kortsluitverklikker</b>: daar liep de foutstroom doorheen. De fout zit dus <b>na het laatste station met een vlag</b>: in de kabel MS2 – MS3.'},
  {t:'Isoleer de kabel MS2 – MS3',hl:['MS2-R','MS3-L'],acts:[['MS2-R',0],['MS3-L',0]],check:()=>D['MS2-R'].state===0&&D['MS3-L'].state===0,txt:'Open de lastscheiders aan beide kanten van de kapotte kabel: <b>MS2-R</b> en <b>MS3-L</b>. Klik op een station in het ringschema voor al zijn schakelaars.'},
  {t:'Voed MS1 en MS2',hl:['V-F3'],act:['V-F3',1],check:()=>D['V-F3'].state===1&&EN.has('M2'),txt:'De fout zit niet meer achter V-F3. Schakel <b>V-F3 IN</b>: MS1 en MS2 hebben weer stroom.'},
  {t:'Voed MS3 terug',hl:['MS3-R'],act:['MS3-R',1],check:()=>EN.has('M3'),txt:'Sluit het <b>normaal-open punt MS3-R</b>: MS3 wordt van de andere kant gevoed, via V-F4, MS5 en MS4.'},
  {t:'Iedereen heeft weer stroom',next:true,enter:()=>{UC.tr=SIM.t;},get txt(){return `Alle klanten zijn terug na <b>${Math.max(1,Math.round((UC.tr||SIM.t)-(UC.tf||SIM.t)))} minuten</b>. Klantminuten tot nu toe: <b>${Math.round(SIM.cml-(UC.cml0||0)).toLocaleString('nl-NL')}</b>. Elke minuut sneller scheelt honderden klantminuten.<br><br>De kapotte kabel ligt nog in de grond. Die moet gevonden en gerepareerd worden.`;}},
  {t:'Foutplaats bepalen',enter:()=>{lsec('K23').located=true;const c=cableOf(lsec('K23'));ucFocusCable(c);const p=measPoint(c).getCenter(V3());UC.look=[p.x,p.z,45,26];},check:()=>!!lsec('K23').spot?.known,
    txt:'De kabel is spanningsloos, dus de <b>meetwagen</b> kan meten met een <b>reflectiemeter</b> (pulsecho): een puls die terugkaatst op de foutplek geeft de afstand.<br><button class="primary" data-uc="meet">🚐 Stuur de meetwagen</button> <button class="mini" data-uc="look">📷 Kijk mee</button><br><span class="dl">(of via de kabeltablet: Fout plaatsbepalen)</span>'},
  {t:'Graven en repareren',enter:()=>{const sp=lsec('K23').spot;if(sp){UC.look=[sp.x,sp.z,40,24];ucLook(sp.x,sp.z,40,24);}},check:()=>!lsec('K23').fault,
    get txt(){const s=lsec('K23'),left=Math.max(0,(s.repairAt||SIM.t)-SIM.t);return `De meetwagen heeft de fout gevonden op <b>${Math.round(s.spot?.d||0)} m</b>${s.spot?.mof?', bij een oude mof':''}. De graafploeg is ter plaatse: graven, de kapotte plek eruit, een <b>nieuwe mof</b> erin, testen en dichten.<br><br>Klaar over ±<b>${Math.round(left)} min</b>. <button class="mini" data-uc="look">📷 Naar de graafplek</button>`;}},
  {t:'Normaliseer de ring',hl:['MS2-R','MS3-L'],acts:[['MS2-R',1],['MS3-L',1]],enter:()=>setTab('R'),check:()=>D['MS2-R'].state===1&&D['MS3-L'].state===1,txt:'De kabel is gerepareerd. Neem hem weer in bedrijf: sluit <b>MS2-R</b> en <b>MS3-L</b>.'},
  {t:'Open het normaal-open punt',hl:['MS3-R'],act:['MS3-R',0],check:()=>D['MS3-R'].state===0,txt:'Open <b>MS3-R</b>: de ring is weer normaal, open bedreven.'},
  {t:'Klaar',next:true,get txt(){return `Storing opgelost. Klanten zonder stroom: <b>${Math.max(1,Math.round((UC.tr||SIM.t)-(UC.tf||SIM.t)))} min</b>, totaal <b>${Math.round(SIM.cml-(UC.cml0||0)).toLocaleString('nl-NL')} klantminuten</b>.<br><br>De volgorde: <b>alarm</b> → <b>verklikkers lezen</b> → <b>isoleren</b> → <b>terugvoeden</b> → <b>meten</b> → <b>repareren</b> → <b>normaliseren</b>. In het eindrapport zie je de tijdlijn van elke handeling.`;}}]};

// ============================================================ use case 3: nieuwe huizen en een bedrijf aansluiten
// zoek een vrij stuk grond langs een straat, dicht bij de woonwijk
const UC_AVOID=['road','stoep','plein','parkeer','woonerf','house','apt','hall','small','kiosk','kast','kk','lamp','tree','hedge','shed','car','halte','laad','site','terrein','perron','truck','aggregaat'];
function ucFindPlot(W=66,Dp=15){let best=null;const roads=LAYOUT.filter(o=>o.kind==='road'),R1=RINGS[0].stations;
  for(const o of roads){const [x0,z0,x1,z1]=o.r,hz=x1-x0>z1-z0;if(Math.max(x1-x0,z1-z0)<W+10)continue;
    for(const side of[-1,1])for(let t=(hz?x0:z0)+6;t+W<(hz?x1:z1)-6;t+=6){
      const r=hz?(side<0?[t,z0-4-Dp,t+W,z0-4]:[t,z1+4,t+W,z1+4+Dp]):(side<0?[x0-4-Dp,t,x0-4,t+W]:[x1+4,t,x1+4+Dp,t+W]);
      if(r[1]<95||r[3]>395||r[0]<-150||r[2]>200)continue;if(!layFree(r,UC_AVOID,1))continue;
      const cx=(r[0]+r[2])/2,cz=(r[1]+r[3])/2,d=Math.min(...R1.map(s=>Math.hypot(s.pos[0]-cx,s.pos[1]-cz)));if(d<30)continue;
      if(!best||d<best.d)best={d,r,hz,side,face:hz?(side<0?1:-1):(side<0?1:-1),road:o.r};}}
  return best;}
// bouwterrein: hekken, bouwbord, keet, torenkraan
function ucSite(P){const g=new THREE.Group();g.userData.dyn=true;scene.add(g);UC.root=g;const [x0,z0,x1,z1]=P.r,cx=(x0+x1)/2,cz=(z0+z1)/2,W=x1-x0,Dz=z1-z0;
  for(const [w,d,x,z] of[[W,0.06,cx,z0],[W,0.06,cx,z1],[0.06,Dz,x0,cz],[0.06,Dz,x1,cz]])box(w,1.9,d,UCM.fence,g,x,0.95,z);
  groundQuad(x0,z0,x1,z1,0.035,MAT.soil||UCM.sand,6,g);
  const site=new THREE.Group();g.add(site);UC.site=site;
  box(6,2.6,2.4,mat({color:0x2d6a9e,roughness:0.6}),site,x0+4,1.3,z0+2);   // bouwkeet
  const m=box(0.9,26,0.9,UCM.crane,site,x1-6,13,cz),jib=new THREE.Group();jib.position.set(x1-6,26,cz);site.add(jib);box(30,0.7,0.7,UCM.crane,jib,-8,0,0);box(3,1.6,1.6,MAT.galvDark,jib,6,-0.4,0);UC.jib=jib;m.castShadow=true;
  // bouwbord aan de straatkant
  const fz=P.hz?(P.face>0?z1:z0):cz,fx=P.hz?cx:(P.face>0?x1:x0),bord=new THREE.Group();bord.position.set(fx,0,fz);bord.rotation.y=P.hz?(P.face>0?0:Math.PI):(P.face>0?Math.PI/2:-Math.PI/2);g.add(bord);
  for(const s of[-1.6,1.6])box(0.1,3.2,0.1,MAT.galvDark,bord,s,1.6,0.4);
  const t=toTex(textCanvas(['NIEUWBOUW HOEVE-OOST','16 woningen · bakkerij'],{w:1024,h:400,bg:'#ffffff',fg:'#1d2b45',font:'bold 84px Arial'}));
  const p=mesh(new THREE.PlaneGeometry(3.6,1.4),mat({map:t,roughness:0.6}),bord,0,2.5,0.46);p.castShadow=false;}
// rijtje woningen en een bakkerij (groeien tijdens de bouw)
function ucHouse(par,x,z,yaw,k){const h=new THREE.Group();h.position.set(x,0,z);h.rotation.y=yaw;par.add(h);
  box(5.7,5.0,8.4,UCM.brick[k%2],h,0,2.5,0);
  const sh=new THREE.Shape();sh.moveTo(-4.6,0);sh.lineTo(4.6,0);sh.lineTo(0,3.1);sh.closePath();const rg=new THREE.ExtrudeGeometry(sh,{depth:5.9,bevelEnabled:false});rg.translate(0,0,-2.95);
  const roof=mesh(rg,UCM.roof,h,0,5.0,0);roof.rotation.y=Math.PI/2;
  for(const s of[-1,1]){const pv=box(4.6,0.06,2.6,UCM.pv,h,0,6.35,s*2.1);pv.rotation.x=s*0.6;}
  for(const s of[1,-1])for(const [wx,wy] of[[-1.3,1.4],[1.3,1.4],[-1.3,3.6],[1.3,3.6]]){if(s>0&&wx>0&&wy<2)continue;const w=box(1.1,1.2,0.06,UCM.win,h,wx,wy,s*4.22);w.castShadow=false;}
  box(1.0,2.1,0.08,UCM.frame,h,1.3,1.05,4.22);
  if(k%3===0){box(0.3,1.1,0.25,MAT.galvDark,h,2.4,0.55,5.2);}   // laadpaal bij de oprit
  h.scale.y=0.001;return h;}
function ucBuild(P){const [x0,z0,x1,z1]=P.r,g=UC.root,houses=[],n=8;
  const along=(i,off)=>P.hz?[x0+3.6+i*6.2,P.face>0?z1-4.8-off:z0+4.8+off]:[P.face>0?x1-4.8-off:x0+4.8+off,z0+3.6+i*6.2];
  const yaw=P.hz?(P.face>0?0:Math.PI):(P.face>0?Math.PI/2:-Math.PI/2);
  for(let i=0;i<n;i++){const [x,z]=along(i,0);houses.push(ucHouse(g,x,z,yaw,i));}
  // bakkerij aan het eind van de rij
  const [bx,bz]=along(n+0.9,0.6),b=new THREE.Group();b.position.set(bx,0,bz);b.rotation.y=yaw;g.add(b);box(9,4.6,9,UCM.hall,b,0,2.3,0);box(9.4,0.35,9.4,UCM.roof,b,0,4.75,0);
  const t=toTex(textCanvas('BAKKERIJ DE KORENSCHOOF',{w:1024,h:160,bg:'#ffffff',fg:'#7a3b12',font:'bold 78px Arial',border:false}));const sg=mesh(new THREE.PlaneGeometry(7,1.1),new THREE.MeshBasicMaterial({map:t}),b,0,3.7,4.53);sg.castShadow=false;UC.sign=sg;
  for(const wx of[-2.6,2.6]){const w=box(2.6,1.8,0.06,UCM.win,b,wx,1.6,4.52);w.castShadow=false;}b.scale.y=0.001;houses.push(b);UC.houses=houses;
  UC.front=along(n/2,-6.5);}
function ucGrow(p){(UC.houses||[]).forEach((h,i,a)=>{const k=clamp((p*1.25-0.15-i/a.length*0.75)/0.35,0,1);h.scale.y=Math.max(0.001,k);});if(UC.jib)UC.jib.rotation.y=p*9;}
function uc3Options(){const P=UC.plot,cx=(P.r[0]+P.r[2])/2,cz=(P.r[1]+P.r[3])/2,ext=UC3_LOAD.houses+UC3_LOAD.bakery;
  const near=RING.stations.slice().sort((a,b)=>Math.hypot(a.pos[0]-cx,a.pos[1]-cz)-Math.hypot(b.pos[0]-cx,b.pos[1]-cz)).slice(0,3);
  const o=near.map((s,i)=>{const pts=gisRoute([...s.pos],[...UC.front],2.6),len=polyLen(pts),now=ucPeak(s),after=ucPeak(s,ext*LOAD_SCALE),up=after>0.95,
    kva=up?KVA_SIZES.find(v=>(after*trMW(s))/(v*0.95/1000)<0.85&&v>s.kva)||4000:s.kva,cost=len*95+UC3_LOAD.n*1900+(up?42000:0);
    return {k:String.fromCharCode(65+i),s,pts,len,now,after,up,kva,cost};});
  const ok=o.slice().sort((a,b)=>a.cost-b.cost)[0];
  UC.opts=o.map(x=>({k:x.k,ic:'🏘️',t:`Op ${x.s.id} ${x.s.name}`,rows:[['LS-kabel',`${Math.round(x.len)} m`],['Trafo',`${x.s.kva} kVA`],['Piek nu',`${Math.round(x.now*100)}%`],['Piek erna',`<b class="${x.after>1?'bad':x.after>0.9?'warnc':'ok'}">${Math.round(x.after*100)}%</b>`],['Kosten',eur(x.cost)]],
    note:x.up?`incl. trafo verzwaren naar ${x.kva} kVA`:'past op de bestaande trafo',best:x===ok,
    why:x===ok?`Goed: ${x.s.id} is de goedkoopste aansluiting die past${x.up?' (met een zwaardere trafo)':''}.`:`Werkbaar, maar ${ok.s.id} was goedkoper (${eur(ok.cost)} in plaats van ${eur(x.cost)}).`,go:()=>{UC.choice=x;}}));}
const UC3_LOAD={n:16,houses:0.16,bakery:0.12};   // MW gelijktijdige piek: 16 all-electric woningen (±10 kW per woning) en een bakkerij met ovens
LESSONS.uc3={uc:true,name:'Use case 3 · Nieuwe klanten aansluiten',tag:'Use case · aansluitingen',start:10,season:'lente',weather:'helder',
  desc:'Een ontwikkelaar bouwt 16 all-electric woningen en een bakkerij. Doe de capaciteitscheck, kies het MS-station, laat de LS-kabel leggen en zie de wijk verrijzen en aangaan.',
  setup(){const P=ucFindPlot();UC.plot=P;if(!P)return pushAlarm('Geen vrij bouwterrein gevonden','warn');ucSite(P);ucBuild(P);},steps:[
  {t:'Aanvraag binnen',next:true,enter:()=>{const P=UC.plot;if(!P)return;const cx=(P.r[0]+P.r[2])/2,cz=(P.r[1]+P.r[3])/2;UC.look=[cx,cz,95,60];ucLook(cx,cz,95,60);},
    txt:`Projectontwikkelaar Hoeve-Oost vraagt een aansluiting aan voor:<div class="uc-req"><span>🏠 <b>16 woningen</b>, all-electric: warmtepomp, inductie, laadpaal en zonnepanelen</span><span>🥖 <b>Bakkerij De Korenschoof</b>: ovens en koeling, 160 kVA</span><span>⚡ Gelijktijdige piek ±<b>${Math.round((UC3_LOAD.houses+UC3_LOAD.bakery)*1000)} kW</b></span></div>Het bouwterrein staat in beeld (bouwbord, hekken, kraan). Eerst kijken we waar het net ruimte heeft.<br><button class="mini" data-uc="look">📷 Naar het bouwterrein</button>`},
  {t:'Capaciteitscheck en keuze',enter:()=>{if(UC.plot)uc3Options();UC.pick=null;},dec:{title:'Op welk MS-station sluiten we Hoeve-Oost aan?',intro:'De drie dichtstbijzijnde MS-stations, met de winterpiek van de distributietrafo vóór en na de nieuwe aansluiting, de lengte van de LS-kabel en de kosten. Kies de goedkoopste aansluiting die past.'},
    check:()=>!!UC.pick,get txt(){const o=(UC.opts||[]).find(x=>x.k===UC.pick);return `Capaciteitscheck op de drie dichtstbijzijnde MS-stations: past de extra piek op de distributietrafo, en hoe lang wordt de LS-kabel?${o?`<div class="uc-why">✓ ${o.t}</div>`:''}<button class="primary" data-uc="dec">Besluitvenster openen</button>`;}},
  {t:'Bouwen en aansluiten',enter:()=>{ucDecClose();closeTablet?.();const x=UC.choice;if(!x)return;const T=trenchMake(x.pts);UC.trenches.push(T);if(x.up)ucKva(x.s,x.kva);
      crewDispatch({box:VIEWS[x.s.id].box,n:3,say:`LS-kabel ${x.s.id} naar Hoeve-Oost`,until:()=>UC.work?.fin,from:V3(x.s.pos[0]+6,0,x.s.pos[1]-8)});
      ucWork(T,60,[[0.3,'Sleuf graven vanaf het MS-station'],[0.45,`Sleuf graven${x.up?', trafo wisselen':''}`],[0.72,'LS-kabel 4×150 Al trekken, kabelkast plaatsen'],[0.98,'Woningen afbouwen, huisaansluitingen en meterkasten'],[1.01,'Opleveren']],()=>{
        const s=x.s,g1=ucAddGroup(s,'Hoeve-Oost (nieuwbouw)',UC3_LOAD.n,'res',UC3_LOAD.houses),g2=ucAddGroup(s,'Bakkerij De Korenschoof',1,'city',UC3_LOAD.bakery);UC.g=[g1,g2];
        const c=addCable({id:g1.id,kind:'ls',kv:0.4,g:g1,name:`LS-kabel ${g1.id} Hoeve-Oost`,pts:x.pts,year:GIS_YEAR});c.moffen=[];c.nr='LS-'+g1.id;c.traces=[];
        trenchEnd(T,true);if(UC.site){UC.root.remove(UC.site);UC.site=null;}
        pushAlarm(`Aannemer: LS-kabel gelegd, ${UC3_LOAD.n} woningen en de bakkerij opgeleverd. De LS-velden ${g1.id} en ${g2.id} in ${s.id} staan nog open.`,'ok');refreshAll();});
      UC.work.tick=ucGrow;const P=UC.plot,cx=(P.r[0]+P.r[2])/2,cz=(P.r[1]+P.r[3])/2;UC.look=[cx,cz,80,45];ucLook(cx,cz,80,45);},
    check:()=>!!UC.work?.fin,get txt(){return `De netbeheerder legt de <b>LS-kabel</b> vanaf ${UC.choice?.s.id||'het station'} in de straat, de aannemer bouwt de woningen. In het echt duurt dit maanden, hier een paar minuten.${ucPhase()}<button class="mini" data-uc="look">📷 Bouwterrein</button>`;}},
  {t:'Inschakelen',get hl(){return (UC.g||[]).map(g=>g.id);},enter:()=>setTab('L'),check:()=>(UC.g||[]).length===2&&UC.g.every(g=>EN.has(g.node)),
    get txt(){const g=UC.g||[];return `Schakel de nieuwe LS-velden in: <b>${g.map(x=>x.id).join('</b> en <b>')}</b> in ${UC.choice?.s.id}. Op het tabblad <b>LS</b> klik je op het veld en kies je IN. Laagspanning bedient een monteur ter plaatse: hij rijdt erheen.`;},
    get acts(){return (UC.g||[]).map(g=>[g.id,1]);}},
  {t:'Resultaat: de wijk heeft stroom',next:true,enter:()=>{ucJump(21);const P=UC.plot;if(P){const cx=(P.r[0]+P.r[2])/2,cz=(P.r[1]+P.r[3])/2;ucLook(cx,cz,70,32);}},
    get txt(){const x=UC.choice;if(!x)return '';return `Het is avond: in Hoeve-Oost branden de lampen en de bakkerij bakt voor morgen. Distributietrafo ${x.s.id} (${x.s.kva} kVA): nu <b>${Math.round((x.s.P/trMW(x.s))*100)}%</b>, winterpiek ±<b>${Math.round(ucPeak(x.s)*100)}%</b>.<br><br>${x.s.cust.toLocaleString('nl-NL')} klanten op ${x.s.id}, ${UC3_LOAD.n+1} nieuw.`;}},
  {t:'Klaar',next:true,txt:'Samengevat: <b>aanvraag</b> → <b>capaciteitscheck</b> (trafo en kabel) → <b>keuze</b> op kosten en ruimte → <b>aanleg</b> (LS-kabel, eventueel trafo verzwaren) → <b>inschakelen</b> → nieuwe klanten in het net en in de prognose.'}]};

// registreren als speelbare modus (zoals de lessen), met een eigen tik voor het werk en de verlichting van de nieuwbouw
['uc1','uc2','uc3'].forEach(id=>{const l=LESSONS[id];MODES[id]={scen:true,les:true,uc:true,name:l.name,tag:l.tag,start:l.start,season:l.season||'herfst',weather:l.weather||'bewolkt',desc:l.desc,
  setup(){UC.undo=UC.undo||[];UC.trenches=UC.trenches||[];l.setup&&l.setup();GAME.lesson={id,i:-1,steps:l.steps,done:false};pushAlarm(`${l.name} gestart – volg de stappen links`,'info');lessonGo();},
  tick(){ucWorkTick();if(UC.houses){const on=(UC.g||[]).some(g=>lvgLive(g))&&NIGHT>0.12;UCM.win.emissiveIntensity=on?1.6:0;}},
  obj:()=>[{t:'Use case afgerond',check:()=>GAME.lesson&&GAME.lesson.done?'done':null}]};});
