'use strict';
(()=>{
  const {people,acts,byPerson,sources,facts}=buildArchive(musicianArchive,bands);
  const mapped=new Set(bands.map(b=>b.id));
  const get=id=>document.getElementById(id);
  const find=get('find'),list=get('people'),directory=get('directory'),profile=get('profile');
  const node=(tag,text)=>{const e=document.createElement(tag);e.textContent=text;return e;};
  const link=(text,url)=>{const a=node('a',text);a.href=url;return a;};
  const fold=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[’']/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  const unique=values=>[...new Set(values)];
  const instruments=rows=>unique(rows.flatMap(r=>r.instruments).map(creditLabel));
  const date=r=>r.at||r.start||r.end;
  const index=Object.entries(people).map(([id,name])=>{
    const rows=byPerson.get(id);
    const aliases=facts.filter(f=>f.person===id&&f.field==='alias').map(f=>f.value);
    const groups=unique(rows.map(r=>acts.get(r.act)));
    const skills=instruments(rows);
    const roles=unique(rows.flatMap(r=>r.roles).map(creditLabel));
    const words=fold([name,...aliases,...groups,...skills,...roles,...rows.map(r=>creditTypes[r.type])].join(' '));
    return {id,name,aliases,groups,skills,roles,words};
  }).sort((a,b)=>a.name.localeCompare(b.name,'en'));
  function search(){
    const words=fold(find.value).split(' ');
    const matches=index.filter(item=>words.every(w=>item.words.includes(w)));
    get('total').textContent=matches.length?matches.length+' of '+index.length+' musicians':'No matches. Try a shorter name or clear the search.';
    list.replaceChildren();
    for(const {id,name,aliases,groups,skills,roles} of matches){
      const li=document.createElement('li'),a=link('','#'+id);
      a.append(node('strong',name));
      if(aliases.length)a.append(' · '+aliases.join(', '));
      if(skills.length||roles.length)a.append(node('small',[...skills,...roles].join(', ')));
      a.append(node('small',groups.join(' · ')));
      li.append(a);list.append(li);
    }
  }
  function cite(parent,keys){
    const refs=node('div','');refs.className='refs';
    for(const key of keys){
      const {url,indexed,checked}=sources[key];
      const a=link(new URL(url).hostname.replace(/^www\./,'')+' ↗',url);
      a.target='_blank';a.rel='noopener noreferrer';
      const line=node('div','');
      line.append(a,' · '+(indexed?'Indexed text':'Checked')+' '+checked);
      refs.append(line);
    }
    parent.append(refs);
  }
  function group(title){
    const section=document.createElement('section');
    section.append(node('h2',title));get('history').append(section);return section;
  }
  function timeline(title,rows){
    if(!rows.length)return;
    const ol=document.createElement('ol');group(title).append(ol);
    for(const r of rows){
      const li=document.createElement('li');
      const when=node('div',[r.at,r.start&&'Joined '+r.start,r.end&&'Left '+r.end].filter(Boolean).join(' · '));
      when.className='when';
      if(date(r))li.append(when);
      const h=node('h3',''),onMap=mapped.has(r.act);
      h.append(link(acts.get(r.act),onMap?'./#'+r.act:'about.html?act='+r.act+'#musicians'));
      if(!onMap)h.append(node('small',' · Archive only'));
      const parts=[...r.instruments,...r.roles].map(creditLabel);
      li.append(h,node('p',creditTypes[r.type]+' · '+(parts.join(', ')||'Role not specified')),node('small',r.scope));
      cite(li,r.sources);ol.append(li);
    }
  }
  function show(id){
    get('networkPerson').href='network.html#'+id;
    get('name').textContent=people[id];
    const rows=byPerson.get(id);
    const groups=unique(rows.map(r=>r.act)).length;
    get('summary-line').textContent=[groups+(groups===1?' act':' acts'),...instruments(rows)].join(' · ');
    get('message').replaceChildren();get('history').replaceChildren();
    const dated=rows.filter(date).sort((a,b)=>date(a).localeCompare(date(b)));
    timeline('Dated credits',dated);
    timeline('Undated credits',rows.filter(r=>!date(r)));
    const bio=facts.filter(f=>f.person===id);
    if(bio.length){
      const section=group('Background & other names');
      for(const f of bio){
        const div=node('div','');div.className='fact';
        div.append(node('strong',creditLabel(f.field)),' · '+f.value);
        cite(div,f.sources);section.append(div);
      }
    }
  }
  function route(initial=false){
    const id=location.hash.slice(1),valid=byPerson.has(id);
    directory.hidden=valid;profile.hidden=!valid;
    document.title=(valid?people[id]:'Musicians')+' · Trad Atlas';
    if(valid){
      show(id);
      if(!initial)get('name').focus({preventScroll:true});
      window.scrollTo(0,0);
    }else{
      get('missing').hidden=!id;
      search();
      if(!initial){
        const previous=list.querySelector('a[href="#'+last+'"]')||find;
        previous.focus();previous.scrollIntoView({block:'center'});
      }
    }
    last=valid?id:'';
  }
  let last='';
  find.oninput=search;
  get('reset').onclick=()=>{find.value='';search();find.focus();};
  get('return').onclick=e=>{
    if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
    e.preventDefault();history.pushState(null,'',location.pathname);route();
  };
  get('copy').onclick=async()=>{
    const url=new URL('musicians.html',location.href);url.hash=location.hash;
    const message=get('message');
    try{await navigator.clipboard.writeText(url.href);message.textContent='Profile link copied.';}
    catch{
      const field=document.createElement('input');
      field.readOnly=true;field.value=url.href;field.setAttribute('aria-label','Profile link');
      message.replaceChildren('Copy this link',field);field.select();
    }
  };
  window.addEventListener('hashchange',()=>route());
  route(true);
})();
