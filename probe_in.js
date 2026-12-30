const http=require('http'),fs=require('fs'),path=require('path');
const puppeteer=require('puppeteer-core');
const ROOT=__dirname;
const MIME={'.html':'text/html','.js':'text/javascript','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png','.svg':'image/svg+xml','.jpg':'image/jpeg'};
const srv=http.createServer((req,res)=>{const u=decodeURIComponent(req.url.split('?')[0]);const p=path.join(ROOT,u==='/'?'index.html':u);if(!p.startsWith(ROOT)||!fs.existsSync(p)||fs.statSync(p).isDirectory()){res.writeHead(404);res.end('no');return;}res.writeHead(200,{'Content-Type':MIME[path.extname(p)]||'application/octet-stream'});fs.createReadStream(p).pipe(res);});
srv.listen(0,'127.0.0.1',async()=>{
  const port=srv.address().port;
  const browser=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
  const page=await browser.newPage();
  await page.goto(`http://127.0.0.1:${port}/shot.html?n=21`,{waitUntil:'load'});
  await page.waitForFunction('window.__ready === true',{timeout:180000});
  const out=await page.evaluate(()=>{
    const T=window.THREE,S=window.__shot,ch=S.cast[0];
    const b=ch.bones, root=ch.root;
    const pick=(n)=>b[n]||b[n.replace(/[^A-Za-z0-9]/g,'')];
    const inv=new T.Matrix4().copy(root.matrixWorld).invert();
    const loc=(v)=>v.clone().applyMatrix4(inv);
    const res={};
    for (const sd of ['L','R']) {
      const ua=pick('LeftArm')&&sd==='L'?pick('LeftArm'):pick('RightArm');
      const hd=pick('LeftHand')&&sd==='L'?pick('LeftHand'):pick('RightHand');
      const base=ua.quaternion.clone();
      const rows=[];
      for (const ax of ['x','y','z']) for (const deg of [25,-25]) {
        ua.quaternion.copy(base);
        const axis=new T.Vector3(ax==='x'?1:0, ax==='y'?1:0, ax==='z'?1:0);
        ua.quaternion.multiply(new T.Quaternion().setFromAxisAngle(axis, T.MathUtils.degToRad(deg)));
        root.updateMatrixWorld(true);
        const p=loc(hd.getWorldPosition(new T.Vector3()));
        rows.push({ax,deg,x:+p.x.toFixed(3),y:+p.y.toFixed(3),z:+p.z.toFixed(3)});
      }
      ua.quaternion.copy(base); root.updateMatrixWorld(true);
      const p0=loc(hd.getWorldPosition(new T.Vector3()));
      res[sd]={base:[+p0.x.toFixed(3),+p0.y.toFixed(3),+p0.z.toFixed(3)],rows};
    }
    return res;
  });
  console.log(JSON.stringify(out));
  await browser.close(); srv.close();
});
