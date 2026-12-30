// Eye-line and framing pass: for every shot, where is each person's head on screen, and is the face
// pointing at the lens? Cheap renders (no screenshot), numbers only.
const http=require('http'),fs=require('fs'),path=require('path');const puppeteer=require('puppeteer-core');
const ROOT=__dirname;const MIME={'.html':'text/html','.js':'text/javascript','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png','.ttf':'font/ttf','.wav':'audio/wav'};
const srv=http.createServer((req,res)=>{const u=decodeURIComponent(req.url.split('?')[0]);const p=path.join(ROOT,u==='/'?'index.html':u);if(!p.startsWith(ROOT)||!fs.existsSync(p)||fs.statSync(p).isDirectory()){res.writeHead(404);res.end('no');return;}res.writeHead(200,{'Content-Type':MIME[path.extname(p)]||'application/octet-stream'});fs.createReadStream(p).pipe(res);});
const QS='&cast=pack&msaa=0&shadow=0&shrad=0&shblur=0&mist=0&rain=0&grassn=0&bloomres=0.15';
const shots=(process.argv[2]||'1-35').split('-').map(Number);
srv.listen(0,'127.0.0.1',async()=>{const port=srv.address().port;
const browser=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
const page=await browser.newPage();
await page.setViewport({width:270,height:480,deviceScaleFactor:1});
const rows=[];
for(let n=shots[0]; n<=shots[1]; n++){
  try{
    await page.goto(`http://127.0.0.1:${port}/shot.html?n=${n}${QS}`,{waitUntil:'load'});
    await page.waitForFunction('window.__ready===true || (window.__errors&&window.__errors.length)',{timeout:120000});
    const mid=await page.evaluate(()=>{ const s=window.__shotDur||0; return s? s*0.5 : 1.5; });
    await page.evaluate((t)=>window.__renderFrame(t), mid);
    const info=await page.evaluate(()=>{
      const out={camMid:window.__camMid, cast:[], err:(window.__errors||[]).slice(0,2)};
      const THREE=window.THREE;
      const cam=window.__camera;
      for(const ch of (window.__cast||[])){
        const b=ch.bones&&(ch.bones.Head||ch.bones.head);
        if(!b){out.cast.push({who:ch.__who,nobones:true});continue;}
        const p=b.getWorldPosition(new THREE.Vector3());
        let ndc=null;
        if(cam){ const q=p.clone().project(cam); ndc=[+q.x.toFixed(2),+q.y.toFixed(2),+q.z.toFixed(2)]; }
        const q2=new THREE.Quaternion(); b.getWorldQuaternion(q2);
        const f=new THREE.Vector3(0,0,1).applyQuaternion(q2).normalize();
        const to=new THREE.Vector3().subVectors(new THREE.Vector3(...(window.__camMid||[0,0,0])),p).normalize();
        out.cast.push({who:ch.__who, head:[+p.x.toFixed(2),+p.y.toFixed(2),+p.z.toFixed(2)], ndc, face:+f.dot(to).toFixed(2)});
      }
      return out;
    });
    rows.push({n, ...info});
  }catch(e){ rows.push({n, fail:String(e).slice(0,120)}); }
}
console.log(JSON.stringify(rows));
await browser.close();srv.close();});
