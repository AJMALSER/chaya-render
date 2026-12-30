const http=require('http'),fs=require('fs'),path=require('path');
const puppeteer=require('puppeteer-core');
const ROOT=__dirname;
const MIME={'.html':'text/html','.js':'text/javascript','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png','.svg':'image/svg+xml','.jpg':'image/jpeg'};
const srv=http.createServer((req,res)=>{const u=decodeURIComponent(req.url.split('?')[0]);const p=path.join(ROOT,u==='/'?'index.html':u);if(!p.startsWith(ROOT)||!fs.existsSync(p)||fs.statSync(p).isDirectory()){res.writeHead(404);res.end('no');return;}res.writeHead(200,{'Content-Type':MIME[path.extname(p)]||'application/octet-stream'});fs.createReadStream(p).pipe(res);});
srv.listen(0,'127.0.0.1',async()=>{
  const port=srv.address().port;
  const browser=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
  const page=await browser.newPage();
  await page.setViewport({width:540,height:960});
  await page.goto(`http://127.0.0.1:${port}/shot.html?n=2`,{waitUntil:'load'});
  await page.waitForFunction('window.__ready === true',{timeout:180000});
  const out=await page.evaluate(async ()=>{
    const T=window.THREE, S=window.__shot, ch=S.cast[0];
    const b=ch.bones;
    const wp=(n)=>{const o=b[n];return o?o.getWorldPosition(new T.Vector3()):null;};
    const rel=(a,c)=>{const p=wp(a),q=wp(c);return p&&q?[+(q.x-p.x).toFixed(3),+(q.y-p.y).toFixed(3),+(q.z-p.z).toFixed(3)]:null;};
    const res={tracks:[],hands:{}};
    const act=ch.__action;
    res.clip=act?act.getClip().name:'none';
    res.tracks=act?act.getClip().tracks.map(t=>t.name):[];
    res.hands.L0=rel('UpperArm.L','Hand.L');
    res.hands.R0=rel('UpperArm.R','Hand.R');
    if (ch.__mixer) { ch.__mixer.update(1.0); }
    res.hands.L1=rel('UpperArm.L','Hand.L');
    res.hands.R1=rel('UpperArm.R','Hand.R');
    res.restL=ch.__restLocal?Object.keys(ch.__restLocal).length:0;
    return res;
  });
  console.log(JSON.stringify(out));
  await browser.close(); srv.close();
});
