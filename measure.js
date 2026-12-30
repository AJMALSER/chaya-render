const http=require('http'),fs=require('fs'),path=require('path'),{spawnSync}=require('child_process');
const puppeteer=require('puppeteer-core');
const ROOT=__dirname;
const MIME={'.html':'text/html','.js':'text/javascript','.svg':'image/svg+xml','.json':'application/json'};
const srv=http.createServer((req,res)=>{const u=decodeURIComponent(req.url.split('?')[0]);const p=path.join(ROOT,u==='/'?'index.html':u);
 if(!p.startsWith(ROOT)||!fs.existsSync(p)){res.writeHead(404);res.end('no');return;}
 res.writeHead(200,{'Content-Type':MIME[path.extname(p)]||'application/octet-stream'});fs.createReadStream(p).pipe(res);});
srv.listen(0,'127.0.0.1',async()=>{
 const port=srv.address().port;
 const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',
  args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader']});
 const pg=await b.newPage();
 pg.on('pageerror',e=>console.log('[pageerror]',e.message));
 await pg.goto(`http://127.0.0.1:${port}/measure.html`,{waitUntil:'load'});
 await pg.waitForFunction('window.__ready===true',{timeout:180000});
 const errs=await pg.evaluate(()=>window.__errors||[]);
 if(errs.length)console.log('ERR',errs.join('\n'));
 const r=await pg.evaluate(()=>window.__result);
 fs.writeFileSync(path.join(ROOT,'out','hands_raw.json'),JSON.stringify(r,null,1));
 for(const [k,v] of Object.entries(r)){
  if(v.error){console.log(k,v.error);continue;}
  console.log(k.padEnd(18),'nat',v.nat.join('x'),'top',v.top,'bot',v.bot,'L',JSON.stringify(v.handL),'R',JSON.stringify(v.handR));
 }
 await b.close();srv.close();process.exit(0);
});
