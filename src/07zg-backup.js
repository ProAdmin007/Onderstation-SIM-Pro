
// ============================================================ back-up: opgeslagen spellen, records en instellingen exporteren en importeren (roadmap E1)
// Alles van het spel staat in de browser (localStorage, sleutels die met 'osz-' beginnen). Exporteren maakt er één JSON-bestand van,
// importeren zet het terug, ook op een andere computer of in een andere browser. Records: de hoogste score blijft staan.
const BK_SKIP=/^osz-upd-|^osz-(keyhint|mousehint)$/;   // tijdelijke sleutels gaan niet mee
const BK={msg:''};
function backupData(){const data={};
  for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&k.startsWith('osz-')&&!BK_SKIP.test(k))data[k]=localStorage.getItem(k);}
  return {app:'OS Zuidwolde',kind:'backup',v:1,build:BUILD_ID,date:new Date().toISOString(),data};}
// wat zit er in een back-up? (voor de melding)
function backupSummary(data){const ks=Object.keys(data),n=re=>ks.filter(k=>re.test(k)).length;
  const parts=[[n(/^osz-save(-[123])?$/),'opgeslagen spel','opgeslagen spellen'],[n(/^osz-best-/),'record','records'],[n(/^osz-(gfx|audio|mouse|automeet|coach|coachbox|sldz)$/),'instelling','instellingen']];
  return parts.filter(p=>p[0]).map(([c,a,b])=>`${c} ${c===1?a:b}`).join(', ')||'geen gegevens';}
function exportBackup(){const b=backupData(),d=new Date(),ymd=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(b,null,1)],{type:'application/json'}));a.download=`os-zuidwolde-backup-${ymd}.json`;
  document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
  BK.msg=`✓ Back-up gedownload: ${backupSummary(b.data)}.`;renderBackup();return b;}
// tekst van een back-upbestand terugzetten (resultaat: ok en een melding)
function importBackupText(txt){let b;try{b=JSON.parse(txt);}catch(e){return {ok:false,msg:'⚠ Dit is geen geldig back-upbestand (geen JSON).'};}
  if(b?.app!=='OS Zuidwolde'||b.kind!=='backup'||!b.data||typeof b.data!=='object')return {ok:false,msg:'⚠ Dit bestand is geen back-up van de Onderstation Simulator.'};
  const ks=Object.keys(b.data).filter(k=>k.startsWith('osz-')&&!BK_SKIP.test(k)&&typeof b.data[k]==='string');if(!ks.length)return {ok:false,msg:'⚠ De back-up is leeg.'};
  let n=0;try{for(const k of ks){const v=b.data[k];
      if(k.startsWith('osz-best-')){const cur=+localStorage.getItem(k)||0;if(+v>cur){localStorage.setItem(k,v);n++;}continue;}   // records: de hoogste blijft
      localStorage.setItem(k,v);n++;}}
  catch(e){return {ok:false,msg:`⚠ Terugzetten mislukt: ${e.message}`};}
  const sub={};ks.forEach(k=>sub[k]=1);
  return {ok:true,n,msg:`✓ Back-up van ${b.date?new Date(b.date).toLocaleDateString('nl-NL',{day:'numeric',month:'long',year:'numeric'}):'onbekende datum'} teruggezet: ${backupSummary(sub)}. Instellingen gelden vanaf de volgende start.`};}
function importBackupFile(f){if(!f)return;const r=new FileReader();r.onload=()=>{const res=importBackupText(String(r.result));BK.msg=res.msg;if(res.ok&&$('#menu'))renderMenu();renderBackup();};
  r.onerror=()=>{BK.msg='⚠ Het bestand kon niet worden gelezen.';renderBackup();};r.readAsText(f);}
// in het hoofdmenu (onderaan)
function backupHtml(){return `<div class="mh">Back-up</div><div class="bk-row"><button class="mini" data-bk="export" title="Download al je opgeslagen spellen, records en instellingen als één bestand">⬇ Back-up maken</button>
  <button class="mini" data-bk="import" title="Zet een eerder gemaakte back-up terug, ook op een andere computer">⬆ Back-up terugzetten</button><input type="file" id="bkFile" accept=".json,application/json" hidden>
  <span class="bk-msg">${BK.msg||'Je spellen staan alleen in deze browser. Maak af en toe een back-up, of neem hem mee naar een andere computer.'}</span></div>`;}
function renderBackup(){const el=$('#bkWrap');if(el)el.innerHTML=backupHtml();}
document.addEventListener('click',e=>{const b=e.target.closest('[data-bk]');if(!b)return;if(b.dataset.bk==='export')exportBackup();else $('#bkFile')?.click();});
document.addEventListener('change',e=>{if(e.target.id==='bkFile'){importBackupFile(e.target.files[0]);e.target.value='';}});
