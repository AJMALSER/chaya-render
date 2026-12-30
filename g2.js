const http=require('http'),fs=require('fs'),path=require('path');
const puppeteer=require('puppeteer-core');
const ROOT=__dirname; const MIME={'.html':'text/html','.js':'text/javascript','.png':'image/png'};
(async()=>{
 const srv=http.createServer((req,res)=>{const u=req.url.split('?')[0];const p=path.join(ROOT,u==='/'?'index.html':u);
  if(!fs.existsSync(p)){res.writeHead(404);res.end();return;} res.writeHead(200,{'Content-Type':MIME[path.extname(p)]||'application/octet-stream'});fs.createReadStream(p).pipe(res);});
 await new Promise(r=>srv.listen(0,'127.0.0.1',r)); const port=srv.address().port;
 const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
 const page=await b.newPage(); await page.setViewport({width:1080,height:1920,deviceScaleFactor:1});
 page.on('pageerror',e=>console.log('ERR',e.message));
 await page.goto(`http://127.0.0.1:${port}/index.html`,{waitUntil:'load'});
 await page.waitForFunction('window.__ready===true||(window.__errors&&window.__errors.length)',{timeout:240000});
 const el=await page.$('#c');
 for(const v of ['noground','nomaps','noenv','nosun']){
  const cnt=await page.evaluate((vv)=>{
    const d=window.__dbg; let n=0;
    if(vv==='noground'){ d.ground.visible=false; n=1; }
    if(vv==='nomaps'){ const m=d.ground.material; m.map=null; m.roughnessMap=null; m.normalMap=null; m.color.set(0x8a8272); m.needsUpdate=true; n=1; }
    if(vv==='noenv'){ d.ground.material.envMapIntensity=0; n=1; }
    if(vv==='nosun'){ d.sun.visible=false; n=1; }
    if(vv==='noshadowrecv'){ d.ground.receiveShadow=false; n=1; }
    return n;
  }, v);
  await page.evaluate(()=>window.__renderFrame(3.9));
  await el.screenshot({path:`/workspace/chaya/out/h_${v}.png`});
  console.log('hid',cnt,v);
  await page.evaluate(()=>{ window.__dbg.scene.traverse(o=>{o.visible=true;}); });
 }
 await b.close(); srv.close();
})().catch(e=>{console.error(e);process.exit(1)});
