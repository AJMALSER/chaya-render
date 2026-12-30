// List every mesh within a metre and a half of a cast member's feet, to identify an unknown blob.
// usage: node dbg_feet.js <shot> <t> <who> [radius]
const http=require('http'),fs=require('fs'),path=require('path');const puppeteer=require('puppeteer-core');
const ROOT='/workspace/chaya';const MIME={'.html':'text/html','.js':'text/javascript','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png','.ttf':'font/ttf','.wav':'audio/wav'};
const srv=http.createServer((req,res)=>{const u=decodeURIComponent(req.url.split('?')[0]);const p=path.join(ROOT,u==='/'?'index.html':u);if(!fs.existsSync(p)||fs.statSync(p).isDirectory()){res.writeHead(404);res.end('no');return;}res.writeHead(200,{'Content-Type':MIME[path.extname(p)]||'application/octet-stream'});fs.createReadStream(p).pipe(res);});
const shot=process.argv[2]||'19', T=parseFloat(process.argv[3]||'6'), WHO=process.argv[4]||'mani', RAD=parseFloat(process.argv[5]||'1.5');
srv.listen(0,'127.0.0.1',async()=>{const port=srv.address().port;
const browser=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
const page=await browser.newPage();
await page.setViewport({width:1080,height:1920,deviceScaleFactor:1});
await page.goto(`http://127.0.0.1:${port}/shot.html?n=${shot}${process.env.QS||''}`,{waitUntil:'load'});
await page.waitForFunction('typeof window.__renderFrame==="function" || (window.__errors&&window.__errors.length)',{timeout:240000});
const _e=await page.evaluate(()=>window.__errors||[]); if(_e.length) console.log('BUILD ERRORS',_e.join(' | '));
await page.evaluate((t)=>{window.__renderFrame(t);},T);
await new Promise(r=>setTimeout(r,200));
const out=await page.evaluate((who,rad)=>{
  const a=(window.__castDbg||[]).find(c=>c.who===who);
  if(!a) return {err:'no anchor',who};
  const all=window.__feetNear(a.head[0], a.head[2], rad);
  const keep=all.filter(h=>!/filmChar|Armature|EyeLeft|EyeRight|Wolf3D/.test(h.chain+h.name));
  return {who, anchor:[a.head[0],a.head[2]], total:all.length, hits: keep};
},WHO,RAD);
console.log(JSON.stringify(out,null,1));
await browser.close();srv.close();});
