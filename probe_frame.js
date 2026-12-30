// Render one frame of a shot at an exact time, for visual checks.
// usage: node probe_frame.js <shot> <t> <outfile>
const http=require('http'),fs=require('fs'),path=require('path');const puppeteer=require('puppeteer-core');
const ROOT=__dirname;const MIME={'.html':'text/html','.js':'text/javascript','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png','.ttf':'font/ttf','.wav':'audio/wav'};
const srv=http.createServer((req,res)=>{const u=decodeURIComponent(req.url.split('?')[0]);const p=path.join(ROOT,u==='/'?'index.html':u);if(!p.startsWith(ROOT)||!fs.existsSync(p)||fs.statSync(p).isDirectory()){res.writeHead(404);res.end('no');return;}res.writeHead(200,{'Content-Type':MIME[path.extname(p)]||'application/octet-stream'});fs.createReadStream(p).pipe(res);});
const shot=process.argv[2], T=parseFloat(process.argv[3]), OUTP=process.argv[4];
srv.listen(0,'127.0.0.1',async()=>{const port=srv.address().port;
const browser=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
const page=await browser.newPage();
const VW=parseInt(process.env.VW||'1080',10), VH=parseInt(process.env.VH||'1920',10);
await page.setViewport({width:VW,height:VH,deviceScaleFactor:1});
await page.goto(`http://127.0.0.1:${port}/shot.html?n=${shot}${process.env.QS||''}`,{waitUntil:'load'});
await page.waitForFunction('window.__ready===true || (window.__errors&&window.__errors.length)',{timeout:240000});
const errs=await page.evaluate(()=>window.__errors||[]);
if(errs.length) console.log('BUILD ERRORS', errs.join(' | '));
await page.evaluate((t)=>{window.__renderFrame(t);}, T);
await new Promise(r=>setTimeout(r,300));
await page.screenshot({path:OUTP});
const info=await page.evaluate(()=>({feet:window.__feet,lip:window.__lip, font:window.__fontOK&&window.__fontOK.ok, staging:window.__staging, blocked:window.__blocked, culled:window.__culled, camMid:window.__camMid, film:window.__filmDbg, castDbg:window.__castDbg, armDbg:window.__armDbg, faceDotNow:window.__faceDotNow, lift:window.__liftDbg, lights:window.__lightDump}));
console.log(JSON.stringify(info));
await browser.close();srv.close();});
