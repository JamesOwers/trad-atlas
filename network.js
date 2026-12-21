(()=>{
'use strict';
const $=id=>document.getElementById(id);
const {acts,people,byAct,sources}=buildArchive(musicianArchive,bands);
const mapped=new Map(bands.map(b=>[b.id,b]));
const names=new Map([...mapped.keys()].map(id=>[id,acts.get(id)]));
const credits=[...byAct.values()].flat().filter(r=>mapped.has(r.act));
for(const r of credits)names.set(r.person,people[r.person]);
const filters=['mode','family','origin','role','status'];
const start='related-barrule';
const isPerson=id=>Object.hasOwn(people,id);
function tag(type,label){
  const n=document.createElement(type);n.textContent=label||'';return n;
}
function link(label,url){
  const a=tag('a',label);a.href=url;return a;
}
function button(label,fn){
  const b=tag('button',label);b.onclick=fn;return b;
}
function svg(type,parent,attrs){
  const n=document.createElementNS('http://www.w3.org/2000/svg',type);
  for(const [key,value] of Object.entries(attrs))n.setAttribute(key,value);
  parent.append(n);return n;
}
const sorted=[...names].sort((a,b)=>a[1].localeCompare(b[1],'en'));
function display(id){
  const name=names.get(id);
  return sorted.some(([k,n])=>n===name&&k!==id)?name+(isPerson(id)?' (musician)':' (act)'):name;
}
const labels=new Map(sorted.map(([id])=>[id,display(id)]));
for(const [key,name] of Object.entries(creditTypes))$('role').add(new Option(name,key));
for(const region of regions)$('origin').add(new Option(region,region));
for(const [name,color] of families){
  $('family').add(new Option(name,name));
  const item=tag('span',name);item.style.borderColor=color;$('legend').append(item);
}
const roster=['member','solo','former','historical','snapshot'];
function matches(r){
  const role=$('role').value,origin=$('origin').value,status=$('status').value,family=$('family').value;
  const name=acts.get(r.act);
  return (!role||(role==='membership'?roster.includes(r.type):role===r.type))
    &&(!origin||roots[name][0].includes(regions.indexOf(origin)))
    &&(!status||inactiveActs.has(name)===(status==='inactive'))
    &&(!family||(r.instruments.length?r.instruments:['']).some(i=>familyOf(i)===family));
}
let focus=start,to='',whole=false,graph,edges,ids,path;
function save(){
  const q=new URLSearchParams();
  for(const k of filters)if($(k).selectedIndex>0)q.set(k,$(k).value);
  if(to)q.set('to',to);
  if(whole)q.set('all','1');
  const url=location.pathname+(q.size?'?'+q:'')+'#'+focus;
  if(url!==location.pathname+location.search+location.hash)history.pushState(null,'',url);
  render();
}
function load(){
  const q=new URLSearchParams(location.search);
  for(const k of filters){
    $(k).value=q.get(k)||'';
    if($(k).selectedIndex<0)$(k).selectedIndex=0;
  }
  focus=names.has(location.hash.slice(1))?location.hash.slice(1):start;
  to=names.has(q.get('to'))?q.get('to'):'';
  whole=!to&&q.get('all')==='1';
  if(isPerson(focus)||isPerson(to))$('mode').value='both';
  render();
}
function explore(id){
  focus=id;whole=false;to='';save();
}
function normalize(s){
  return s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
}
for(const k of ['from','to']){
  const field=$(k);
  field.onfocus=()=>field.select();
  field.onblur=()=>{field.value=labels.get(k==='from'?focus:to)||'';};
  function choose(enter){
    const value=normalize(field.value);
    if(!value&&k==='to'){to='';save();return;}
    const options=[...$('names').options];
    const match=options.find(o=>normalize(o.value)===value)
      ||(enter&&value&&options.find(o=>normalize(o.value).includes(value)));
    if(!match){if(enter)$('message').textContent='Choose a name in the list.';return;}
    if(k==='from')explore(match.dataset.id);
    else{to=match.dataset.id;whole=false;save();}
  }
  field.oninput=()=>choose(false);
  field.onkeydown=e=>{if(e.key==='Enter')choose(true);};
}
for(const k of filters)$(k).onchange=()=>{
  if($('mode').value==='shared'){
    if(isPerson(focus))focus=credits.find(r=>r.person===focus).act;
    if(isPerson(to))to='';
  }
  save();
};
$('whole').onclick=()=>{whole=!whole;to='';save();};
$('reset').onclick=()=>{
  filters.forEach(k=>$(k).selectedIndex=0);
  explore(start);
};
function expand(){
  const full=document.body.classList.toggle('expanded');
  $('expand').textContent=full?'Exit full screen':'Full screen';
  document.querySelectorAll('main > :not(#explorer)').forEach(n=>n.inert=full);
}
$('expand').onclick=expand;
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&document.body.classList.contains('expanded'))expand();
});
// The fragment stores the selected act or person. Move keyboard focus
// without letting the in-page shortcut overwrite that shareable selection.
$('skip').onclick=event=>{
  event.preventDefault();
  $('connections').focus({preventScroll:true});
  $('connections').scrollIntoView({block:'start'});
};
$('copy').onclick=async()=>{
  try{await navigator.clipboard.writeText(location.href);$('message').textContent='Link copied';}
  catch{const field=tag('input');field.value=location.href;$('message').replaceChildren(field);field.select();}
};
function inspect(e){
  const panel=$('evidence');
  panel.replaceChildren(button('Close details',()=>{panel.replaceChildren();$('skip').focus();}),
    tag('h3',names.get(e.a)+' ↔ '+names.get(e.b)));
  for(const [person,rows] of e.people){
    panel.append(link(people[person],'musicians.html#'+person));
    for(const r of rows){
      const entry=tag('article');
      const when=r.at||[r.start&&'From '+r.start,r.end&&'Until '+r.end].filter(Boolean).join(' · ')||'Undated';
      entry.append(link(acts.get(r.act),'./#'+r.act),' · '+creditTypes[r.type],
        tag('p',[...r.instruments,...r.roles].map(creditLabel).join(', ')||'Role unspecified'),
        tag('small',when+' · '+r.scope));
      for(const key of r.sources){
        const {url,indexed,checked}=sources[key];
        const note=tag('small');
        note.append(link(new URL(url).hostname,url),(indexed?' · Indexed text ':' · Checked ')+checked);
        entry.append(note);
      }
      panel.append(entry);
    }
  }
  panel.focus({preventScroll:true});panel.scrollIntoView({block:'start'});
}
function render(){
  const shared=$('mode').value==='shared';
  graph=networkGraph(credits.filter(matches),shared);
  path=to?graph.path(focus,to):[];
  edges=whole?graph.edges:to?path.slice(1).map((id,i)=>graph.adj.get(path[i]).get(id))
    :[...graph.adj.get(focus)?.values()||[]];
  ids=whole?[...graph.adj.keys()]:to&&path.length?path:[focus,...(to?[]:graph.adj.get(focus)?.keys()||[])];
  $('names').replaceChildren();
  for(const [id,name] of labels){
    if(shared&&isPerson(id))continue;
    const opt=new Option(name,name);opt.dataset.id=id;$('names').append(opt);
  }
  $('from').value=labels.get(focus);$('to').value=labels.get(to)||'';
  $('whole').setAttribute('aria-pressed',String(whole));
  $('whole').textContent=whole?'Local view':'All acts';
  $('sound').href=mapped.has(focus)?'./#'+focus:'./';
  $('geo').href=mapped.has(focus)?'map.html?acts='+focus+'&fit=1':'map.html';
  $('heading').textContent=whole?'Whole network':labels.get(focus)+(to?' → '+labels.get(to):'');
  $('links').replaceChildren();
  if(!whole)$('links').append(isPerson(focus)?link('Musician profile','musicians.html#'+focus):link('Act profile','./#'+focus));
  $('result').textContent=to&&!path.length?'No documented path with these filters.':
    !edges.length&&to?'Same starting point and destination.':
    !edges.length?'No connections with these filters. Try widening them.':
    edges.length+(edges.length===1?' link':' links')+(to?' · '+path.map(k=>names.get(k)).join(' → '):'');
  $('message').textContent='';
  $('sheet').scrollTop=0;
  $('rows').replaceChildren();$('evidence').replaceChildren();
  for(const e of edges){
    const li=tag('li');
    const ends=[e.a,e.b].filter(id=>whole||to||id!==focus);
    for(const id of ends)li.append(button(labels.get(id),()=>{
      explore(id);
      $('heading').focus({preventScroll:true});
      if(!document.body.classList.contains('expanded'))$('explorer').scrollIntoView();
    }));
    const details=button(shared?e.people.size+' shared':'Evidence',()=>inspect(e));
    details.setAttribute('aria-label',details.textContent+' · '+names.get(e.a)+' and '+names.get(e.b));
    li.append(details);$('rows').append(li);
  }
  draw();
}
// A local ring keeps direct neighbours stable. Whole-network positions are
// relaxed once, using only the displayed links, with no animation or requests.
function layout(){
  const points=new Map(),n=ids.length;
  ids.forEach((id,i)=>{
    const a=whole?i*2.4:(i-1)*2*Math.PI/Math.max(1,n-1)-Math.PI/2;
    const r=whole?80*Math.sqrt(i):i?Math.max(126,(n-1)*28):0;
    // Use the height of narrow phones to keep labels legible for small groups.
    if(!whole&&!to&&n<=6&&$('plot').clientWidth<500){
      const slots=[[[0,0]],[[0,0],[0,-115]],[[0,0],[0,-115],[0,115]],
        [[0,0],[0,-115],[-78,110],[78,110]],
        [[0,0],[-78,-115],[78,-115],[-78,110],[78,110]],
        [[0,0],[-78,-115],[78,-115],[-85,85],[85,85],[0,185]]];
      const [x,y]=slots[n-1][i];points.set(id,{x,y});return;
    }
    points.set(id,to?{x:(i%2)*140,y:i*100}:{x:r*Math.cos(a),y:r*Math.sin(a)});
  });
  if(!whole)return points;
  const ps=[...points.values()];
  for(let step=0;step<100;step++){
    for(const e of edges){
      const a=points.get(e.a),b=points.get(e.b);
      const x=(a.x-b.x)*.05,y=(a.y-b.y)*.05;
      a.x-=x;a.y-=y;b.x+=x;b.y+=y;
    }
    for(let i=0;i<n;i++)for(let j=0;j<i;j++){
      const a=ps[i],b=ps[j],x=a.x-b.x,y=a.y-b.y,d=Math.hypot(x,y)||1;
      if(d>155)continue;
      const k=(155-d)*.18/d;
      a.x+=k*x;a.y+=k*y;b.x-=k*x;b.y-=k*y;
    }
  }
  return points;
}
let scale=1,x=0,y=0,points;
function project(){
  $('drawing').setAttribute('transform','translate('+x+' '+y+') scale('+scale+')');
}
function fit(){
  if(!points?.size)return;
  const w=$('plot').clientWidth,h=$('plot').clientHeight-52;
  const xs=[...points.values()].map(p=>p.x),ys=[...points.values()].map(p=>p.y);
  const l=Math.min(...xs),r=Math.max(...xs),t=Math.min(...ys),b=Math.max(...ys);
  scale=Math.min(1.45,w/(r-l+176),h/(b-t+124));
  x=w/2-scale*(l+r)/2;y=h/2-scale*(t+b+24)/2;project();
}
function draw(){
  const root=$('drawing');root.replaceChildren();points=layout();
  for(const e of edges){
    const a=points.get(e.a),b=points.get(e.b),g=svg('g',root,{});
    const coords={x1:a.x,y1:a.y,x2:b.x,y2:b.y};
    // A studio-only credit at either end cannot establish shared membership.
    const strength=Math.max(...[...e.people.values()].map(rows=>{
      const sides=new Map();
      for(const r of rows){
        const rank=['member','solo'].includes(r.type)?3:roster.includes(r.type)?2:1;
        sides.set(r.act,Math.max(rank,sides.get(r.act)||0));
      }
      return Math.min(...sides.values());
    }));
    const dash=strength===3?'none':strength===2?'9 6':'2 6';
    svg('line',g,{...coords,stroke:'var(--quiet)','stroke-width':Math.min(10,1+e.people.size),'stroke-dasharray':dash,'stroke-linecap':'round'});
    svg('line',g,{...coords,stroke:'transparent','stroke-width':22});
    svg('title',g,{}).textContent=names.get(e.a)+' ↔ '+names.get(e.b)+' · '+[...e.people.keys()].map(id=>people[id]).join(', ');
    g.onclick=()=>inspect(e);
  }
  const visible=new Set();
  for(const [id,p] of points){
    const g=svg('g',root,{transform:'translate('+p.x+' '+p.y+')'});
    const r=11+Math.min(16,Math.sqrt(graph.adj.get(id)?.size||0)*4);
    if(id===focus||id===to)svg('circle',g,{r:r+6,fill:'none',stroke:'var(--ink)','stroke-width':1.5});
    const b=mapped.get(id);
    if(b){
      const inactive=inactiveActs.has(b.name);
      svg('circle',g,{r,fill:inactive?'var(--gray)':b.g===null?'var(--paper)':'var(--band)',
        'fill-opacity':inactive||b.g===null||b.g>=20?1:b.g>=10?.65:.35,stroke:inactive?'var(--gray)':'var(--band)','stroke-width':2});
    }else{
      const roles=[...graph.grouped.get(id)?.values()||[]].flat();
      const instruments=[...new Set(roles.flatMap(row=>row.instruments))];
      const colors=families.filter(f=>(instruments.length?instruments:['']).some(i=>familyOf(i)===f[0]));
      colors.forEach(f=>visible.add(f[0]));
      svg('circle',g,{r,fill:'var(--paper)'});
      colors.forEach(([,color],i)=>svg('circle',g,{r,fill:'none',stroke:color,'stroke-width':6,
        pathLength:colors.length,'stroke-dasharray':'1 '+(colors.length-1),'stroke-dashoffset':-i,transform:'rotate(-90)'}));
      svg('title',g,{}).textContent=instruments.map(creditLabel).join(', ')||'Instrument unspecified';
    }
    const lines=[''];
    for(const word of names.get(id).split(' ')){
      if(lines.at(-1)&&lines.at(-1).length+word.length>16)lines.push('');
      lines[lines.length-1]+=(lines.at(-1)?' ':'')+word;
    }
    lines.forEach((line,i)=>svg('text',g,{y:r+23+i*16,'text-anchor':'middle'}).textContent=line);
    g.onclick=()=>explore(id);
  }
  $('families').replaceChildren();
  for(const [name,color] of families){
    if(!visible.has(name))continue;
    const item=tag('span',name);item.style.borderColor=color;$('families').append(item);
  }
  fit();
}
function zoom(k,cx=$('plot').clientWidth/2,cy=$('plot').clientHeight/2){
  const next=Math.max(.025,Math.min(5,scale*k));
  x=cx+(x-cx)*next/scale;y=cy+(y-cy)*next/scale;scale=next;project();
}
$('plus').onclick=()=>zoom(1.4);$('minus').onclick=()=>zoom(1/1.4);$('fit').onclick=fit;
const plot=$('plot'),touches=new Map();
let moved=false;
plot.addEventListener('wheel',e=>{
  e.preventDefault();const rect=plot.getBoundingClientRect();
  zoom(e.deltaY<0?1.16:1/1.16,e.clientX-rect.left,e.clientY-rect.top);
},{passive:false});
plot.onpointerdown=e=>{
  if(!touches.size)moved=false;
  touches.set(e.pointerId,e);
};
plot.onpointermove=e=>{
  const prev=touches.get(e.pointerId);if(!prev)return;
  const dx=e.clientX-prev.clientX,dy=e.clientY-prev.clientY;
  if(!moved&&Math.hypot(dx,dy)<5)return;
  moved=true;plot.setPointerCapture(e.pointerId);
  if(touches.size===2){
    const other=[...touches.values()].find(t=>t.pointerId!==e.pointerId);
    const distance=t=>Math.hypot(t.clientX-other.clientX,t.clientY-other.clientY);
    const rect=plot.getBoundingClientRect();
    zoom(distance(e)/(distance(prev)||1),other.clientX-rect.left,other.clientY-rect.top);
  }else{x+=dx;y+=dy;project();}
  touches.set(e.pointerId,e);
};
plot.onpointerup=plot.onpointercancel=e=>touches.delete(e.pointerId);
plot.addEventListener('click',e=>{if(moved)e.stopPropagation();},true);
let lastWidth=0;
new ResizeObserver(()=>{
  if(!whole&&points&&ids.length<=6&&(lastWidth<500)!==(plot.clientWidth<500))draw();
  else fit();
  lastWidth=plot.clientWidth;
}).observe(plot);
window.addEventListener('popstate',load);
load();
})();
