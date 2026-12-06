
// ============================================================ uitlegkaarten (toets J): hoe werkt het energiesysteem, kort en in eigen woorden
// Te openen vanuit het hoofdmenu, de balk onderin en vanuit lessen en use cases (stap of les met 'uitleg').
// Elk element met data-expl="sleutel" opent de kaart met die sleutel.
const EXPL_CHAIN=[['⚡','Opwekking','centrales, wind op zee'],['🗼','Transportnet','380 en 220 kV · TenneT'],['🔌','110 kV','regionaal transport · TenneT'],['🏭','Onderstation','110 naar 10 en 20 kV'],
  ['〰','MS-net','10 en 20 kV · ringen'],['🏠','MS-station','10 kV naar 400 V'],['🏘','LS-net','400/230 V · straten'],['💡','Afnemer','woning, bedrijf, laadpaal']];
const EXPL={
  keten:{icon:'🔗',t:'De elektriciteitsketen',html:()=>`<div class="ex-chain">${EXPL_CHAIN.map(([i,a,b],k)=>`${k?'<span class="ex-arr">→</span>':''}<div class="ex-node"><span>${i}</span><b>${a}</b><small>${b}</small></div>`).join('')}</div>
    <p>Stroom gaat van de opwekking naar de afnemer, en bij elke stap omlaag in spanning. Hoge spanning is nodig om veel vermogen over grote afstand te brengen met weinig verlies. Dichter bij de klant gaat de spanning stap voor stap omlaag.</p>
    <p><b>Steeds vaker loopt het ook andersom.</b> Zonnepanelen op daken leveren terug in het laagspanningsnet, zonneparken en windturbines op land in het middenspanningsnet. Op een zonnige middag kan het net vol zitten <i>van onderaf</i>.</p>
    <div class="ex-sim"><b>In de simulator</b> zie je de hele keten vanaf 110 kV: de lijnen van TenneT, het onderstation OS Zuidwolde met trafo's naar 10 en 20 kV, de 10 kV-ringen langs de MS-stations en de straten op laagspanning (toets N). Het zonnepark levert in op 20 kV.</div>`},
  rollen:{icon:'👥',t:'Wie doet wat?',html:()=>`<table class="ex-tab">
    <tr><td><b>Producent</b></td><td>Wekt stroom op: een centrale, een windpark, een zonnepark, en ook een huishouden met zonnepanelen.</td></tr>
    <tr><td><b>TenneT</b></td><td>Landelijke netbeheerder (TSO): het hoogspanningsnet van 110 kV en hoger. Houdt ook vraag en aanbod in balans, elk kwartier.</td></tr>
    <tr><td><b>Regionale netbeheerder</b></td><td>Beheert het midden- en laagspanningsnet in een regio: aansluiten, onderhouden, storingen verhelpen, uitbreiden. Mag zelf <i>geen</i> stroom produceren of verkopen: het net is er voor iedereen.</td></tr>
    <tr><td><b>Leverancier</b></td><td>Koopt stroom in en verkoopt hem aan de klant. Is meestal het eerste aanspreekpunt van een klant, ook als die belt over een storing.</td></tr>
    <tr><td><b>BRP</b></td><td>Programmaverantwoordelijke: geeft per kwartier op hoeveel zijn klanten afnemen en invoeden, en betaalt als dat afwijkt (onbalans).</td></tr>
    <tr><td><b>Aggregator</b></td><td>Bundelt veel kleine flexibele apparaten (batterijen, laadpalen, warmtepompen) en verhandelt die flexibiliteit.</td></tr>
    <tr><td><b>CSP</b></td><td>Congestieserviceprovider: biedt de netbeheerder flex aan om een vol net te ontlasten.</td></tr>
    <tr><td><b>ACM</b></td><td>Toezichthouder: stelt de tarieven en de regels (codes) vast en controleert of netbeheerders doelmatig werken.</td></tr></table>
    <div class="ex-sim"><b>In de simulator</b> ben jij de bedrijfsvoerder van de regionale netbeheerder. TenneT zie je terug bij lijnstoringen op 110 kV, de flexklanten en hun contracten in het flexvenster (C).</div>`},
  congestie:{icon:'🚦',t:'Waarom is het net vol?',html:()=>`<p><b>Netcongestie</b> betekent dat een kabel of trafo op sommige momenten meer moet transporteren dan hij aankan. Het net is jarenlang aangelegd voor een vraag die langzaam groeide. Nu komt er in korte tijd veel bij:</p>
    <ul><li><b>afname:</b> warmtepompen, elektrische auto's en bedrijven die van gas overstappen. Op een koude winteravond komt alles tegelijk thuis: de piek;</li>
    <li><b>invoeding:</b> zonnepanelen en zonneparken. Op een zonnige middag in het voorjaar is de vraag laag en de opwek hoog.</li></ul>
    <p>Het probleem zit in de <b>gelijktijdigheid</b>: het grootste deel van de dag is er ruimte genoeg, maar het net moet de piek aankunnen. Een te warme kabel veroudert sneller en kan uiteindelijk falen.</p>
    <p>Zit het net vol, dan kan een netbeheerder nieuwe of grotere aansluitingen soms niet direct toestaan: er ontstaat een <b>wachtrij</b>. Volgens het prioriteringskader mogen maatschappelijke functies (zoals zorg, onderwijs en veiligheid) en partijen die het net juist ontlasten voorrang krijgen.</p>
    <div class="ex-sim"><b>In de simulator</b> zie je congestie aan de kabeltemperatuur (tabblad K) en de prognose (tabblad Prognose). Probeer Les 8 en de use case <i>Kabel verzwaren</i>.</div>`},
  oplossingen:{icon:'🧰',t:'Wat kun je eraan doen?',html:()=>`<table class="ex-tab">
    <tr><td><b>Verzwaren</b></td><td>Dikkere kabels, extra trafo's, een nieuw station. De echte oplossing, maar het kost geld, ruimte, vergunningen en monteurs: van weken voor één kabel tot jaren voor een nieuwe lijn.</td></tr>
    <tr><td><b>Slim schakelen</b></td><td>Het normaal-open punt in een ring verleggen, zodat de belasting beter verdeeld is over de kabels.</td></tr>
    <tr><td><b>Flex inzetten</b></td><td>Klanten afspreken dat ze op drukke momenten minder afnemen of invoeden, tegen een vergoeding (congestiemanagement).</td></tr>
    <tr><td><b>Anders aansluiten</b></td><td>Een aansluiting die niet altijd volledig vermogen garandeert (non-firm) of alleen op vaste uren (tijdsblok): sneller aangesloten, minder zekerheid.</td></tr>
    <tr><td><b>Opslag</b></td><td>Een batterij laadt als er ruimte is en ontlaadt op de piek. Bij een bedrijf, in de wijk of bij een zonnepark.</td></tr>
    <tr><td><b>Prijsprikkels</b></td><td>Tarieven die afhangen van het moment, zodat het loont om het gebruik te verschuiven naar rustige uren.</td></tr></table>
    <div class="ex-sim"><b>In de simulator</b> kies je in de use case <i>Kabel verzwaren</i> tussen flex, verzwaren en een tweede kabel. Flex roep je af in het flexvenster (C).</div>`},
  flex:{icon:'🤝',t:'Flexcontracten',html:()=>`<p>Een netbeheerder kan met grote klanten afspreken dat ze hun vermogen aanpassen als het net vol zit. In de simulator zitten vier vormen:</p>
    <table class="ex-tab"><tr><td><b>${FLEX_TYPE.afroep}</b></td><td>Capaciteitsbeperkend contract op afroep: jij vraagt de klant om op bepaalde uren minder af te nemen. Op tijd (minstens 3 uur vooraf, vanuit de prognose) is het goedkoper dan op het laatste moment (intraday).</td></tr>
    <tr><td><b>${FLEX_TYPE.blok}</b></td><td>Vaste uren waarin de klant minder afneemt, elke dag. Geen afroep nodig, wel minder vrijheid voor de klant.</td></tr>
    <tr><td><b>${FLEX_TYPE.blokstroom}</b></td><td>Een transportrecht dat volledig vermogen geeft in vaste uren, hier 's nachts, als het net rustig is.</td></tr>
    <tr><td><b>${FLEX_TYPE.nonfirm}</b></td><td>Alternatief transportrecht zonder garantie: bij drukte mag de netbeheerder het vermogen beperken. Hier het zonnepark.</td></tr></table>
    <div class="ex-sim"><b>In de simulator</b> zie je in de prognose wanneer het druk wordt en roep je in het flexvenster (C) op tijd af. Een gestreepte lijn laat zien hoe het zonder flex zou gaan.</div>`},
  storing:{icon:'🛠',t:'Van storing naar herstel',html:()=>`<ol class="ex-steps"><li><b>Melding</b> – SCADA (een veld valt uit), een slimme meter (last gasp) of een klant aan de telefoon.</li>
    <li><b>Isoleren</b> – het kapotte stuk kabel aan beide kanten vrijschakelen, zodat de rest weer spanning kan krijgen.</li>
    <li><b>Omschakelen</b> – via het normaal-open punt de stations achter de fout van de andere kant voeden. Zo zijn de meeste klanten binnen het uur terug.</li>
    <li><b>Foutplaats bepalen</b> – met de meetwagen en de kabelkaart (GIS) de plek tot op enkele meters bepalen.</li>
    <li><b>Veilig werken</b> – vrijschakelen, vergrendelen, spanningsloos controleren, aarden en kortsluiten, afschermen: de vijf veiligheidsregels.</li>
    <li><b>Repareren</b> – graven, een nieuwe mof zetten, dichten.</li>
    <li><b>Normaliseren</b> – aarde eraf, inschakelen, het normaal-open punt terug op zijn vaste plek.</li></ol>
    <p>Hoe lang klanten gemiddeld zonder stroom zitten, meet de sector in <b>uitvalminuten</b> per klant per jaar. Snel isoleren en omschakelen maakt het grootste verschil.</p>
    <div class="ex-sim"><b>In de simulator</b> doorloop je dit in de use case <i>Storing oplossen</i> en in de lessen over de ring.</div>`},
  aansluiten:{icon:'🏗',t:'Nieuwe klanten aansluiten',html:()=>`<p>Wie een aansluiting aanvraagt, moet die krijgen: de netbeheerder heeft een <b>aansluitplicht</b>. Maar of er ook genoeg <b>transportcapaciteit</b> is, hangt af van het net erachter.</p>
    <ul><li>Een woonwijk vraagt per huis weinig, maar door warmtepompen en laadpalen samen veel tegelijk.</li>
    <li>Een bedrijf met een grote aansluiting kan in één klap een hele trafo vullen.</li>
    <li>De netbeheerder kijkt welk MS-station en welke kabel de nieuwe vraag aankunnen, ook op het drukste moment, en wat er al gepland is.</li></ul>
    <p>Is er geen ruimte, dan komt de klant in een wachtrij, of krijgt de klant een aansluiting met voorwaarden (flex, tijdsblok), of moet er eerst verzwaard worden. Ruimte in de straat, vergunningen en monteurs bepalen hoe snel dat gaat.</p>
    <div class="ex-sim"><b>In de simulator</b> sluit je in de use case <i>Nieuwe klanten aansluiten</i> een nieuwbouwwijk met een bakkerij aan en kies je het MS-station.</div>`},
  meter:{icon:'📶',t:'Slimme meters',html:()=>`<p>Bijna elke woning heeft een slimme meter. Voor de bedrijfsvoerder zijn twee dingen nuttig:</p>
    <ul><li><b>Last gasp</b> – valt de spanning weg, dan stuurt de meter nog snel een laatste bericht. Zo zie je een LS-storing in een straat al voordat de eerste klant belt. Niet elk bericht komt aan, dus het aantal is een ondergrens.</li>
    <li><b>Spanning per adres</b> – je kunt de spanning op afstand uitlezen. Handig bij klachten over zonnepanelen die uitvallen (spanning te hoog) en om te zien of een probleem in het net zit of in de eigen installatie van de klant.</li></ul>
    <p>Het gebruik van meetgegevens is aan regels gebonden: een netbeheerder gebruikt ze alleen voor zijn taak, zoals het oplossen van storingen.</p>
    <div class="ex-sim"><b>In de simulator</b> komen last-gasp meldingen in de alarmen en in Lopende storingen. Op de kabeltablet (G) staan de meters als stipjes langs de LS-kabels, en aan de telefoon kun je de meter van de beller uitlezen.</div>`}};
