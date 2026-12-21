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
let focus=start,to='',view='grow',whole=false,graph,edges,ids,path;
let opened=new Set([start]),selected=start,undo=[],animate=false;
const profiles=networkProfiles(id=>{
  $('mode').value='both';browse(false);explore(id);
  $('grow').focus();
});
function browse(on){
  $('directory').hidden=!on;
  $('browse').setAttribute('aria-expanded',String(on));
  if(on){profiles.search();$('find').focus();}
}
$('browse').onclick=()=>browse($('directory').hidden);
function save(keepLayout=false){
  const q=new URLSearchParams();
  for(const k of filters)if($(k).selectedIndex>0)q.set(k,$(k).value);
  if(view==='route'){
    if(to)q.set('to',to);else q.set('path','1');
  }
  if(view==='whole')q.set('all','1');
  if(opened.size!==1||!opened.has(focus))q.set('open',[...opened].join(','));
  if(selected!==focus)q.set('pick',selected);
  const clean=location.pathname+(q.size?'?'+q:'')+'#'+focus;
  if(clean!==location.pathname+location.search+location.hash)history.pushState(null,'',clean);
  $('missing').hidden=true;
  if(keepLayout){
    // Inspecting a leaf or a whole-network node keeps the zoom and dragged positions.
    $('evidence').replaceChildren();
    $('message').textContent='';
    $('sheet').scrollTop=0;
    cards();
    return;
  }
  render();
}
function load(){
  const q=new URLSearchParams(location.search);
  for(const k of filters){
    $(k).value=q.get(k)||'';
    if($(k).selectedIndex<0)$(k).selectedIndex=0;
  }
  const id=location.hash.slice(1);
  $('missing').hidden=!id||names.has(id);
  focus=names.has(id)?id:start;
  selected=names.has(q.get('pick'))?q.get('pick'):focus;
  to=names.has(q.get('to'))?q.get('to'):'';
  view=to||q.has('path')?'route':q.get('all')==='1'?'whole':'grow';
  opened=new Set(q.has('open')?q.get('open').split(',').filter(k=>names.has(k)):[focus]);
  undo=[];
  if(isPerson(focus)||isPerson(to))$('mode').value='both';
  render();
  browse(q.has('browse'));
}
function explore(id){
  focus=selected=id;opened=new Set([id]);undo=[];
  if(view!=='route'){view='grow';to='';}
  save();
}
function toggle(id){
  if(view==='grow'){
    const neighbours=graph.adj.get(id);
    if(opened.has(id)||[...neighbours?.keys()||[]].some(k=>!ids.includes(k))){
      undo.push({opened:new Set(opened),selected,positions:copyPositions()});
      if(opened.has(id)){
        opened.delete(id);
        const keep=neighbourhood(graph,focus,opened).ids;
        opened=new Set([...opened].filter(k=>keep.includes(k)));
      }else opened.add(id);
      animate=true;
    }
  }
  selected=id;save(!animate);
}
$('undo').onclick=()=>{
  if(!undo.length)return;
  const last=undo.pop();
  if(last.arrangement){
    cancelAnimationFrame(frame);
    points=last.positions;
    ({x,y,scale}=last.camera);
    repaint();project();
    $('undo').disabled=!undo.length;
    $('message').textContent='Previous layout restored.';
    return;
  }
  ({opened,selected}=last);
  restorePositions=last.positions;
  animate=true;save();
};
for(const k of ['grow','route','whole'])$(k).onclick=()=>{
  if(view===k)return;
  undo=undo.filter(entry=>!entry.arrangement);
  view=k;to='';selected=focus;save();
  if(view==='route')$('to').focus();
};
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
  undo=[];
  if(k==='mode'){
    if(isPerson(focus))focus=credits.find(r=>r.person===focus).act;
    if(isPerson(to))to='';
    opened=new Set([focus]);undo=[];selected=focus;
  }
  save();
};
$('reset').onclick=()=>{
  for(const k of filters)$(k).selectedIndex=0;
  view='grow';explore(focus);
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
$('selected').onclick=event=>{
  event.preventDefault();
  const summary=$('cards').querySelector('summary');
  if(summary){summary.parentElement.open=true;summary.focus();summary.scrollIntoView({block:'start'});}
};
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
    panel.append(link(people[person],'network.html#'+person));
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
function action(id){
  if(view!=='grow')return 'Explore from here';
  if(opened.has(id))return 'Collapse';
  const count=[...graph.adj.get(id)?.keys()||[]].filter(k=>!ids.includes(k)).length;
  return count?'Expand +'+count:'';
}
function cards(){
  const list=$('cards');list.replaceChildren();
  $('selected').textContent=ids.includes(selected)?labels.get(selected):'';
  for(const dot of $('drawing').querySelectorAll('[data-id]'))dot.classList.toggle('picked',dot.dataset.id===selected);
  const order=[...ids].sort((a,b)=>labels.get(a).localeCompare(labels.get(b),'en'));
  if(order.includes(selected))order.unshift(...order.splice(order.indexOf(selected),1));
  for(const id of order){
    const card=tag('details'),summary=tag('summary',labels.get(id));
    card.dataset.id=id;
    summary.append(tag('small',isPerson(id)?' · Musician':' · Act'));
    card.append(summary);
    function show(){
      if(!card.open||card.childElementCount>1)return;
      const act=action(id);
      if(act)card.append(button(act,()=>{
        if(view==='grow')toggle(id);
        else{view='grow';explore(id);}
        $('cards').querySelector('summary')?.focus({preventScroll:true});
        if(!document.body.classList.contains('expanded'))$('canvas').scrollIntoView({block:'center'});
      }));
      if(view==='grow'&&id!==focus)card.append(button('Start here',()=>explore(id)));
      const content=tag('div');content.className='timeline';
      profiles.fill(content,id);card.append(content);
    }
    card.ontoggle=show;
    if(id===selected){card.open=true;show();}
    list.append(card);
  }
}
function render(){
  const shared=$('mode').value==='shared';
  whole=view==='whole';
  graph=networkGraph(credits.filter(matches),shared);
  path=to?graph.path(focus,to):[];
  if(whole){edges=graph.edges;ids=[...graph.adj.keys()];}
  else if(view==='route'){
    ids=path.length?path:[focus];
    edges=path.slice(1).map((id,i)=>graph.adj.get(path[i]).get(id));
  }else ({ids,edges}=neighbourhood(graph,focus,opened));
  if(!ids.includes(selected))selected=focus;
  for(const k of ['grow','route','whole'])$(k).setAttribute('aria-pressed',String(view===k));
  $('target').hidden=view!=='route';
  $('from').parentElement.hidden=whole;
  $('improve').hidden=view!=='grow';
  $('undo').hidden=view!=='grow';
  $('undo').disabled=!undo.length;
  $('hint').textContent=whole?'Tap a name for its profile. Pinch to zoom or drag to pan.':
    view==='route'?'Choose two names to trace the shortest documented connection.':
    'Tap + to grow a branch, tap an open ring to fold it. Drag names to move them.';
  $('names').replaceChildren();
  for(const [id,name] of labels){
    if(shared&&isPerson(id))continue;
    const opt=new Option(name,name);opt.dataset.id=id;$('names').append(opt);
  }
  $('from').value=labels.get(focus);$('to').value=labels.get(to)||'';
  $('sound').href=mapped.has(focus)?'./#'+focus:'./';
  $('geo').href=mapped.has(focus)?'map.html?acts='+focus+'&fit=1':'map.html';
  $('heading').textContent=whole?'Whole network':labels.get(focus)+(to?' → '+labels.get(to):'');
  cards();
  $('result').textContent=view==='route'&&!to?'Choose a destination above.':to&&!path.length?'No documented path with these filters.':
    !edges.length&&to?'Same starting point and destination.':
    !edges.length&&graph.adj.has(focus)&&!whole?'Tap the starting point to expand.':
    !edges.length?'No connections with these filters. Try widening them.':
    edges.length+(edges.length===1?' link':' links')+(to?' · '+path.map(k=>names.get(k)).join(' → '):'');
  $('message').textContent='';
  $('sheet').scrollTop=0;
  $('rows').replaceChildren();$('evidence').replaceChildren();
  for(const e of edges){
    const li=tag('li');
    const ends=[e.a,e.b];
    for(const id of ends)li.append(button(labels.get(id),()=>{
      toggle(id);
      $('heading').focus({preventScroll:true});
      if(!document.body.classList.contains('expanded'))$('explorer').scrollIntoView();
    }));
    const details=button(shared?e.people.size+' shared':'Evidence',()=>inspect(e));
    details.setAttribute('aria-label',details.textContent+' · '+names.get(e.a)+' and '+names.get(e.b));
    li.append(details);$('rows').append(li);
  }
  draw();
}
// Seed new neighbours around their parent. Relax spring lengths and repel
// close pairs, giving previously visible points more inertia.
function layout(previous){
  const result=new Map(),n=ids.length;
  ids.forEach((id,i)=>{
    const parent=[...graph.adj.get(id)?.keys()||[]].find(k=>result.has(k));
    const origin=result.get(parent)||{x:0,y:0};
    const a=2.4*i,r=85*Math.sqrt(i);
    let point=whole?{x:r*Math.cos(a),y:r*Math.sin(a)}:
      view==='route'?{x:140*(i%2),y:i*112}:
      previous.get(id)||{x:origin.x+(i?160*Math.cos(a):0),y:origin.y+(i?160*Math.sin(a):0)};
    result.set(id,{...point});
  });
  if(view==='route')return result;
  const ps=[...result.values()];
  function force(a,b,rest,power){
    const dx=a.x-b.x,dy=a.y-b.y,d=Math.hypot(dx,dy)||1;
    const k=power*(rest-d)/d;
    if(a!==ps[0]){a.x+=dx*k;a.y+=dy*k;}
    if(b!==ps[0]){b.x-=dx*k;b.y-=dy*k;}
  }
  for(let step=0;step<70;step++){
    for(const e of edges)force(result.get(e.a),result.get(e.b),155,.055);
    for(let i=0;i<n;i++)for(let j=0;j<i;j++){
      const a=ps[i],b=ps[j];
      if(Math.abs(a.x-b.x)<165&&Math.abs(a.y-b.y)<115)force(a,b,183,.18);
    }
    for(const [id,old] of previous){
      const p=result.get(id);
      if(p){p.x+=(old.x-p.x)*.055;p.y+=(old.y-p.y)*.055;}
    }
  }
  return result;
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
let frame,restorePositions;
function copyPositions(){
  return new Map([...points].map(([id,p])=>[id,{...p}]));
}
$('improve').onclick=()=>{
  const bounds=new Map([...$('drawing').querySelectorAll('[data-id]')].map(node=>[node.dataset.id,node.getBBox()]));
  const result=improveLayout(points,edges,focus,bounds);
  if(result.after===result.before){
    $('message').textContent=result.before?'No clearer arrangement found.':'No crossing lines in this view.';
    return;
  }
  cancelAnimationFrame(frame);
  undo.push({arrangement:true,positions:copyPositions(),camera:{x,y,scale}});
  $('undo').disabled=false;
  const previous=points;
  points=result.points;
  repaint();
  transition(previous);
  $('message').textContent='Line crossings reduced from '+result.before+' to '+result.after+'.';
};
function draw(){
  cancelAnimationFrame(frame);
  const previous=animate?points:new Map();
  animate=false;
  const root=$('drawing');root.replaceChildren();points=restorePositions||layout(previous);restorePositions=null;
  const nodes=new Map(),linesByEdge=new Map();
  for(const e of edges){
    const a=points.get(e.a),b=points.get(e.b),g=svg('g',root,{});
    linesByEdge.set(e,g);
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
    nodes.set(id,g);g.dataset.id=id;
    g.classList.toggle('picked',selected===id);
    const r=11+Math.min(16,Math.sqrt(graph.adj.get(id)?.size||0)*4);
    if(view==='grow'?opened.has(id):id===selected||id===to)svg('circle',g,{r:r+6,fill:'none',stroke:'var(--ink)','stroke-width':1.5});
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
    svg('circle',g,{class:'hit',r:Math.max(26,r+6),fill:'transparent'});
    const lines=[''];
    for(const word of names.get(id).split(' ')){
      if(lines.at(-1)&&lines.at(-1).length+word.length>16)lines.push('');
      lines[lines.length-1]+=(lines.at(-1)?' ':'')+word;
    }
    lines.forEach((line,i)=>svg('text',g,{y:r+23+i*16,'text-anchor':'middle'}).textContent=line);
    const label=action(id);
    if(label.startsWith('Expand')){
      const badge=svg('g',g,{transform:'translate('+(r+5)+' '+(-r)+')'});
      svg('rect',badge,{x:-15,y:-10,width:30,height:20,rx:10,fill:'var(--ink)'});
      svg('text',badge,{class:'badge',y:4,'text-anchor':'middle'}).textContent=label.slice(7);
    }
    g.onclick=()=>toggle(id);
  }
  $('families').replaceChildren();
  for(const [name,color] of families){
    if(!visible.has(name))continue;
    const item=tag('span',name);item.style.borderColor=color;$('families').append(item);
  }
  function paint(){
    nodes.forEach((g,id)=>{
      const p=points.get(id);g.setAttribute('transform','translate('+p.x+' '+p.y+')');
    });
    linesByEdge.forEach((g,e)=>{
      const a=points.get(e.a),b=points.get(e.b);
      for(const line of g.querySelectorAll('line')){
        line.setAttribute('x1',a.x);line.setAttribute('y1',a.y);
        line.setAttribute('x2',b.x);line.setAttribute('y2',b.y);
      }
    });
  }
  repaint=paint;
  transition(previous);
}
function transition(previous){
  const camera={x,y,scale};
  fit();
  if(!previous.size||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const goal={x,y,scale},end=points,begin=performance.now();
  const initial=new Map(ids.map(id=>[id,previous.get(id)||previous.get(selected)||end.get(id)]));
  function tick(time){
    const t=Math.min(1,Math.max(0,(time-begin)/420));
    const mix=(a,b)=>b+(a-b)*(1-t)**3;
    points=new Map(ids.map(id=>{
      const a=initial.get(id),b=end.get(id);
      return [id,{x:mix(a.x,b.x),y:mix(a.y,b.y)}];
    }));
    x=mix(camera.x,goal.x);y=mix(camera.y,goal.y);scale=mix(camera.scale,goal.scale);
    repaint();project();
    if(t<1)frame=requestAnimationFrame(tick);
  }
  tick(begin);
}
let repaint,drag;
function zoom(k,cx=$('plot').clientWidth/2,cy=$('plot').clientHeight/2){
  cancelAnimationFrame(frame);
  const next=Math.max(.025,Math.min(5,scale*k));
  x=cx+(x-cx)*next/scale;y=cy+(y-cy)*next/scale;scale=next;project();
}
$('plus').onclick=()=>zoom(1.4);$('minus').onclick=()=>zoom(1/1.4);$('fit').onclick=()=>{cancelAnimationFrame(frame);fit();};
const plot=$('plot'),touches=new Map();
let moved=false;
plot.addEventListener('wheel',e=>{
  e.preventDefault();const rect=plot.getBoundingClientRect();
  zoom(e.deltaY<0?1.16:1/1.16,e.clientX-rect.left,e.clientY-rect.top);
},{passive:false});
plot.onpointerdown=e=>{
  if(!touches.size){
    moved=false;drag=e.target.closest('[data-id]')?.dataset.id;
  }else drag=null;
  touches.set(e.pointerId,e);
};
plot.onpointermove=e=>{
  const prev=touches.get(e.pointerId);if(!prev)return;
  const dx=e.clientX-prev.clientX,dy=e.clientY-prev.clientY;
  if(!moved&&Math.hypot(dx,dy)<5)return;
  moved=true;cancelAnimationFrame(frame);plot.setPointerCapture(e.pointerId);
  if(touches.size===2){
    const other=[...touches.values()].find(t=>t.pointerId!==e.pointerId);
    const distance=t=>Math.hypot(t.clientX-other.clientX,t.clientY-other.clientY);
    const rect=plot.getBoundingClientRect();
    zoom(distance(e)/(distance(prev)||1),other.clientX-rect.left,other.clientY-rect.top);
  }else if(drag){
    const p=points.get(drag);p.x+=dx/scale;p.y+=dy/scale;repaint();
  }else{x+=dx;y+=dy;project();}
  touches.set(e.pointerId,e);
};
plot.onpointerup=plot.onpointercancel=e=>touches.delete(e.pointerId);
plot.addEventListener('click',e=>{if(moved)e.stopPropagation();},true);
new ResizeObserver(()=>{cancelAnimationFrame(frame);fit();}).observe(plot);
window.addEventListener('popstate',load);
load();
})();
