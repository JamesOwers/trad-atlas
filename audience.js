// Additional profile snapshots collected 20 December 2026.
// Keep atlas permalinks independent of provider IDs.
const songkickProfiles={
  "Treacherous Orchestra": ["2357832-treacherous-orchestra", 1447],
  "The Poozies": ["356113-poozies", 951],
  "Session A9": ["331796-session-a9", 689],
  "FARA": ["8532769-fara", 1193],
  "Siobhan Miller": ["8252123-siobhan-miller", 9155],
  "Claire Hastings": ["8364218-claire-hastings", 602],
  "DLÙ": ["9861014-dlu", 540],
  "Ros T": ["8701508-ros-t", 273],
  "Fleuves": ["10243197-fleuves",2054],
  "Plantec": ["4368-plantec",1908],
  "Afro Celt Sound System": ["521649-afro-celt-sound-system",21787],
  "Baiuca": ["9375069-baiuca",19159],
  "Planxty": ["334875-planxty",13899],
  "Peat and Diesel": ["9687144-peat-and-diesel",7921],
  "Skipinnish": ["51402-skipinnish",9218],
  "North Sea Gas": ["341392-north-sea-gas",1246],
  "Blazin’ Fiddles": ["143606-blazin-fiddles",3267],
  "Dàimh": ["192917-daimh",1524]
};
const bandsintownProfiles={
  // Additional public profile snapshots checked 21 December 2026.
  "Lau": ["176585-lau","34.7K"],
  "Admiral Fallow": ["954174-admiral-fallow","25.9K"],
  "Vulfpeck": ["2957241-vulfpeck","432K"],
  "The Fearless Flyers": ["15353060-the-fearless-flyers","47.3K"],
  "Sian": ["15500126-sian-gaelic","813"],
  "Treacherous Orchestra": ["745744-treacherous-orchestra","3.84K"],
  "The Poozies": ["112552","1.52K"],
  "RANT": ["15600891-rant","241"],
  "Session A9": ["49693-session-a9", "2.53K"],
  "FARA": ["502436-fara", "3.75K"],
  "Siobhan Miller": ["177467-siobhan-miller", "9.71K"],
  "Claire Hastings": ["10370855-claire-hastings", "1.38K"],
  "DLÙ": ["15537989-dlu", "558"],
  "Beth Malcolm": ["5666697-beth-malcolm", "535"],
  "LUSA": ["15596880-lusa", "150"],
  "Shunya": ["15490000-shunyamusic", "123"],
  "Elephant Sessions": ["2698023-elephant-sessions","27.7K"],
  "Talisk": ["11779222-talisk","35.3K"],
  "Niteworks": ["711492-niteworks","18K"],
  "Valtos": ["15513569-valtos","8.38K"],
  "Peatbog Faeries": ["13257-peatbog-faeries","32.9K"],
  "RURA": ["690713-rura","34.6K"],
  "Ímar": ["13045897-imar","25.3K"],
  "Project Smok": ["15188410-project-smok","4.46K"],
  "Mànran": ["1065445-m-nran","37.9K"],
  "Shooglenifty": ["10448386-shooglenifty","10.6K"],
  "Breabach": ["49679-breabach","33.4K"],
  "Skerryvore": ["191670-skerryvore","54K"],
  "The East Pointers": ["10809844-the-east-pointers","24.3K"],
  "the olllam": ["3663475-the-olllam","9.58K"],
  "Dallahan": ["8681461-dallahan","2.9K"],
  "Trail West": ["1408238-trail-west","23.5K"],
  "Tide Lines": ["13645430-tide-lines","38.8K"],
  "Gnoss": ["10927598-gnoss","7.14K"],
  "Mec Lir": ["10548315-mec-lir","3.87K"],
  "Flook": ["21491-flook","23.4K"],
  "An Dannsa Dub": ["15497339-an-dannsa-dub","888"],
  "Kinnaris Q": ["15495117-kinnaris-q","1,249"],
  "MAL": ["15679135-mal","12"],
  "Face the West": ["295834-face-the-west","10K"],
  "Fleuves": ["6842949-fleuves","2.04K"],
  "Plantec": ["653689-plantec","2.19K"],
  "Afro Celt Sound System": ["13226","29.6K"],
  "Baiuca": ["15318101-baiuca","12.8K"],
  "Planxty": ["92978-planxty","12.4K"],
  "Peat and Diesel": ["15523444-peat-and-diesel","8.87K"],
  "Skipinnish": ["2082350-skipinnish","37.7K"],
  "North Sea Gas": ["98037-north-sea-gas","1.4K"],
  "Hò-rò": ["6838197-h-r","11.4K"],
  "Beinn Lee": ["14767007-beinn-lee","3K"],
  "Blazin’ Fiddles": ["49769-blazin%27-fiddles","14.9K"],
  "Dàimh": ["166159-daimh","3.95K"]
};
for(const b of bands){
  const profile=songkickProfiles[b.name];
  b.sk=profile?.[0]??(b.f!==null?b.id:null);
  if(profile)b.f=profile[1];
  const bit=bandsintownProfiles[b.name];
  b.bit=bit?'https://www.bandsintown.com/a/'+bit[0]:null;
  b.bitLabel=bit?.[1]??null;
  b.bitCount=bit?parseFloat(b.bitLabel.replaceAll(',',''))*(b.bitLabel.endsWith('K')?1000:1):null;
}
