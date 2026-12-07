
// ============================================================ topologiekleuring in SCADA (roadmap F18, toets Y of de knop ◐ Voeding)
// Kleurt elk netdeel naar de transformator die het voedt: T1, T2, T3 of OS Meppel (koppelkabel).
// Wordt een deel vanuit twee bronnen tegelijk gevoed (parallel), dan krijgt het een eigen, gestippelde kleur.
// De 110 kV-kant houdt zijn gewone kleur. Werkt in alle schema's die nodeClass() gebruiken (10 kV, 20 kV, ring, Meppel en LS).
const TOPO_SRC=[['T1l','T1'],['T2l','T2'],['T3l','T3'],['MPs','MP']];
const TOPO_NAME={T1:'T1',T2:'T2',T3:'T3 (reserve)',MP:'OS Meppel',X:'parallel'};
// zoeken vanaf de laagspanningskant van elke trafo door alles wat geleidt, niet terug door een 110 kV-trafo
function topoCompute(){const src={};
  for(const [n0,k] of TOPO_SRC){if(!EN.has(n0))continue;const seen=new Set([n0]),q=[n0];
    for(let i=0;i<q.length;i++){const a=q[i];src[a]=src[a]&&src[a]!==k?'X':k;
      for(const d of ADJ[a]||[]){if(d.type==='tr'||!conducts(d))continue;const m=d.a===a?d.b:d.a;if(seen.has(m))continue;seen.add(m);q.push(m);}}}
  SLD.topoSrc=src;}
// welke bronnen voeden nu iets? (voor de legenda)
const topoUsed=()=>new Set(Object.values(SLD.topoSrc||{}));
function renderTopoLegend(){const el=$('#topoLegend');if(!el)return;el.classList.toggle('hidden',!SLD.topo);if(!SLD.topo)return;const u=topoUsed();
  const html='<button class="mini tp-btn on" data-topo title="Topologiekleuring uit (Y)">◐ Voeding</button>'+['T1','T2','T3','MP','X'].filter(k=>u.has(k)||k==='T1').map(k=>`<span class="${u.has(k)?'':'dl'}"><i class="tpk tp${k}"></i>${TOPO_NAME[k]}</span>`).join('')+'<span class="dl">· 110 kV en spanningsloos: gewone kleur</span>';
  if(el._h!==html){el._h=html;el.innerHTML=html;}}
function setTopo(on){SLD.topo=on??!SLD.topo;$('#sldLegend')?.classList.toggle('hidden',SLD.topo);
  if(SLD.topo)topoCompute();renderTopoLegend();updateSLD();if(SLD.tab==='L')renderLSTab();
  gisToast(SLD.topo?'Topologiekleuring aan: elk netdeel in de kleur van de trafo die het voedt (Y)':'Topologiekleuring uit');}
document.addEventListener('click',e=>{if(e.target.closest('[data-topo]'))setTopo();});
addEventListener('keydown',e=>{if(e.target.tagName==='INPUT'||e.target.tagName==='SELECT'||e.ctrlKey||e.metaKey)return;if((e.key==='y'||e.key==='Y')&&$('#intro').classList.contains('hidden'))setTopo();});
