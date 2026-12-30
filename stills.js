// Render one still per shot so framing can be checked before any shot is rendered for real.
// usage: node stills.js 1,2,3 [--t 0.6]
const http=require('http'),fs=require('fs'),path=require('path');
const puppeteer=require('puppeteer-core');
const ROOT=__dirname, args=process.argv.slice(2);
const list=(args[0]||'1').split(',').map(Number);
const T=+(args[args.indexOf('--t')+1]||0.6);
const QUAL=args.includes('--q')?args[args.indexOf('--q')+1]:'msaa=0&shadow=768&shrad=2&shblur=4&mist=8&rain=0.4&grassn=1000&bloomres=0.25';
const MIME={'.html':'text/html','.js':'text/javascript','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png','.svg':'image/svg+xml','.jpg':'image/jpeg'};
const TL=JSON.parse(fs.readFileSync(path.join(ROOT,'out','timeline40.json'),'utf8'));
const srv=http.createServer((req,res)=>{const u=decodeURIComponent(req.url.split('?')[0]);const p=path.join(ROOT,u==='/'?'index.html':u);
 if(!p.startsWith(ROOT)||!fs.existsSync(p)||fs.statSync(p).isDirectory()){res.writeHead(404);res.end('no');return;}
 res.writeHead(200,{'Content-Type':MIME[path.extname(p)]||'application/octet-stream'});fs.createReadStream(p).pipe(res);});
srv.listen(0,'127.0.0.1',async()=>{
 const port=srv.address().port;
 const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--hide-scrollbars','--force-device-scale-factor=1']});
 fs.mkdirSync(path.join(ROOT,'out','chk'),{recursive:true});
 for(const n of list){
  const page=await b.newPage();
  await page.setViewport({width:1080,height:1920,deviceScaleFactor:1});
  await page.setCacheEnabled(false);
  await page.bringToFront();
  const errs=[];
  page.on('pageerror',e=>errs.push(e.message.slice(0,160)));
  const t0=Date.now();
  await page.goto(`http://127.0.0.1:${port}/shot.html?n=${n}&${QUAL}`,{waitUntil:'load'});
  await page.waitForFunction('window.__ready === true',{timeout:120000});
  const be=await page.evaluate(()=>window.__errors||[]);
  const shot=TL.shots.find(s=>s.n===n);
  await page.evaluate(t=>window.__renderFrame(t),shot.dur*T);
  await new Promise(r=>setTimeout(r,250));
  await page.evaluate(t=>window.__renderFrame(t),shot.dur*T);
  const el=await page.$('#c');
  await el.screenshot({path:path.join(ROOT,'out','chk','s'+n+'.jpg'),type:'jpeg',quality:92});
  console.log(`still ${n} ${((Date.now()-t0)/1000).toFixed(0)}s ${be.length?'ERR '+be.join('|').slice(0,200):''}${errs.length?' JS '+errs.join('|'):''}`);
  await page.close();
 }
 await b.close();srv.close();
});
