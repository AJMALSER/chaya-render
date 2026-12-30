const http=require('http'),fs=require('fs'),path=require('path');
let puppeteer,EXEC={};try{puppeteer=require('puppeteer');}catch(e){puppeteer=require('puppeteer-core');EXEC={executablePath:'/usr/bin/google-chrome'};}
const ROOT=__dirname;const MIME={'.html':'text/html','.js':'text/javascript','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png','.ttf':'font/ttf','.jpg':'image/jpeg'};
const srv=http.createServer((req,res)=>{const u=decodeURIComponent(req.url.split('?')[0]);const p=path.join(ROOT,u==='/'?'index.html':u);if(!p.startsWith(ROOT)||!fs.existsSync(p)||fs.statSync(p).isDirectory()){res.writeHead(404);res.end('no');return;}res.writeHead(200,{'Content-Type':MIME[path.extname(p)]||'application/octet-stream'});fs.createReadStream(p).pipe(res);});
srv.listen(0,'127.0.0.1',async()=>{const port=srv.address().port;
const browser=await puppeteer.launch({...EXEC,headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
const page=await browser.newPage();await page.setViewport({width:1080,height:1920,deviceScaleFactor:1});
for(const q of ['raw=1','raw=0']){
 await page.goto(`http://127.0.0.1:${port}/rpm_babu.html?view=front&${q}`,{waitUntil:'load'});
 await page.waitForFunction('window.__ready===true',{timeout:120000});
 const info=await page.evaluate(()=>({errs:window.__errors,dbg:window.__dbg,hat:window.__hatTris,sleeve:window.__sleeveTris}));
 console.log(q, JSON.stringify(info));
 await page.evaluate(()=>window.__renderFrame());
 await new Promise(r=>setTimeout(r,200));
 await page.screenshot({path:`/downloads/char/raw_${q.replace('=','')}.png`});
}
await browser.close();srv.close();});
