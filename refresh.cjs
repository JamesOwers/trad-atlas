// Query all acts together to minimise requests on the community web service.
const {bands,inactiveActs}=require('./artists.js');
const {writeFileSync}=require('node:fs');
const {setTimeout:pause}=require('node:timers/promises');
async function refresh(){
  const date=new Date().toISOString().slice(0,10);
  const data={date,events:null,tours:{}};
  const terms=bands.filter(b=>!inactiveActs.has(b.name)).map(b=>'artist:"'+b.name+'"');
  const query='('+terms.join(' OR ')+') AND begin:['+date+' TO 2999-12-31]';
  const url='https://musicbrainz.org/ws/2/event/?'+new URLSearchParams({query,fmt:'json',limit:'100'});
  for(const delay of [0,6000,18000,35000]){
    await pause(delay);
    try{
      const response=await fetch(url,{
        headers:{'User-Agent':'TradAtlas/1.0 ( https://github.com/JamesOwers/trad-atlas )'},
        signal:AbortSignal.timeout(18000)
      });
      if(!response.ok)throw Error('HTTP '+response.status);
      const {events}=await response.json();
      if(!Array.isArray(events))throw Error('Unexpected data');
      data.events=events.map(({id,name,type,time,cancelled,relations=[],...rest})=>({
        id,name,type,time,cancelled,'life-span':rest['life-span'],
        relations:relations.filter(r=>r.artist||r.area||r.place).map(({artist,area,place})=>({
          artist:artist&&{name:artist.name,disambiguation:artist.disambiguation},
          area:area&&{name:area.name},place:place&&{name:place.name,area:{name:place.area?.name}}
        }))
      }));
      console.log('MusicBrainz',events.length);
      break;
    }catch(e){console.warn(e.message);}
  }
  writeFileSync(process.env.RUNNER_TEMP+'/events.json',JSON.stringify(data));
}
refresh();
