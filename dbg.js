const http=require('http'),fs=require('fs'),path=require('path');
const puppeteer=require('puppeteer-core');
const ROOT='/workspace/chaya';
const MIME={'.html':'text/html','.js':'text/javascript','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png','.svg':'image/svg+xml','.jpg':'image/jpeg','.webp':'image/webp','.ktx2':'application/octet-stream'};
const srv=http.createServer((req,res)=>{const u=decodeURIComponent(req.url.split('?')[0]);const p=path.join(ROOT,u==='/'?'index.html':u);
 if(!fs.existsSync(p)||fs.statSync(p).isDirectory()){res.writeHead(404);res.end('nope');return;}
 res.writeHead(200,{'Content-Type':MIME[path.extname(p)]||'application/octet-stream'});fs.createReadStream(p).pipe(res);});
srv.listen(0,'127.0.0.1',async()=>{
 const port=srv.address().port;
 const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--hide-scrollbars']});
 const page=await b.newPage();
 await page.setViewport({width:1080,height:1920});
 await page.setCacheEnabled(false);
 const t0=Date.now();
 page.on('console',m=>console.log(((Date.now()-t0)/1000).toFixed(1)+'s ['+m.type()+']',m.text().slice(0,300)));
 page.on('pageerror',e=>console.log(((Date.now()-t0)/1000).toFixed(1)+'s [pageerror]',e.message.slice(0,400)));
 page.on('response',r=>{if(r.status()>=400)console.log('  [HTTP '+r.status()+']',r.url().slice(-70));});
 page.on('requestfailed',r=>console.log('  [reqfail]',r.url().slice(-60),r.failure()&&r.failure().errorText));
 await page.goto(`http://127.0.0.1:${port}/${process.argv[2]||'shot.html?n=3'}`,{waitUntil:'load'});
 for(let i=0;i<18;i++){
   await new Promise(r=>setTimeout(r,5000));
   const st=await page.evaluate(()=>({ready:!!window.__ready,errs:window.__errors||null,stats:window.__stats||null}));
   console.log(((Date.now()-t0)/1000).toFixed(1)+'s state',JSON.stringify(st).slice(0,600));
   if(st.ready)break;
 }
 await b.close();srv.close();
});
