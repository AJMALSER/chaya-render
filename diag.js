const http=require('http'),fs=require('fs'),path=require('path');const puppeteer=require('puppeteer-core');
const ROOT=__dirname;const MIME={'.html':'text/html','.js':'text/javascript','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png','.ttf':'font/ttf','.wav':'audio/wav'};
const srv=http.createServer((req,res)=>{const u=decodeURIComponent(req.url.split('?')[0]);const p=path.join(ROOT,u==='/'?'index.html':u);if(!p.startsWith(ROOT)||!fs.existsSync(p)||fs.statSync(p).isDirectory()){res.writeHead(404);res.end('no');return;}res.writeHead(200,{'Content-Type':MIME[path.extname(p)]||'application/octet-stream'});fs.createReadStream(p).pipe(res);});
srv.listen(0,'127.0.0.1',async()=>{const port=srv.address().port;
const browser=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
const page=await browser.newPage();
page.on('console',m=>console.log('[console]',m.type(),m.text().slice(0,300)));
page.on('pageerror',e=>console.log('[pageerror]',String(e).slice(0,300)));
page.on('error',e=>console.log('[crash]',String(e).slice(0,200)));
await page.goto(`http://127.0.0.1:${port}/shot.html?n=4`,{waitUntil:'load'});
for(let i=0;i<12;i++){await new Promise(r=>setTimeout(r,3000));
  try{const st=await page.evaluate(()=>({ready:window.__ready,errs:(window.__errors||[]).slice(0,2)}));console.log('poll',i,JSON.stringify(st));if(st.ready)break;}catch(e){console.log('eval fail',e.message.slice(0,120));break;}}
await browser.close().catch(()=>{});srv.close();});
