// Measure what the arm bend actually does: for each side, rotate the upper arm about the
// character's right axis by +/-deg and report where the hand lands in root-local space.
const http=require('http'),fs=require('fs'),path=require('path');
const puppeteer=require('puppeteer-core');
const ROOT=__dirname;
const MIME={'.html':'text/html','.js':'text/javascript','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png','.svg':'image/svg+xml','.jpg':'image/jpeg'};
const srv=http.createServer((req,res)=>{const u=decodeURIComponent(req.url.split('?')[0]);const p=path.join(ROOT,u==='/'?'index.html':u);if(!p.startsWith(ROOT)||!fs.existsSync(p)||fs.statSync(p).isDirectory()){res.writeHead(404);res.end('no');return;}res.writeHead(200,{'Content-Type':MIME[path.extname(p)]||'application/octet-stream'});fs.createReadStream(p).pipe(res);});
srv.listen(0,'127.0.0.1',async()=>{
  const port=srv.address().port;
  const browser=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--hide-scrollbars']});
  const page=await browser.newPage();
  await page.setViewport({width:540,height:960});
  await page.goto(`http://127.0.0.1:${port}/shot.html?n=3`,{waitUntil:'load'});
  await page.waitForFunction('window.__ready === true',{timeout:180000});
  const out=await page.evaluate(()=>{
    const T=window.THREE, S=window.__shot;
    const ch=S.cast[0];
    const b=ch.bones;
    const pick=(n)=>b[n]||b[n.replace(/[^A-Za-z0-9]/g,'')];
    const root=ch.root;
    root.updateMatrixWorld(true);
    const inv=new T.Matrix4().copy(root.matrixWorld).invert();
    const local=(o)=>o.clone().applyMatrix4(inv);
    const fwd=new T.Vector3(0,0,1).applyQuaternion(root.quaternion).normalize();
    const side=new T.Vector3(1,0,0).applyQuaternion(root.quaternion).normalize();
    const res={bones:Object.keys(b).slice(0,40), arms:{}};
    for (const sd of ['L','R']) {
      const ua=pick('UpperArm.'+sd), la=pick('LowerArm.'+sd), hd=pick('Hand.'+sd), sh=pick('Shoulder.'+sd);
      if(!ua||!hd){res.arms[sd]='missing';continue;}
      const baseU=ua.quaternion.clone(), baseL=la.quaternion.clone();
      const rows=[];
      for (const deg of [0,30,-30,60,-60]) {
        ua.quaternion.copy(baseU); la.quaternion.copy(baseL);
        ua.rotateOnWorldAxis(side, T.MathUtils.degToRad(deg));
        root.updateMatrixWorld(true);
        const hp=local(hd.getWorldPosition(new T.Vector3()));
        const sp=sh?local(sh.getWorldPosition(new T.Vector3())):local(ua.getWorldPosition(new T.Vector3()));
        rows.push({deg, hand:[+hp.x.toFixed(3),+hp.y.toFixed(3),+hp.z.toFixed(3)], sh:[+sp.x.toFixed(3),+sp.y.toFixed(3),+sp.z.toFixed(3)]});
      }
      ua.quaternion.copy(baseU); la.quaternion.copy(baseL);
      res.arms[sd]=rows;
    }
    root.updateMatrixWorld(true);
    res.fwd=[+fwd.x.toFixed(2),+fwd.y.toFixed(2),+fwd.z.toFixed(2)];
    res.side=[+side.x.toFixed(2),+side.y.toFixed(2),+side.z.toFixed(2)];
    res.pos=[+ch.root.position.x.toFixed(2),+ch.root.position.y.toFixed(2),+ch.root.position.z.toFixed(2)];
    return res;
  });
  console.log(JSON.stringify(out,null,1));
  await browser.close(); srv.close();
});
