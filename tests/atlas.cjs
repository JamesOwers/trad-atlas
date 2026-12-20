const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const base='http://127.0.0.1:8080/';
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
  for(const width of [390,1280]){
   const p=await browser.newPage({viewport:{width,height:850}});
   p.setDefaultTimeout(7000);
   const errors=[];
   p.on('pageerror',err=>{console.log(err.message);errors.push(err.message)});
   p.on('console',msg=>{if(msg.type()==='error')console.log(msg.text().slice(0,200));});
   await p.clock.setFixedTime(new Date('2026-12-20T12:00:00Z'));
   await p.route('https://tile.openstreetmap.org/**',route=>route.fulfill({status:200,contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64')}));
   await p.route('https://raw.githubusercontent.com/**',route=>route.fulfill({json:{date:'2026-12-20',events:[],tours:{}}}));
   const fits=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Unexpected horizontal scroll at '+width+' on '+p.url());
   await p.goto(base);
   await fits();
   assert.equal(await p.locator('#artist option').count(),38);
   await p.getByRole('button',{name:'Only Scotland',exact:true}).click();
   assert(await p.locator('#field g[opacity="0.1"]').count()>0);
   await p.locator('#origins').getByText('All',{exact:true}).click();
   await p.locator('#artist').selectOption({label:'Talisk'});
   assert.match(await p.locator('#birth').innerText(),/Glasgow/);
   assert.match(await p.locator('.cal a').first().getAttribute('href'),/calendar.google.com/);
   await p.locator('#toMap').click();
   await p.waitForSelector('.pin');
   await fits();
   assert(await p.evaluate(()=>['Glasgow','Edinburgh'].every(t=>map.getBounds().contains(towns[t]))));
   assert(await p.evaluate(()=>!map.getBounds().contains(towns.Inverness)));
   await p.getByRole('button',{name:'Celtic Connections',exact:true}).click();
   assert.equal(await p.locator('.chosen .performance').count(),12);
   assert(await p.locator('#map .leaflet-overlay-pane path').count()>1);
   await p.locator('#lines').click();
   await p.reload();
   await p.waitForSelector('.chosen');
   await p.locator('#close').click();
   await p.locator('#town').fill('Edinburgh');
   await p.locator('#search button').click();
   assert.equal(await p.locator('#radius').inputValue(),'25');
   assert(await p.locator('#results').getByText('Usher Hall',{exact:false}).count());
   await p.locator('#world').click();
   await p.locator('#homes').check();
   await fits();
   await p.goto(base+'about.html');
   assert.equal(await p.locator('#rootSources li').count(),38);
   assert.equal(errors.length,0);
   console.log('Passed at width',width);
   await p.close();
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
