const http=require('http'),fs=require('fs'),path=require('path');
const puppeteer=require('puppeteer-core');
const ROOT=__dirname;
const MIME={'.html':'text/html','.js':'text/javascript','.png':'image/png','.jpg':'image/jpeg','.glb':'model/gltf-binary'};
(async()=>{
 const srv=http.createServer((req,res)=>{const u=decodeURIComponent(req.url.split('?')[0]);const p=path.join(ROOT,u==='/'?'index.html':u);
  if(!fs.existsSync(p)||fs.statSync(p).isDirectory()){res.writeHead(404);res.end();return;}
  res.writeHead(200,{'Content-Type':MIME[path.extname(p)]||'application/octet-stream'});fs.createReadStream(p).pipe(res);});
 await new Promise(r=>srv.listen(0,'127.0.0.1',r)); const port=srv.address().port;
 const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
 const page=await b.newPage(); await page.setViewport({width:1080,height:1920,deviceScaleFactor:1});
 page.on('pageerror',e=>console.log('PAGEERR',e.message));
 page.on('console',m=>{ if(m.type()==='error') console.log('[page]',m.text().slice(0,300)); });
 await page.goto(`http://127.0.0.1:${port}/casttest.html`,{waitUntil:'load'});
 await page.waitForFunction('window.__ready===true||(window.__errors&&window.__errors.length)',{timeout:180000});
 const errs=await page.evaluate(()=>window.__errors||[]);
 if(errs.length) console.log('ERRORS',errs.join('\n').slice(0,800));
 const el=await page.$('#c');
 await el.screenshot({path:'/workspace/chaya/out/cast_test.png'});
 console.log('done', JSON.stringify(await page.evaluate(()=>window.__castKeys||[])));
 await b.close(); srv.close();
})().catch(e=>{console.error('FATAL',e.message);process.exit(1)});
