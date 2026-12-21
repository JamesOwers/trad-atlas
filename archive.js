// A source group is one observation. Never infer that a stint is ongoing
// from an unknown end date, or turn recording credits into memberships.
const creditTypes = {
  member:'Published roster', solo:'Solo project', former:'Former member',
  historical:'Historical line-up', snapshot:'Line-up in source', touring:'Touring',
  live:'Live line-up', guest:'Guest', recording:'Recording credit'
};
const creditLabels={bodhran:'bodhrán',cajon:'cajón',dj:'DJ',keys:'keyboards',
  musicbrainz:'MusicBrainz',wikidata:'Wikidata',spotify:'Spotify',origin:'Home area',
  alias:'Also known as',birthplace:'Birthplace',education:'Education',tradition:'Tradition'};
const creditLabel=s=>creditLabels[s]||s.replaceAll('-',' ');
function buildArchive(data, roster){
  const {people,relatedActs,sources,credits,facts}=data;
  const acts=new Map([...roster.map(b=>[b.id,b.name]), ...Object.entries(relatedActs)]);
  const byAct=new Map([...acts.keys()].map(id=>[id,[]]));
  const byPerson=new Map(Object.keys(people).map(id=>[id,[]]));
  for(const group of credits){
    const {players,...shared}=group;
    for(const musician of players){
      const entry={...shared,...musician};
      byPerson.get(entry.person).push(entry);
      byAct.get(entry.act).push(entry);
    }
  }
  function coverage(id){
    const rows=byAct.get(id);
    if(!rows.length)return 'Awaiting research';
    if(rows.some(r=>r.type==='solo'))return 'Solo project · partial credits';
    if(rows.some(r=>r.type==='member'))return 'Published roster · partial history';
    return 'Partial evidence · current line-up unconfirmed';
  }
  return {people,acts,byAct,byPerson,coverage,sources,facts};
}
if(typeof module!=='undefined')module.exports={creditTypes,buildArchive};
