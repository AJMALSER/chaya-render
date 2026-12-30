// Render one frame per shot in a list, at a chosen point in the shot, into /downloads/set/NN.png
// usage: node batch_frames.js 2,3,4 [frac]
const http=require('http'),fs=require('fs'),path=require('path');const puppeteer=require('puppeteer-core');
const ROOT=__dirname;const MIME={'.html':'text/html','.js':'text/javascript','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png','.ttf':'font/ttf','.wav':'audio/wav'};
const srv=http.createServer((req,res)=>{const u=decodeURIComponent(req.url.split('?')[0]);const p=path.join(ROOT,u==='/'?'index.html':u);if(!p.startsWith(ROOT)||!fs.existsSync(p)||fs.statSync(p).isDirectory()){res.writeHead(404);res.end('no');return;}res.writeHead(200,{'Content-Type':MIME[path.extname(p)]||'application/octet-stream'});fs.createReadStream(p).pipe(res);});
const list=process.argv[2].split(',').map(Number), frac=parseFloat(process.argv[3]||'0.45');
const DUR=JSON.parse(fs.readFileSync(path.join(ROOT,'data','timeline40.json'),'utf8'));
const durOf=(n)=>{ try { const s=(DUR.shots||DUR).find?.(x=>x.n===n); if(s) return s.dur||s.duration||4; } catch(e){} return 8; };
fs.mkdirSync('/downloads/set',{recursive:true});
srv.listen(0,'127.0.0.1',async()=>{const port=srv.address().port;
const browser=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
for (const n of list) {
  const page=await browser.newPage();
  await page.setViewport({width:1080,height:1920,deviceScaleFactor:1});
  const t0=Date.now();
  try {
    await page.goto(`http://127.0.0.1:${port}/shot.html?n=${n}${process.env.QS||''}`,{waitUntil:'load'});
    await page.waitForFunction('window.__ready===true || (window.__errors&&window.__errors.length)',{timeout:200000});
    const errs=await page.evaluate(()=>window.__errors||[]);
    const dur=await page.evaluate(()=>window.__shot.S.dur||8);
    await page.evaluate((t)=>{window.__renderFrame(t);}, Math.max(0.5, dur*frac));
    await new Promise(r=>setTimeout(r,250));
    await page.screenshot({path:`/downloads/set/${String(n).padStart(2,'0')}.png`});
    console.log(`shot ${n} ok ${((Date.now()-t0)/1000).toFixed(1)}s${errs.length?' ERR '+errs.join('|').slice(0,200):''}`);
  } catch(e) { console.log(`shot ${n} FAIL ${e.message.slice(0,160)}`); }
  await page.close();
}
await browser.close();srv.close();});
