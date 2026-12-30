// Screenshot any page in the project. usage: node page_shot.js <path?query> <out.png>
const http=require('http'),fs=require('fs'),path=require('path');const puppeteer=require('puppeteer-core');
const ROOT=__dirname;const MIME={'.html':'text/html','.js':'text/javascript','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png','.ttf':'font/ttf','.wav':'audio/wav'};
const srv=http.createServer((req,res)=>{const u=decodeURIComponent(req.url.split('?')[0]);const p=path.join(ROOT,u==='/'?'index.html':u);if(!p.startsWith(ROOT)||!fs.existsSync(p)||fs.statSync(p).isDirectory()){res.writeHead(404);res.end('no');return;}res.writeHead(200,{'Content-Type':MIME[path.extname(p)]||'application/octet-stream'});fs.createReadStream(p).pipe(res);});
const PAGE=process.argv[2],OUTP=process.argv[3];
srv.listen(0,'127.0.0.1',async()=>{const port=srv.address().port;
const browser=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
const page=await browser.newPage();await page.setViewport({width:1080,height:1920,deviceScaleFactor:1});
page.on('console',m=>{if(m.type()==='error')console.log('[page]',m.text().slice(0,200));});
page.on('pageerror',e=>console.log('[err]',e.message.slice(0,200)));
await page.goto(`http://127.0.0.1:${port}/${PAGE}`,{waitUntil:'load'});
await page.waitForFunction('window.__ready===true',{timeout:120000}).catch(()=>console.log('not ready'));
await new Promise(r=>setTimeout(r,500));
await page.screenshot({path:OUTP});
await browser.close();srv.close();});
