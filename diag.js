const http=require('http'),fs=require('fs'),path=require('path');
const puppeteer=require('puppeteer-core');
const ROOT=__dirname;
const MIME={'.html':'text/html','.js':'text/javascript','.png':'image/png'};
(async()=>{
 const srv=http.createServer((req,res)=>{const u=req.url.split('?')[0];const p=path.join(ROOT,u==='/'?'index.html':u);
  if(!fs.existsSync(p)){res.writeHead(404);res.end();return;} res.writeHead(200,{'Content-Type':MIME[path.extname(p)]||'application/octet-stream'});fs.createReadStream(p).pipe(res);});
 await new Promise(r=>srv.listen(0,'127.0.0.1',r)); const port=srv.address().port;
 const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
 const page=await b.newPage(); await page.setViewport({width:1080,height:1920,deviceScaleFactor:1});
 page.on('pageerror',e=>console.log('ERR',e.message));
 await page.goto(`http://127.0.0.1:${port}/index.html`,{waitUntil:'load'});
 await page.waitForFunction('window.__ready===true||(window.__errors&&window.__errors.length)',{timeout:240000});
 console.log('errors',JSON.stringify(await page.evaluate(()=>window.__errors||[])).slice(0,600));
 const el=await page.$('#c');
 const variants=process.argv.slice(2);
 for(const v of variants){
   await page.evaluate((vv)=>{ const d=window.__dbg; const all={veils:d.veils,mists:d.mists,rainNear:[d.rainNear],rainMid:[d.rainMid],splashes:[d.splashes],bushes:[d.bushes],ground:[d.ground],road:[d.road],sky:[d.sky]};
     for(const k in all) all[k].forEach(o=>o.visible=true);
     if(vv!=='none') vv.split(',').forEach(k=>{ (all[k]||[]).forEach(o=>o.visible=false); });
   }, v);
   await page.evaluate(()=>window.__renderFrame(3.9));
   await el.screenshot({path:`/workspace/chaya/out/diag_${v.replace(/,/g,'_')}.png`});
   console.log('shot',v);
 }
 await b.close(); srv.close();
})().catch(e=>{console.error(e);process.exit(1)});
