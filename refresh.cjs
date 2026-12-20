// Scheduled, non-commercial backup for browsers unable to reach MusicBrainz.
const {bands,inactiveActs}=require('./artists.js');
const {writeFileSync}=require('node:fs');
const {setTimeout:pause}=require('node:timers/promises');
async function refresh(){
  const date=new Date().toISOString().slice(0,10);
  const data={date,artists:{}};
  const active=bands.filter(b=>!inactiveActs.has(b.name));
  for(const b of active){
    const query='artist:"'+b.name+'" AND begin:['+date+' TO 2999-12-31]';
    const url='https://musicbrainz.org/ws/2/event/?'+new URLSearchParams({query,fmt:'json',limit:'100'});
    try{
      const response=await fetch(url,{
        headers:{'User-Agent':'TradAtlas/1.0 ( https://github.com/JamesOwers/trad-atlas )'},
        signal:AbortSignal.timeout(12000)
      });
      if(!response.ok)throw Error('HTTP '+response.status+' '+(await response.text()).slice(0,160));
      const {events}=await response.json();
      if(!Array.isArray(events))throw Error('Unexpected data');
      data.artists[b.id]=events.map(({id,name,type,time,cancelled,relations=[],...rest})=>({
        id,name,type,time,cancelled,'life-span':rest['life-span'],
        relations:relations.filter(r=>r.artist||r.area||r.place).map(({artist,area,place})=>({
          artist:artist&&{name:artist.name,disambiguation:artist.disambiguation},
          area:area&&{name:area.name},place:place&&{name:place.name,area:{name:place.area?.name}}
        }))
      }));
      console.log(b.name,events.length);
    }catch(e){console.error(b.name,e.message);}
    await pause(1200);
  }
  if(Object.keys(data.artists).length<active.length*.8)throw Error('Too few responses to replace the cache');
  writeFileSync(process.env.RUNNER_TEMP+'/events.json',JSON.stringify(data));
}
refresh();
