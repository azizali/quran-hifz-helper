// usage: node capture.cjs <outdir> <width> <height> <dpr> [only]
const {chromium}=require('playwright');
const [,,outdir,W,H,DPR,only]=process.argv;
const today=new Date().getDay();
// STUB_AUDIO=1 answers every recitation with a silent 6 s file, for a machine that can't reach
// everyayah.com. The screens are the same; only the times on the player differ.
const silence=()=>{const rate=44100,data=rate*6*2,b=Buffer.alloc(44+data);b.write('RIFF',0);b.writeUInt32LE(36+data,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(data,40);return b;};
const mkbase=(DAYS)=>({tour:'done',rangeTipSeen:true,surahNumber:67,ayatRange:[1,5],repeatEach:3,repeatWhole:2,
 playlists:[{id:'u1',name:'My daily hifz',description:'',items:[{surahNumber:67,ayatRange:[1,10]},{surahNumber:78,ayatRange:[1,16]}],days:DAYS,createdAt:Date.now()},
            {id:'u2',name:'Weekend revision',items:[{surahNumber:36,ayatRange:[1,30]}],days:[5,6],createdAt:Date.now()}]});
const memo={67:{1:'memorized',2:'memorized',3:'memorized',4:'memorized',5:'revise',6:'revise',7:'memorized',8:'memorized'}};
const scenes={
 listen:{st:{surahNumber:36,ayatRange:[1,7],quranScript:'uthmani'},play:true},
 memorize:{st:{playerMode:'memorize',memorization:memo,ayatRange:[1,8]},act:async p=>{const s=p.getByRole('button',{name:/^Show$/}).nth(1);await s.click();await p.waitForTimeout(500);}},
 mushaf:{st:{pageLayout:'madani15',surahNumber:67,ayatRange:[1,5]},play:true},
 focus:{st:{controlsHidden:true,tajweedColours:true,quranScript:'uthmani',surahNumber:55,ayatRange:[1,13],repeatEach:5,repeatWhole:3}},
 playlists:{today:true,act:async p=>{await p.getByRole('tab',{name:/Playlist/}).click();await p.waitForTimeout(1200);}},
 reciter:{act:async p=>{await p.getByText('Mishary Alafasy').first().click();await p.waitForTimeout(1200);}},
 text:{st:{quranScript:'uthmani',tajweedColours:true},act:async p=>{await p.getByRole('button',{name:/Text/}).first().click();await p.waitForTimeout(1200);}},
 repeat:{st:{surahNumber:36,ayatRange:[1,7],repeatEach:5,repeatWhole:3},act:async p=>{await p.getByRole('button',{name:/^Repeat settings/}).click();await p.waitForTimeout(1200);}},
 words:{st:{ayatRange:[1,30],repeatEach:1,repeatWhole:1},act:async p=>{await p.locator('[data-ayat="2"] .ayah-mark').click();await p.getByRole('button',{name:'Choose words of this ayah to repeat'}).click();for(const w of [3,6])await p.locator(`[data-ayat="2"] [data-word="${w}"]`).click();await p.waitForTimeout(500);}},
 offline:{act:async p=>{await p.getByRole('button',{name:/^Offline:/}).click();await p.waitForTimeout(1500);}},
 focusplay:{st:{controlsHidden:true,tajweedColours:true,quranScript:'uthmani',surahNumber:55,ayatRange:[1,13],repeatEach:5,repeatWhole:3},play:true},
 indopak:{st:{pageLayout:'indopak15',surahNumber:112,ayatRange:[1,4]}},
};
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--autoplay-policy=no-user-gesture-required']});
 for(const [name,sc] of Object.entries(scenes)){
  if(only&&!only.split(',').includes(name))continue;
  const c=await b.newContext({viewport:{width:+W,height:+H},deviceScaleFactor:+DPR,serviceWorkers:'block',isMobile:+W<700,hasTouch:true});
  await c.addInitScript(s=>{if(!sessionStorage.seeded){localStorage.clear();for(const[k,v]of Object.entries(s))localStorage.setItem(k,JSON.stringify(v));sessionStorage.seeded=1}},{...mkbase(sc.today?[0,1,2,3,4,5,6]:[0,1,2,3,4,5,6].filter(d=>d!==today)),...(sc.st||{})});
  if(process.env.STUB_AUDIO){const body=silence();await c.route('https://everyayah.com/**',r=>r.fulfill({body,contentType:'audio/wav',headers:{'access-control-allow-origin':'*'}}));}
  const p=await c.newPage();
  await p.goto(process.env.APP_URL||'http://localhost:5173/');await p.waitForTimeout(3500);
  await p.evaluate(()=>document.fonts.ready);
  try{
   if(sc.act)await sc.act(p);
   if(sc.play){await p.getByRole('button',{name:/^Play\b/}).click();await p.waitForTimeout(sc.wait||5000);}
  }catch(e){console.log(name,e.message.split('\n')[0])}
  await p.waitForTimeout(300);
  await p.screenshot({path:`${outdir}/${name}.png`});
  await c.close();
 }
 await b.close();
})();
