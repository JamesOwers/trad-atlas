// EDIT ARTISTS HERE. Each row contains:
// [name, electronics (x), vocal emphasis (y), followers, gig listings, stable ID, listening note]
// Use null for missing listings. The disbanded artists are listed separately below.
const artists = [
['Elephant Sessions',57,18,8837,18,'5502348-elephant-sessions','Fiddle and mandolin over funk bass, drums and samples'],
['Talisk',29,9,9111,14,'8564714-talisk','Concertina, fiddle and guitar building to huge peaks'],
['Niteworks',94,63,5028,0,'3489411-niteworks','Gaelic vocals, pipes and atmospheric electronica'],
['Valtos',90,43,6028,20,'10180239-valtos','Skye trad melodies, guest vocals and club beats'],
['Peatbog Faeries',74,27,6680,10,'42898-peatbog-faeries','Pipes and fiddle over layered dance grooves'],
['RURA',22,30,5502,1,'3921031-rura','Pipes, flute and fiddle with expansive builds'],
['Ímar',9,12,3658,8,'9115129-imar','Fast concertina, fiddle and pipes with a crisp rhythmic pulse'],
['Project Smok',39,26,4308,null,'10199692-project-smok','Whistle-led tunes with guitar, bodhrán and indie-pop phrasing'],
['Mànran',48,72,7585,7,'3705826-manran','Gaelic songs, two piping traditions and a rock rhythm section'],
['Shooglenifty',52,39,3676,15,'393213-shooglenifty','Fiddle, banjo and a loose, syncopated groove'],
['Breabach',9,60,5618,38,'583842-breabach','Twin pipes, fiddle and Gaelic song'],
['Skerryvore',58,88,8980,46,'2322092-skerryvore','Big rock choruses, pipes and accordion'],
['The East Pointers',42,54,11969,53,'8373383-east-pointers','Canadian fiddle and banjo with pop hooks'],
['the olllam',53,3,5860,34,'6919329-olllam','Uilleann pipes and whistles over intricate electric bass lines'],
['Dallahan',6,42,842,13,'8489988-dallahan','Acoustic strings and accordion with Irish and Balkan rhythms'],
['Trail West',31,79,3022,3,'8836504-trail-west','West coast ceilidh sets alongside singalong songs'],
['Tide Lines',72,97,9802,27,'9217859-tide-lines','Highland songs with big indie-rock arrangements'],
['Gnoss',23,51,9029,40,'8658699-gnoss','Orkney-rooted tunes and songs with interlocking acoustic parts'],
['Mec Lir',77,7,1006,4,'10174995-mec-lir','Manx fiddle tunes, synth hooks and driving drums'],
['Flook',5,26,6338,18,'39528-flook','Interwoven flutes and whistles over guitar and bodhrán'],
['An Dannsa Dub',88,81,955,47,'10207875-an-dannsa-dub','Gaelic song and traditional instruments over deep dub bass'],
['Kinnaris Q',15,3,964,10,'10377732-kinnaris-q','Three fiddles, mandolin and guitar in tightly woven arrangements'],
['MAL',97,14,null,null,'mal-harp','Harp and pipes meet techno, house and jungle'],
['Face the West',68,37,null,null,'face-the-west','Hebridean accordion and fiddle with guitar and synths'],
['KINTRA',99,31,null,null,'kintra','Scottish twin DJs threading electric violin through techno'],
['Fleuves',62,7,null,null,'fleuves','Breton dance tunes for clarinet, keys and bass with a jazz pulse'],
['Plantec',81,19,null,null,'4368-plantec','Breton fest-noz rhythms with acoustic attack and electronic layers'],
['Afro Celt Sound System',73,58,null,null,'521649-afro-celt-sound-system','Irish melodies and West African rhythms over dance grooves'],
['Baiuca',95,88,null,null,'baiuca','Galician voices and traditional percussion inside electronic arrangements'],
['Martyn Bennett',81,47,null,null,'martyn-bennett','Pipes, archive voices and breakbeats from a pioneer of Scottish fusion'], 
['Planxty',4,73,null,null,'planxty','Irish ballads and dance tunes with bouzouki and uilleann pipes'],
['Peat and Diesel',50,98,null,null,'9687144-peat-and-diesel','Stornoway stories shouted over accordion, guitar and drums'],
['Skipinnish',40,88,null,null,'skipinnish','West coast anthems with accordion, pipes and a rock backbeat'],
['North Sea Gas',7,94,null,null,'north-sea-gas','Scottish folk songs carried by three-part harmonies and acoustic strings'],
['Hò-rò',33,39,null,null,'ho-ro','Highland tunes and Gaelic song driven by fiddle, accordion and pipes'],
['Beinn Lee',47,62,null,null,'beinn-lee','Uist dance sets and Gaelic vocals with a contemporary rhythm section'],
['Blazin’ Fiddles',13,19,null,null,'blazin-fiddles','Regional Scottish fiddle styles in harmony over guitar and piano'],
['Dàimh',17,68,null,null,'daimh','West Highland piping, fiddle and Gaelic song']
];
const inactiveActs = new Map([['Planxty','Last reunion shows in 2005'],['Niteworks','Farewell in 2024'],['Martyn Bennett','Died in 2005']]);
// END ARTIST DATA
const bands = artists.map(([name,x,y,f,g,id,s])=>({name,x,y,f,g,id,s}));
if(typeof module!=='undefined')module.exports={bands,inactiveActs};