// achtergrond bij lessen en use cases (knop in het lespaneel)
[['les3','storing'],['les8','congestie'],['les11','meter'],['uc1','congestie'],['uc2','storing'],['uc3','aansluiten']].forEach(([k,v])=>{if(LESSONS[k])LESSONS[k].uitleg??=v;});
const EXPL_ORDER=['keten','rollen','congestie','oplossingen','flex','aansluiten','storing','meter'];
let explKey='keten';
const explOpen=()=>!$('#explWin').classList.contains('hidden');
function openExpl(k){if(k&&EXPL[k])explKey=k;if(!explOpen()){modalOpen('expl');if(FP.on)unlockPointer();$('#explWin').classList.remove('hidden');}renderExpl();}
function closeExpl(){$('#explWin').classList.add('hidden');modalClose('expl');}
function renderExpl(){const e=EXPL[explKey],i=EXPL_ORDER.indexOf(explKey),nb=EXPL_ORDER[i+1];
  $('#explWin').innerHTML=`<div class="card pr"><div class="eyebrow">Uitleg · hoe werkt het energiesysteem?</div>
    <div class="ex-wrap"><nav>${EXPL_ORDER.map(k=>`<button class="${k===explKey?'on':''}" data-expl="${k}"><span>${EXPL[k].icon}</span>${EXPL[k].t}</button>`).join('')}</nav>
    <div class="ex-body"><h2>${e.icon} ${e.t}</h2>${e.html()}</div></div>
    <div class="rep-btns">${nb?`<button data-expl="${nb}">Volgende: ${EXPL[nb].t} →</button>`:''}<button class="primary" data-eclose>Sluiten <kbd>J</kbd></button></div></div>`;
  $('#explWin .ex-body').scrollTop=0;}
document.addEventListener('click',e=>{const b=e.target.closest('[data-expl]');if(b){e.preventDefault();return openExpl(b.dataset.expl);}
  if(e.target.closest('[data-eclose]')||e.target.id==='explWin')closeExpl();});
$('#explBtn')?.addEventListener('click',()=>explOpen()?closeExpl():openExpl());
addEventListener('keydown',e=>{if(e.target.tagName==='INPUT'||e.target.tagName==='SELECT'||e.ctrlKey||e.metaKey)return;
  if(e.key==='Escape'&&explOpen()){e.stopImmediatePropagation();return closeExpl();}
  if((e.key==='j'||e.key==='J')&&$('#intro').classList.contains('hidden'))explOpen()?closeExpl():openExpl();});
