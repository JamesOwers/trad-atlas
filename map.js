'use strict';
const bandByName=new Map(bands.map(b=>[b.name,b]));
const acts=new Set((params.get('acts')||'').split(',').filter(id=>bands.some(b=>b.id===id)));
const layerIds=['gigs','festivals','homes'];
const soundLink=name=>'./'+address(new URLSearchParams())+'#'+bandByName.get(name).id;
const keyFor=r=>[r[0],r[2],r[5]].join('|');
const list=el('results');
const cleanPoint=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&Math.abs(p[0])<=90&&Math.abs(p[1])<=180;
const readPoint=s=>s&&s.split(',').map(Number);
const coord=p=>p.map(v=>v.toFixed(5)).join(',');
const allNames=r=>r[2].split(' + ');
let data=null,chosen=null,artist=null,centre=null,privateLocation=false,events=[],pins=[],unmapped=[];
const map=window.L?L.map('map',{zoomSnap:.25,zoomControl:true,minZoom:0,maxZoom:18,worldCopyJump:true,zoomAnimation:false,markerZoomAnimation:false}):null;
const markers=map&&L.layerGroup().addTo(map);
const paths=map&&L.layerGroup().addTo(map);
const regional=()=>map?.fitBounds([[55.7,-4.55],[56.15,-2.92]],{padding:[12,12],animate:false});
const fitPoints=(points,maxZoom=12)=>{if(map&&points.length)map.fitBounds(points,{padding:[32,32],maxZoom,animate:false});};
function makeRows(){
  const unique=new Set(listings.filter(r=>(r[1]||r[0])>=today()));
  if(data)for(const b of bands){
    if(inactiveActs.has(b.name))continue;
    const live=[...diaryRows(data,b),...fromMusicBrainz(data.events||[],b)];
    for(const r of merged(b,live))unique.add(r);
  }
  return [...unique].sort((a,b)=>a[0].localeCompare(b[0]));
}
function dates(){
  const value=el('period').value,start=today();
  if(value==='custom')return [el('first').value||start,el('last').value||'9999-12-31'];
  if(value==='7')return [start,addDays(start,6)];
  if(value.endsWith('m')){
    const d=new Date(start+'T12:00Z'),day=d.getUTCDate();
    d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+Number(value[0]));
    const month=d.getUTCMonth();d.setUTCDate(day);
    if(d.getUTCMonth()!==month)d.setUTCDate(0);
    return [start,d.toISOString().slice(0,10)];
  }
  return [start,'9999-12-31'];
}
function matches(name){
  return included(name)&&(!acts.size||acts.has(bandByName.get(name)?.id));
}
function within(p){
  return !map||!centre||!el('radius').value||map.distance(centre,p)<=1000*Number(el('radius').value);
}
function build(){
  const [from,to]=dates(),groups=new Map();
  unmapped=[];pins=[];
  for(const r of makeRows()){
    if((r[1]||r[0])<from||r[0]>to||!el(r[6]?'festivals':'gigs').checked)continue;
    const {point,precision}=position(r);
    if(!cleanPoint(point)){if(allNames(r).some(matches))unmapped.push(r);continue;}
    if(!within(point))continue;
    const id=r[6]?[r[6],r[3],r[0].slice(0,4)].join('|'):keyFor(r);
    if(!groups.has(id))groups.set(id,{id,point,precision,type:r[6]?'festival':'gig',rows:[],title:r[6]||r[2]});
    const group=groups.get(id);
    group.rows.push(r);
    if(group.rows.length>1&&group.rows.some(a=>a[5]!==r[5])){
      group.point=towns[r[3]]||point;group.precision='Multiple venues · area pin';
    }
  }
  events=[...groups.values()].filter(g=>g.rows.some(r=>allNames(r).some(matches)));
  for(const g of events)g.names=[...new Set(g.rows.flatMap(allNames))];
  pins.push(...events);
  if(el('homes').checked)for(const {name} of bands.filter(b=>matches(b.name))){
    for(const point of originPoints(name))if(within(point))pins.push({point,type:'origin',title:name,names:[name]});
  }
  const count=acts.size;
  el('picker').querySelector('summary').textContent=count?count+' selected':'All artists';
  el('range').hidden=el('period').value!=='custom';
  el('sound').href='./'+address(new URLSearchParams())+(acts.size===1?'#'+[...acts][0]:'');
}
function sync(){
  const q=new URLSearchParams();
  if(acts.size)q.set('acts',[...acts].join(','));
  for(const id of layerIds)if(el(id).checked!==(id!=='homes'))q.set(id,el(id).checked?'1':'0');
  if(el('period').value)q.set('period',el('period').value);
  if(el('period').value==='custom')for(const id of ['first','last'])if(el(id).value)q.set(id,el(id).value);
  if(centre&&!privateLocation&&el('radius').value){q.set('centre',coord(centre));q.set('radius',el('radius').value);}
  if(map&&!privateLocation){const c=map.getCenter();q.set('view',coord([c.lat,c.lng])+','+map.getZoom());}
  if(artist)q.set('artist',bandByName.get(artist).id);
  if(chosen)q.set('event',keyFor(chosen.rows[0]));
  history.replaceState(null,'',location.pathname+address(q));
}
function external(label,href){
  const a=node('a',label);a.href=href;a.target='_blank';a.rel='noopener noreferrer';return a;
}
function artistLinks(names){
  const wrap=node('div');wrap.className='row';
  for(const name of names){
    const button=node('button',name);
    button.className='artistChoice';
    button.setAttribute('aria-pressed',String(artist===name));
    button.title=artist===name?'Clear selection':'Show gigs and festivals for '+name;
    button.onclick=()=>selectArtist(name);
    wrap.append(button);
  }
  return wrap;
}
function artistCard(name){
  const wrap=node('div'),sound=node('a','Sound map →');
  sound.className='sound-link';sound.href=soundLink(name);
  wrap.className='card'+(artist===name?' chosen':'');
  if(chosen&&!chosen.names.includes(name)||artist&&artist!==name)wrap.classList.add('muted');
  wrap.append(artistLinks([name]),node('p',roots[name][2]),sound);
  return wrap;
}
function artistRows(g){
  return g.rows.filter(r=>allNames(r).includes(artist));
}
function card(g){
  const wrap=node('div');wrap.className='card'+(g===chosen?' chosen':'');
  if(g.type==='origin')return artistCard(g.title);
  if(chosen&&g!==chosen||artist&&!g.names.includes(artist))wrap.classList.add('muted');
  const linked=artist&&g.names.includes(artist);
  const rows=linked?artistRows(g):g.rows;
  const first=rows[0],last=rows.map(r=>r[1]||r[0]).sort().pop();
  const heading=node('button',g.title);heading.className='title';heading.onclick=()=>selectEvent(g);
  heading.setAttribute('aria-expanded',String(chosen===g));
  const distance=centre&&map?' · '+(map.distance(centre,g.point)/1000).toFixed(1)+' km':'';
  wrap.append(node('small',shortDate(first[0])+(first[0]===last?'':' – '+shortDate(last))+distance),heading);
  wrap.append(node('p',[rows.length===1?first[5]:'',first[3],first[4]].filter(Boolean).join(' · ')));
  if(linked){
    if(first[7])wrap.append(node('small',first[7]));
    if(rows.length===1)wrap.append(calendars(first));
  }else if(first[6]&&chosen!==g)wrap.append(node('small',g.names.join(' · ')));
  if(chosen===g){
    wrap.append(node('small',g.precision+' · Choose an artist to see their dates'));
    for(const r of g.rows){
      const perf=node('div');perf.className='performance';
      perf.append(artistLinks(allNames(r)));
      const summary=[shortDate(r[0])+(r[1]?' – '+shortDate(r[1]):''),r[5],r[7]].filter(Boolean).join(' · ');
      perf.append(node('p',summary));
      const links=node('div');links.className='row';
      for(const href of r.slice(8,10).filter(Boolean))links.append(external(new URL(href).hostname.replace(/^www\./,'')+' ↗',href));
      perf.append(links,calendars(r));wrap.append(perf);
    }
  }else{
    const a=external('Listing ↗',first[8]);
    const expand=node('button',first[6]?'Line-up & dates':'Details & calendar');
    expand.className='expand';expand.onclick=()=>selectEvent(g);
    wrap.append(expand,a);
  }
  return wrap;
}
function relatedEvents(){
  return events.filter(g=>g.names.includes(artist))
    .sort((a,b)=>artistRows(a)[0][0].localeCompare(artistRows(b)[0][0]));
}
function clearSelection(){
  chosen=null;artist=null;map?.closePopup();
}
function showSelection(){
  render();list.scrollTop=0;
  if(innerWidth<841)el('map').scrollIntoView({block:'start'});
}
function selectArtist(name){
  const toggle=artist===name;
  if(!toggle)window.atlasMetrics?.act(bandByName.get(name).id,chosen?.names.includes(name)?'lineup':'geo');
  clearSelection();
  if(!toggle)artist=name;
  showSelection();
}
function selectEvent(g){
  const toggle=chosen===g;
  clearSelection();
  if(!toggle){
    window.atlasMetrics?.open(g.rows);
    chosen=g;
    if(map&&!map.getBounds().contains(g.point))map.panTo(g.point,{animate:false});
  }
  showSelection();
}
function dot(p,type,title,count=1,state=''){
  const active=state==='active',size=count>1?36:active?28:state==='linked'?23:20;
  const icon=L.divIcon({className:'pin '+type+' '+state,html:count>1?String(count):'',iconSize:[size,size]});
  const marker=L.marker(p,{title,alt:title,icon,keyboard:true,opacity:state==='muted'?.16:1,
    zIndexOffset:active?3000:state==='linked'?1500:0}).addTo(markers);
  marker.getElement().setAttribute('aria-label',title);
  marker.getElement().setAttribute('aria-pressed',String(active));
  return marker;
}
function line(a,b){
  L.polyline([a,b],{color:'#006d61',opacity:.55,weight:3,interactive:false}).addTo(paths);
}
function choosePin(p){
  if(p.type==='origin')selectArtist(p.title);
  else selectEvent(p);
}
function chooser(point,items){
  const div=node('div');div.className='pinChoices';
  for(const item of items){
    const btn=node('button',item.type==='origin'?item.title:shortDate(item.rows[0][0])+' · '+item.title);
    btn.onclick=()=>choosePin(item);
    div.append(btn);
  }
  L.popup({maxHeight:190,autoPanPadding:[14,14]}).setLatLng(point).setContent(div).openOn(map);
}
function drawPins(){
  markers.clearLayers();paths.clearLayers();
  const active=!!(chosen||artist);
  el('map').classList.toggle('highlighting',active);
  if(centre&&el('radius').value){
    L.circle(centre,{radius:Number(el('radius').value)*1000,weight:1,color:'#007870',fillOpacity:.04,interactive:false}).addTo(paths);
    L.circleMarker(centre,{radius:4,color:'#223f40',fillOpacity:1}).addTo(paths);
  }
  // Keep connected markers separate from faded clusters, even if they share a town.
  const selected=artist?originPoints(artist).map(point=>({point,title:artist,type:'origin'})):chosen?[chosen]:[];
  const links=artist?relatedEvents():[];
  if(chosen)for(const name of chosen.names)for(const point of originPoints(name)){
    links.push({point,type:'origin',title:name});
  }
  const clusters=[];
  function cluster(p,state){
    const xy=map.latLngToLayerPoint(p.point);
    const found=clusters.find(c=>c.state===state&&c.xy.distanceTo(xy)<36);
    if(found)found.items.push(p);else clusters.push({xy,items:[p],state});
  }
  for(const p of pins){
    if(p===chosen||artist&&p.names.includes(artist)||chosen&&p.type==='origin'&&chosen.names.includes(p.title))continue;
    cluster(p,active?'muted':'');
  }
  for(const item of links){
    for(const pin of selected)line(pin.point,item.point);
    cluster(item,'linked');
  }
  for(const {items,state,xy} of clusters){
    const first=items[0],many=items.length>1;
    const type=items.every(i=>i.type===first.type)?first.type:'mixed';
    // Offset the linked pin when a band is playing its home town.
    let point=first.point;
    if(state==='linked'&&selected.some(p=>map.latLngToLayerPoint(p.point).distanceTo(xy)<35)){
      const offset=map.latLngToContainerPoint(first.point).x>map.getSize().x/2?-40:40;
      point=map.layerPointToLatLng(xy.add([offset,0]));
      line(first.point,point);
    }
    const marker=dot(point,type,many?items.length+' nearby markers':first.title,items.length,state);
    marker.on('click',()=>{
      if(!many){choosePin(first);return;}
      const distinct=new Set(items.map(i=>coord(i.point)));
      if(state==='linked'||distinct.size===1||map.getZoom()>=17){
        chooser(point,items);return;
      }
      fitPoints(items.map(i=>i.point),18);
    });
  }
  for(const p of selected)dot(p.point,p.type,p.title,1,'active').on('click',()=>choosePin(p));
}
function render(){
  const visible=pins.filter(p=>!map||map.getBounds().contains(p.point));
  if(map)drawPins();
  const shown=visible.filter(p=>p.type!=='origin');
  const origins=[...new Set(visible.filter(p=>p.type==='origin').map(p=>p.title))];
  const dates=artist?relatedEvents():[];
  const count=artist?dates.length:shown.length;
  el('total').textContent=count+' event'+(count===1?'':'s')+(artist?' for '+artist:map?' in view':'');
  list.replaceChildren();
  if(artist){
    list.append(artistCard(artist));
    if(!dates.length)list.append(node('p','No mapped dates for this artist with the current filters.'));
    for(const g of dates)list.append(card(g));
  }
  if(chosen)list.append(card(chosen));
  for(const g of shown)if(g!==chosen&&!dates.includes(g))list.append(card(g));
  if(!visible.length&&!chosen&&!artist)list.append(node('p',pins.length?'Nothing in this area. Try Fit results.':'No matches. Try wider dates or clear the filters.'));
  const others=origins.filter(name=>name!==artist);
  if(others.length){
    list.append(node('h3','Artist origins'));for(const name of others)list.append(artistCard(name));
  }
  if(unmapped.length){
    const d=node('details');d.append(node('summary',unmapped.length+' without coordinates · worldwide'));
    for(const r of unmapped)d.append(node('p',shortDate(r[0])+' · '+r[2]+' '),external(r[5],r[8]));
    list.append(d);
  }
  el('summary').textContent=artist?artist+' · '+count+' matching '+(count===1?'event':'events'):chosen?chosen.title+' · '+chosen.names.length+' artist'+(chosen.names.length>1?'s':''):pins.length+' markers match your filters';
  el('lines').textContent=artist?'Show all dates':'Show all origins';
  el('lines').hidden=el('close').hidden=!(chosen||artist);
  const focus=artist?bandByName.get(artist).id:acts.size===1?[...acts][0]:'';
  el('networkLink').href='network.html'+(focus?'#'+focus:'');
  el('sound').href=artist?soundLink(artist):'./'+address(new URLSearchParams())+(acts.size===1?'#'+[...acts][0]:'');
  sync();
}
function reset(){clearSelection();build();render();list.scrollTop=0;}
function fit(){fitPoints(pins.map(p=>p.point));}
function setCentre(p,local=false){
  centre=p;privateLocation=local;
  if(!el('radius').value)el('radius').value='25';
  reset();
  if(map)map.fitBounds(L.latLng(p).toBounds(+el('radius').value*2000),{padding:[10,10],animate:false});
}
function clearArea(){
  centre=null;privateLocation=false;el('radius').value='';el('town').value='';el('places').replaceChildren();reset();
}
async function search(e){
  e.preventDefault();
  const q=el('town').value.trim(),out=el('places');
  out.replaceChildren();
  if(!q)return;
  const found=Object.keys(towns).find(t=>fold(t)===fold(q));
  if(found){setCentre(towns[found]);return;}
  out.textContent='Finding towns…';
  try{
    const response=await fetch('https://geocoding-api.open-meteo.com/v1/search?'+new URLSearchParams({name:q,count:6,language:'en'}),{credentials:'omit',signal:AbortSignal.timeout(7000)});
    if(!response.ok)throw Error();
    const results=(await response.json()).results||[];
    if(el('town').value.trim()!==q)return;
    out.textContent=results.length?'Choose a location ':'No match. Try another town.';
    for(const r of results){
      const choice=node('button',[r.name,r.admin1,r.country].filter(Boolean).join(', '));
      choice.onclick=()=>{el('town').value=r.name;out.replaceChildren();setCentre([r.latitude,r.longitude]);};
      out.append(choice);
    }
  }catch{out.textContent='Online search unavailable. Choose a place from the suggestions.';}
}
function setup(){
  if(map){
    let errors=0;
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'}).on('tileerror',()=>{
      if(++errors===3)el('places').textContent='Some background tiles could not load. Markers and listings still work.';
    }).addTo(map);
    L.control.scale({imperial:false}).addTo(map);
    const v=readPoint(params.get('view'));
    if(v?.length===3&&cleanPoint(v.slice(0,2))&&Number.isFinite(v[2]))map.setView(v.slice(0,2),v[2]);else regional();
    map.on('moveend',()=>{render();});
  }else el('map').textContent='Map library unavailable. Showing all matching events below. Reload to try again.';
  for(const id of layerIds){
    if(params.has(id))el(id).checked=params.get(id)==='1';
    el(id).onchange=reset;
  }
  for(const id of ['period','first','last','radius']){
    if(params.has(id))el(id).value=params.get(id);
    el(id).onchange=reset;
  }
  const saved=readPoint(params.get('centre'));
  if(cleanPoint(saved))centre=saved;
  el('radius').onchange=()=>{
    if(!el('radius').value){clearArea();return;}
    if(map){const c=map.getCenter();setCentre(centre||[c.lat,c.lng],privateLocation);}
  };
  for(const t of Object.keys(towns).sort())el('towns').append(new Option(t,t));
  for(const {name,id} of [...bands].sort((a,b)=>a.name.localeCompare(b.name,'en'))){
    const label=node('label'),box=node('input');
    box.type='checkbox';box.checked=acts.has(id);
    box.onchange=()=>{box.checked?acts.add(id):acts.delete(id);reset();};
    label.append(box,' '+name);el('choices').append(label);
  }
  el('clearActs').onclick=()=>{acts.clear();for(const c of el('choices').querySelectorAll('input'))c.checked=false;reset();};
  document.addEventListener('click',e=>{if(!el('picker').contains(e.target))el('picker').open=false;});
  el('search').onsubmit=search;
  el('locate').onclick=()=>{
    if(!navigator.geolocation){el('places').textContent='Location unavailable. Search for a town instead.';return;}
    el('places').textContent='Locating…';
    navigator.geolocation.getCurrentPosition(p=>{
      el('town').value='';el('places').textContent='Your location is excluded from shared links.';
      setCentre([p.coords.latitude,p.coords.longitude],true);
    },()=>el('places').textContent='Location unavailable. Search for a town instead.',{timeout:10000});
  };
  el('share').onclick=async()=>{
    sync();
    try{await navigator.clipboard.writeText(location.href);el('share').textContent='Copied';setTimeout(()=>el('share').textContent='Copy link',2000);}
    catch{prompt('Copy this link',location.href);}
  };
  el('local').onclick=()=>{clearArea();regional();};
  el('world').onclick=()=>{clearArea();map?.fitWorld({animate:false});};
  el('fit').onclick=()=>{fit();render();};
  el('close').onclick=reset;
  el('lines').onclick=()=>fitPoints(artist?[...originPoints(artist),...relatedEvents().map(g=>g.point)]:[chosen.point,...chosen.names.flatMap(originPoints)],11);
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&(artist||chosen))reset();});
  originControls(reset);
  el('fresh').textContent='Checking daily feeds…';
  build();
  const wanted=params.get('event');
  const wantedArtist=bands.find(b=>b.id===params.get('artist'))?.name;
  function reveal(){
    const target=wanted&&events.find(g=>g.rows.some(r=>keyFor(r)===wanted));
    if(wantedArtist){
      artist=wantedArtist;
      if(!params.has('view'))el('lines').onclick();
    }else if(target){
      chosen=target;
      if(!params.has('view'))fitPoints([target.point,...target.names.flatMap(originPoints)],11);
      else if(map&&!map.getBounds().contains(target.point))map.panTo(target.point,{animate:false});
    }else if(params.has('fit')){
      el('homes').checked=true;build();fit();
    }
    render();
  }
  reveal();
  const initial=location.href;
  latestData().catch(()=>null).then(d=>{
    const untouched=initial===location.href;
    if(d&&Math.abs(Date.now()-Date.parse(d.date))<4*86400000){
      data=d;
      const sources=[...(d.events?['MusicBrainz']:[]),...Object.keys(d.tours||{})];
      el('fresh').textContent='Checked '+shortDate(d.date)+' · '+sources.join(' and ')+' · Supplemental coverage varies.';
      const previous=chosen?.id;
      build();chosen=events.find(g=>g.id===previous)||null;
      if(untouched)reveal();else render();
    }else el('fresh').textContent='Daily feed unavailable or out of date · Saved listings only.';
  });
}
setup();
