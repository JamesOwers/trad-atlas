// About page only. All links come from the reviewed catalogue.
(()=>{
  const {people,acts,coverage,sources,facts}=buildArchive(musicianArchive,bands);
  const picker=document.getElementById('credit-picker');
  const output=document.getElementById('credit-evidence');
  const note=document.getElementById('credit-coverage');
  const labels={bodhran:'bodhrán',cajon:'cajón',dj:'DJ',keys:'keyboards',
    musicbrainz:'MusicBrainz',wikidata:'Wikidata',origin:'home area'};
  const display=s=>labels[s]||s.replaceAll('-',' ');
  function element(tag,text){
    const e=document.createElement(tag);e.textContent=text;return e;
  }
  function cite(parent,ids){
    const refs=element('div','');
    refs.className='credit-refs';
    for(const key of ids){
      const {url,checked,indexed}=sources[key];
      const a=element('a',new URL(url).hostname.replace(/^www\./,'')+' ↗');
      a.href=url;
      refs.append(a,element('small',(indexed?'Indexed text · ':'Reviewed · ')+checked));
    }
    parent.append(refs);
  }
  const groups=[['On the maps',bands.map(b=>b.id)],['Related acts',Object.keys(musicianArchive.relatedActs)]];
  for(const [label,ids] of groups){
    const group=document.createElement('optgroup');group.label=label;
    for(const id of ids.sort((a,b)=>acts.get(a).localeCompare(acts.get(b),'en'))){
      group.append(new Option(acts.get(id),id));
    }
    picker.append(group);
  }
  function show(){
    const id=picker.value,seen=new Set();
    output.replaceChildren();
    note.textContent=coverage(id);
    for(const group of musicianArchive.credits.filter(g=>g.act===id)){
      const block=element('section','');
      const heading=creditTypes[group.type]+(group.at?' · '+group.at:'');
      block.append(element('h4',heading),element('p',group.scope));
      if(group.start||group.end)block.append(element('small',
        'Joined '+(group.start||'date unknown')+' · End '+(group.end||'unknown')));
      const list=element('ul','');
      for(const p of group.players){
        seen.add(p.person);
        const row=element('li','');
        row.append(element('strong',people[p.person]));
        const parts=[...p.instruments,...p.roles].map(display);
        if(parts.length)row.append(' · '+parts.join(', '));
        list.append(row);
      }
      block.append(list);cite(block,group.sources);output.append(block);
    }
    const bio=facts.filter(f=>seen.has(f.person));
    if(bio.length){
      const details=element('details','');
      details.append(element('summary','Biographical sources and other names'));
      for(const fact of bio){
        const item=element('p',people[fact.person]+' · '+display(fact.field)+' · '+fact.value);
        details.append(item);cite(details,fact.sources);
      }
      output.append(details);
    }
  }
  document.getElementById('credit-summary').textContent=
    Object.keys(people).length+' musicians · '+Object.keys(sources).length+' sources';
  const requested=new URLSearchParams(location.search).get('act');
  picker.value=acts.has(requested)?requested:bands[0].id;
  if(acts.has(requested))document.getElementById('credit-index').open=true;
  picker.onchange=show;show();
})();
