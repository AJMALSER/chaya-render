// Raycast through a screen pixel and name what is there.
// usage: node probe_scan.js <shot> <t>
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
const out=await page.evaluate(()=>{
  const T=window.THREE,S=window.__shot; const rows=[];
  const cam=S.camera.position;
  S.scene.traverse(o=>{
    if(!o.isMesh) return; const m=Array.isArray(o.material)?o.material[0]:o.material; if(!m||!m.color) return;
    const hex=m.color.getHexString();
    if(!['3f7fc4','c8402f','e2b93a','8dbb4a','e07f2c','d9d2c4'].includes(hex)) return;
    const wp=o.getWorldPosition(new T.Vector3()); const d=wp.distanceTo(cam);
    if(d>4) return;
    if(!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    rows.push({hex, d:+d.toFixed(2), geo:o.geometry.type, r:+o.geometry.boundingSphere.radius.toFixed(2), vis:o.visible,
      wp:[+wp.x.toFixed(2),+wp.y.toFixed(2),+wp.z.toFixed(2)]});
  });
  rows.sort((a,b)=>a.d-b.d); return rows.slice(0,12);
});
console.log(JSON.stringify(out,null,1));
await browser.close();srv.close();});
