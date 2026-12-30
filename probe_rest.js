const http=require('http'),fs=require('fs'),path=require('path');
const puppeteer=require('puppeteer-core');
const ROOT=__dirname;
const MIME={'.html':'text/html','.js':'text/javascript','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png','.svg':'image/svg+xml','.jpg':'image/jpeg'};
const srv=http.createServer((req,res)=>{const u=decodeURIComponent(req.url.split('?')[0]);const p=path.join(ROOT,u==='/'?'index.html':u);if(!p.startsWith(ROOT)||!fs.existsSync(p)||fs.statSync(p).isDirectory()){res.writeHead(404);res.end('no');return;}res.writeHead(200,{'Content-Type':MIME[path.extname(p)]||'application/octet-stream'});fs.createReadStream(p).pipe(res);});
srv.listen(0,'127.0.0.1',async()=>{
  const port=srv.address().port;
  const browser=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
  const page=await browser.newPage();
  await page.goto(`http://127.0.0.1:${port}/shot.html?n=2`,{waitUntil:'load'});
  await page.waitForFunction('window.__ready === true',{timeout:180000});
  const out=await page.evaluate(async ()=>{
    const T=window.THREE, S=window.__shot, ch=S.cast[0];
    const { loadClips } = await import('/src/clips.js');
    const C = await loadClips();
    const r=(q)=>[+q.x.toFixed(3),+q.y.toFixed(3),+q.z.toFixed(3),+q.w.toFixed(3)];
    const o={};
    for (const n of ['LeftArm','RightArm','LeftShoulder','RightShoulder','Hips']) {
      o[n]={src:C.rest[n]?r(C.rest[n]):null, tgt:ch.__restLocal&&ch.__restLocal[n]?r(ch.__restLocal[n]):null};
    }
    // is the target right arm the mirror of the left? conj by Y-180
    const M=new T.Quaternion(0,1,0,0);
    const L=ch.__restLocal['LeftArm'].clone(), R=ch.__restLocal['RightArm'].clone();
    const mirrored=M.clone().multiply(L).multiply(M.clone().invert());
    o.tgtMirrorDelta=+mirrored.angleTo(R).toFixed(3);
    const SL=C.rest['LeftArm'].clone(), SR=C.rest['RightArm'].clone();
    o.srcMirrorDelta=+M.clone().multiply(SL).multiply(M.clone().invert()).angleTo(SR).toFixed(3);
    o.tgtLRdelta=+L.angleTo(R).toFixed(3);
    o.srcLRdelta=+SL.angleTo(SR).toFixed(3);
    return o;
  });
  console.log(JSON.stringify(out,null,1));
  await browser.close(); srv.close();
});
