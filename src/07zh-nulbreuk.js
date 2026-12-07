
// ============================================================ nulbreuk in een LS-kabel (roadmap A3)
// De nul (N) van een LS-kabel breekt. Achter de breuk zweeft het sterpunt: woningen op een zwaar belaste fase krijgen te weinig spanning,
// woningen op een licht belaste fase te veel (tot ±300 V). Apparaten raken beschadigd zolang het LS-veld ingeschakeld is.
// Wat de speler moet doen: snel het LS-veld laten afschakelen (spoed), een monteur laten repareren en daarna weer inschakelen.
// De slimme meters melden de afwijkende spanningen na ±1 minuut, klanten bellen over kapotte apparaten.
// spanningsfactor per meter: de meters zitten om en om op fase L1, L2 en L3
function nulFactor(g,m){const i=meters(g).indexOf(m);return g.nul.k[(i<0?0:i)%3];}
function nulLive(g){return !!g.nul&&D[g.id].state===1&&EN.has(g.node);}
function nulFault(force){const c=LVG.filter(g=>g.kind==='res'&&g.cust>1&&!g.lvf&&!g.nul&&EN.has(g.node)&&D[g.id].state===1&&(!force||g.id===force));if(!c.length)return force?null:lvFault();
  const g=pick(c),sv=rnd(0.24,0.34),k=[1+sv,1-sv*1.15,1+sv*0.25];for(let i=k.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[k[i],k[j]]=[k[j],k[i]];}
  g.nul={at:SIM.t,f0:rnd(0.25,0.55),k,gasp:0,disp:0,safe:0,arr:0,rep:0,dmg:0};GAME.stats.nul=(GAME.stats.nul||0)+1;
  addTimer(rnd(2,4),()=>nulLive(g)&&callFrom(g,'nul'));addTimer(rnd(6,9),()=>nulLive(g)&&callFrom(g,'nul'));return g;}
// spoedmonteur: schakelt het LS-veld af, zoekt de breuk en repareert (geeft false als er op dit station geen nulbreuk is)
function nulDispatch(s,c,g=s.groups.find(x=>x.nul&&!x.nul.disp)){if(!g?.nul)return false;if(g.nul.disp){deny('Er is al een monteur onderweg voor de nulbreuk');return true;}
  g.nul.disp=SIM.t;g.nul.arr=SIM.t+rnd(10,15);
  pushAlarm(`Monteur met spoed naar ${s.id} ${s.name} voor een nulbreuk in ${g.id} (${g.name})${c?` (melding ${c.addr})`:''}`,'op');
  const v=VIEWS[s.id];if(v)crewDispatch({box:v.box,n:2,say:`Nulbreuk ${g.id}`,from:V3(s.pos[0]+6,0,s.pos[1]-8),until:()=>!g.nul});
  return true;}
function nulTick(dm){LVG.forEach(g=>{const N=g.nul;if(!N)return;const s=g.st;
  if(nulLive(g)){N.dmg+=dm;GAME.score-=dm*1.2;GAME.stats.nulMin=(GAME.stats.nulMin||0)+dm;
    if(!N.gasp&&SIM.t-N.at>=1){N.gasp=SIM.t;const r=meterRange(g)||[180,290];
      pushAlarm(`📶 Slimme meters ${s.id} ${g.name}: spanningen van ${r[0]} V tot ${r[1]} V door elkaar – vermoedelijk een NULBREUK. Spoed: laat LS-veld ${g.id} afschakelen of stuur direct een monteur (LS-venster, N)`,'crit');}}
  else if(!N.safe&&D[g.id].state===0){N.safe=SIM.t;if(SIM.t-N.at<=20)award(15,'Nulbreuk snel veilig gesteld');}
  // monteur ter plaatse: veld uit (als dat nog niet zo is) en repareren
  if(N.arr&&SIM.t>=N.arr){N.arr=0;N.safe||=SIM.t;if(D[g.id].state===1)operate(g.id,0,{crew:true,radio:true});
    if(D[g.id].state===1){N.arr=SIM.t+10;N.safe=0;pushAlarm(`Monteur bij ${s.id}: kan LS-veld ${g.id} nu niet afschakelen – probeert het over 10 min opnieuw`,'warn');return;}
    N.rep=SIM.t+rnd(30,45);
    pushAlarm(`Monteur bij ${s.id}: nulbreuk bevestigd in ${g.id} (${g.name}) – LS-veld uit, reparatie klaar rond ${fmtClock(N.rep)}`,'radio');}
  if(N.rep&&SIM.t>=N.rep){g.nul=null;GAME.stats.nulOk=(GAME.stats.nulOk||0)+1;award(N.dmg<8?50:N.dmg<20?30:10,'Nulbreuk hersteld');
    readyNotice(`Monteur bij ${s.id}: de nul in de LS-kabel ${g.id} (${g.name}) is hersteld – schakel het LS-veld weer in (LS-venster, N)`,null);return;}
  // niemand gestuurd: na lange tijd lost de storingsdienst het alsnog op
  if(!N.disp&&SIM.t-N.at>150){g.nul=null;pushAlarm(`Storingsdienst (0800-nummer): nulbreuk ${s.id} ${g.name} na veel schadeclaims alsnog hersteld`,'warn');}});}
function nulFaults(add){LVG.forEach(g=>{const N=g.nul;if(!N||(!N.gasp&&!N.disp&&!N.safe))return;const r=meterRange(g),off=D[g.id].state===0;
  const det=N.rep?`reparatie tot ${fmtClock(N.rep)} – daarna het LS-veld weer inschakelen`:N.disp?'monteur met spoed onderweg':off?'LS-veld uit – stuur een monteur om de nul te repareren'
    :`${r?`${r[0]}–${r[1]} V`:'te hoge en te lage spanning'} bij klanten, apparaten raken beschadigd – laat LS-veld ${g.id} afschakelen of stuur een monteur`;
  add('nb'+g.id,'crit',`Nulbreuk ${g.st.id} ${g.name}`,det,{tab:'L'},off?g.cust:0);});}
