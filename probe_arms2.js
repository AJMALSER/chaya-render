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
    const ch=S.cast[0], b=ch.bones, root=ch.root;
    const pick=(n)=>b[n]||b[n.replace(/[^A-Za-z0-9]/g,'')];
    const wp=(n)=>{const o=pick(n);return o?o.getWorldPosition(new T.Vector3()):null;};
    root.updateMatrixWorld(true);
    const hips=wp('Hips'), head=wp('Head'), la=wp('UpperArm.L'), ra=wp('UpperArm.R');
    const up=head.clone().sub(hips).normalize();
    const side=la.clone().sub(ra).normalize();          // right -> left
    const fwd1=new T.Vector3().crossVectors(up,side).normalize();
    const fwd2=new T.Vector3().crossVectors(side,up).normalize();
    const rootX=new T.Vector3(1,0,0).applyQuaternion(root.quaternion).normalize();
    const rootZ=new T.Vector3(0,0,1).applyQuaternion(root.quaternion).normalize();
    const inv=new T.Matrix4().copy(root.matrixWorld).invert();
    const loc=(v)=>v.clone().applyMatrix4(inv);
    const hd=pick('Hand.L'), ua=pick('UpperArm.L');
    const base=ua.quaternion.clone();
    const rows=[];
    for (const [name,ax] of Object.entries({side,fwd1,fwd2,rootX,rootZ})) {
      for (const deg of [30,-30]) {
        ua.quaternion.copy(base);
        ua.rotateOnWorldAxis(ax, T.MathUtils.degToRad(deg));
        root.updateMatrixWorld(true);
        const p=loc(hd.getWorldPosition(new T.Vector3()));
        rows.push({axis:name,deg,hand:[+p.x.toFixed(3),+p.y.toFixed(3),+p.z.toFixed(3)]});
      }
    }
    ua.quaternion.copy(base); root.updateMatrixWorld(true);
    const p0=loc(hd.getWorldPosition(new T.Vector3()));
    return {hand0:[+p0.x.toFixed(3),+p0.y.toFixed(3),+p0.z.toFixed(3)],
            sh:loc(pick('UpperArm.L').getWorldPosition(new T.Vector3())).toArray().map(v=>+v.toFixed(3)),
            axes:{up:loc(hips.clone().add(up)).sub(loc(hips)).toArray().map(v=>+v.toFixed(2)),
                  side:loc(hips.clone().add(side)).sub(loc(hips)).toArray().map(v=>+v.toFixed(2)),
                  fwd1:loc(hips.clone().add(fwd1)).sub(loc(hips)).toArray().map(v=>+v.toFixed(2)),
                  fwd2:loc(hips.clone().add(fwd2)).sub(loc(hips)).toArray().map(v=>+v.toFixed(2))},
            rows};
  });
  console.log(JSON.stringify(out,null,0));
  await browser.close(); srv.close();
});
