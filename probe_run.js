const puppeteer=require('puppeteer-core'); const http=require('http'); const fs=require('fs'); const path=require('path');
const ROOT='/workspace/chaya';
const srv=http.createServer((q,s)=>{const p=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]));
 fs.readFile(p,(e,d)=>{if(e){s.writeHead(404);return s.end('nf');}
 const t=p.endsWith('.html')?'text/html':p.endsWith('.js')?'text/javascript':'application/octet-stream';
 s.writeHead(200,{'content-type':t}); s.end(d);});});
srv.listen(8123,async()=>{
 const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
 const p=await b.newPage();
 p.on('console',m=>{});
 await p.goto('http://localhost:8123/probe.html',{waitUntil:'load'});
 for(let i=0;i<40;i++){ if(await p.evaluate(()=>window.__ready===true)) break; await new Promise(r=>setTimeout(r,250)); }
 console.log(JSON.stringify(await p.evaluate(()=>window.__probe||'none'),null,1));
 await b.close(); srv.close();
});
