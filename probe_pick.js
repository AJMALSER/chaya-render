// Raycast through a screen pixel and name what is there.
// usage: node probe_pick.js <shot> <t> <px> <py>
const http=require('http'),fs=require('fs'),path=require('path');const puppeteer=require('puppeteer-core');
const ROOT=__dirname;const MIME={'.html':'text/html','.js':'text/javascript','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png','.ttf':'font/ttf','.wav':'audio/wav'};
const srv=http.createServer((req,res)=>{const u=decodeURIComponent(req.url.split('?')[0]);const p=path.join(ROOT,u==='/'?'index.html':u);if(!p.startsWith(ROOT)||!fs.existsSync(p)||fs.statSync(p).isDirectory()){res.writeHead(404);res.end('no');return;}res.writeHead(200,{'Content-Type':MIME[path.extname(p)]||'application/octet-stream'});fs.createReadStream(p).pipe(res);});
const shot=process.argv[2],T=parseFloat(process.argv[3]),PX=parseFloat(process.argv[4]),PY=parseFloat(process.argv[5]);
srv.listen(0,'127.0.0.1',async()=>{const port=srv.address().port;
const browser=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
const page=await browser.newPage();
await page.setViewport({width:1080,height:1920,deviceScaleFactor:1});
await page.goto(`http://127.0.0.1:${port}/shot.html?n=${shot}${process.env.QS||''}`,{waitUntil:'load'});
await page.waitForFunction('window.__ready===true || (window.__errors&&window.__errors.length)',{timeout:240000});
await page.evaluate((t)=>{window.__renderFrame(t);},T);
const out=await page.evaluate(({px,py})=>{
  const T=window.THREE,S=window.__shot;
  const ndc=new T.Vector2(px/1080*2-1, -(py/1920*2-1));
  const rc=new T.Raycaster(); rc.setFromCamera(ndc,S.camera);
  const hits=rc.intersectObjects(S.scene.children,true).slice(0,4);
  const name=(o)=>{const a=[];let c=o;while(c&&a.length<5){a.push((c.name||c.type)+(c.userData&&c.userData.prop?'['+c.userData.prop+']':''));c=c.parent;}return a.join('<');};
  return hits.map(h=>{const m=h.object.material;const mm=Array.isArray(m)?m[0]:m;
    const g=h.object.geometry; if(g&&!g.boundingSphere) g.computeBoundingSphere();
    const bs=g&&g.boundingSphere; const wp=h.object.getWorldPosition(new T.Vector3());
    return {dist:+h.distance.toFixed(2),obj:name(h.object),mat:mm&&mm.type,color:mm&&mm.color&&mm.color.getHexString(),
      geo:g&&g.type,bsr:bs?+bs.radius.toFixed(2):null,wp:[+wp.x.toFixed(2),+wp.y.toFixed(2),+wp.z.toFixed(2)],
      cam:[+S.camera.position.x.toFixed(2),+S.camera.position.y.toFixed(2),+S.camera.position.z.toFixed(2)],
      map:!!(mm&&mm.map),transp:mm&&mm.transparent,opacity:mm&&mm.opacity};});
},{px:PX,py:PY});
console.log(JSON.stringify(out,null,1));
await browser.close();srv.close();});
