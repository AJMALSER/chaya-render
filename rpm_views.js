const http=require('http'),fs=require('fs'),path=require('path');
let puppeteer,EXEC={};try{puppeteer=require('puppeteer');}catch(e){puppeteer=require('puppeteer-core');EXEC={executablePath:'/usr/bin/google-chrome'};}
const ROOT=__dirname;const MIME={'.html':'text/html','.js':'text/javascript','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png','.ttf':'font/ttf','.jpg':'image/jpeg'};
const srv=http.createServer((req,res)=>{const u=decodeURIComponent(req.url.split('?')[0]);const p=path.join(ROOT,u==='/'?'index.html':u);if(!p.startsWith(ROOT)||!fs.existsSync(p)||fs.statSync(p).isDirectory()){res.writeHead(404);res.end('no');return;}res.writeHead(200,{'Content-Type':MIME[path.extname(p)]||'application/octet-stream'});fs.createReadStream(p).pipe(res);});
const OUT=process.argv[2]||'/downloads/char';
srv.listen(0,'127.0.0.1',async()=>{const port=srv.address().port;
fs.mkdirSync(OUT,{recursive:true});
const browser=await puppeteer.launch({...EXEC,headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
const page=await browser.newPage();await page.setViewport({width:1080,height:1920,deviceScaleFactor:1});
for(const v of (process.argv[3]||'front,q,face,gesture').split(',')){
 await page.goto(`http://127.0.0.1:${port}/rpm_babu.html?view=${v}${process.env.EXTRA||''}`,{waitUntil:'load'});
 await page.waitForFunction('window.__ready===true',{timeout:120000});
 const info=await page.evaluate(()=>({errs:window.__errors,bones:window.__bones,hat:window.__hatTris,sleeve:window.__sleeveTris,h:window.__h}));
 console.log(v, JSON.stringify(info));
 if(info.errs&&info.errs.length) continue;
 await page.evaluate(()=>window.__renderFrame());
 await new Promise(r=>setTimeout(r,250));
 await page.screenshot({path:path.join(OUT,`babu_${v}${process.env.TAG||''}.png`)});
}
await browser.close();srv.close();});
