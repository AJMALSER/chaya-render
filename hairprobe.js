const puppeteer=require('puppeteer-core'); const http=require('http'); const fs=require('fs'); const path=require('path');
const ROOT='/workspace/chaya';
const srv=http.createServer((q,s)=>{const p=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]));
 fs.readFile(p,(e,d)=>{if(e){s.writeHead(404);return s.end('nf');}
 const t=p.endsWith('.html')?'text/html':p.endsWith('.js')?'text/javascript':'application/octet-stream';
 s.writeHead(200,{'content-type':t}); s.end(d);});});
srv.listen(8124,async()=>{
 const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
 const p=await b.newPage(); const errs=[];
 p.on('pageerror',e=>errs.push(String(e.message)));
 await p.goto('http://localhost:8124/shot.html?n=2&cast=rpm',{waitUntil:'load'});
 await new Promise(r=>setTimeout(r,12000));
 console.log('DBG', JSON.stringify(await p.evaluate(()=>window.__hairDbg||null)));
 console.log('DRESS', JSON.stringify(await p.evaluate(()=>window.__dressDbg||null)));
 console.log('ERR', JSON.stringify(errs.slice(0,3)));
 await b.close(); srv.close();
});
