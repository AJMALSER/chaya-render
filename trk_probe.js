const http=require('http'),fs=require('fs'),path=require('path');const puppeteer=require('puppeteer-core');
const ROOT='/workspace/chaya';const MIME={'.html':'text/html','.js':'text/javascript','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png','.ttf':'font/ttf','.wav':'audio/wav'};
const srv=http.createServer((req,res)=>{const u=decodeURIComponent(req.url.split('?')[0]);const p=path.join(ROOT,u==='/'?'index.html':u);if(!p.startsWith(ROOT)||!fs.existsSync(p)||fs.statSync(p).isDirectory()){res.writeHead(404);res.end('no');return;}res.writeHead(200,{'Content-Type':MIME[path.extname(p)]||'application/octet-stream'});fs.createReadStream(p).pipe(res);});
srv.listen(0,'127.0.0.1',async()=>{const port=srv.address().port;
const browser=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
const page=await browser.newPage();await page.goto(`http://127.0.0.1:${port}/shot.html?n=21`,{waitUntil:'load'});
await page.waitForFunction('window.__ready===true',{timeout:240000});
const o=await page.evaluate(()=>{const ch=window.__shot.cast[0];const c=ch.__action?ch.__action.getClip():null;return {dur:c&&c.duration,names:c?c.tracks.map(t=>t.name).slice(0,30):null,count:c?c.tracks.length:0,mixer:!!ch.__mixer,at:ch.__action?ch.__action.time:null};});
console.log(JSON.stringify(o,null,1));await browser.close();srv.close();});
