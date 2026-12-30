const http=require('http'),fs=require('fs'),path=require('path');
let puppeteer,EXEC={};try{puppeteer=require('puppeteer');}catch(e){puppeteer=require('puppeteer-core');EXEC={executablePath:'/usr/bin/google-chrome'};}
const ROOT=__dirname;const MIME={'.html':'text/html','.js':'text/javascript','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png','.ttf':'font/ttf','.jpg':'image/jpeg'};
const srv=http.createServer((req,res)=>{const u=decodeURIComponent(req.url.split('?')[0]);const p=path.join(ROOT,u==='/'?'index.html':u);if(!p.startsWith(ROOT)||!fs.existsSync(p)||fs.statSync(p).isDirectory()){res.writeHead(404);res.end('no');return;}res.writeHead(200,{'Content-Type':MIME[path.extname(p)]||'application/octet-stream'});fs.createReadStream(p).pipe(res);});
srv.listen(0,'127.0.0.1',async()=>{const port=srv.address().port;
const browser=await puppeteer.launch({...EXEC,headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
const page=await browser.newPage();await page.setViewport({width:1080,height:1920,deviceScaleFactor:1});
for(const v of ['face','body']){
 await page.goto(`http://127.0.0.1:${port}/rpm_face.html?view=${v}`,{waitUntil:'load'});
 await page.waitForFunction('window.__ready===true',{timeout:120000});
 const errs=await page.evaluate(()=>window.__errors||[]); if(errs.length)console.log('ERR',v,errs.join(' | '));
 const h=await page.evaluate(()=>window.__h); console.log(v,JSON.stringify(h));
 await new Promise(r=>setTimeout(r,300));
 await page.screenshot({path:`/downloads/rpm_${v}.png`}); console.log('wrote',v);
}
await browser.close();srv.close();});
