const http=require('http'),fs=require('fs'),path=require('path');
const puppeteer=require('puppeteer-core');
const ROOT=__dirname;
const MIME={'.html':'text/html','.js':'text/javascript','.svg':'image/svg+xml'};
const srv=http.createServer((q,r)=>{const u=decodeURIComponent(q.url.split('?')[0]);const p=path.join(ROOT,u==='/'?'index.html':u);
 if(!p.startsWith(ROOT)||!fs.existsSync(p)){r.writeHead(404);r.end();return;}
 r.writeHead(200,{'Content-Type':MIME[path.extname(p)]||'application/octet-stream'});fs.createReadStream(p).pipe(r);});
srv.listen(0,'127.0.0.1',async()=>{
 const port=srv.address().port;
 const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader']});
 const pg=await b.newPage();
 await pg.setViewport({width:1980,height:1520,deviceScaleFactor:1});
 pg.on('pageerror',e=>console.log('[err]',e.message));
 await pg.goto(`http://127.0.0.1:${port}/${process.argv[2]||'posesheet.html'}`,{waitUntil:'load'});
 await pg.waitForFunction('window.__ready===true',{timeout:120000});
 const el=await pg.$('#c');
 await el.screenshot({path:process.argv[3]||'/downloads/pose_sheet.png'});
 console.log('shot',process.argv[3]||'/downloads/pose_sheet.png');
 await b.close();srv.close();process.exit(0);
});
