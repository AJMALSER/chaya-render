const http=require('http'),fs=require('fs'),path=require('path');const puppeteer=require('puppeteer-core');
const ROOT=__dirname;const MIME={'.html':'text/html','.js':'text/javascript','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png','.ttf':'font/ttf','.wav':'audio/wav'};
const srv=http.createServer((req,res)=>{const u=decodeURIComponent(req.url.split('?')[0]);const p=path.join(ROOT,u==='/'?'index.html':u);if(!p.startsWith(ROOT)||!fs.existsSync(p)||fs.statSync(p).isDirectory()){res.writeHead(404);res.end('no');return;}res.writeHead(200,{'Content-Type':MIME[path.extname(p)]||'application/octet-stream'});fs.createReadStream(p).pipe(res);});
const shot=process.argv[2]||'2';
srv.listen(0,'127.0.0.1',async()=>{const port=srv.address().port;
const browser=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
const page=await browser.newPage();
await page.setViewport({width:540,height:960,deviceScaleFactor:1});
await page.goto(`http://127.0.0.1:${port}/shot.html?n=${shot}&cast=pack&msaa=0`,{waitUntil:'load'});
await page.waitForFunction('window.__ready===true || (window.__errors&&window.__errors.length)',{timeout:240000});
await page.evaluate(()=>window.__renderFrame(3.0));
await new Promise(r=>setTimeout(r,300));
const out=await page.evaluate(()=>{
  const res={errors:window.__errors||[],cast:[]};
  const THREE=window.THREE;
  for(const ch of (window.__cast||[])){
    const box=new THREE.Box3().setFromObject(ch.root);
    const meshes=[];
    ch.root.traverse(o=>{ if(o.isMesh||o.isSkinnedMesh){ const b=new THREE.Box3().setFromObject(o); meshes.push({n:o.name,sk:!!o.isSkinnedMesh,vis:o.visible,mat:o.material&&o.material.type,col:o.material&&o.material.color&&o.material.color.getHexString(),min:b.min.toArray().map(v=>+v.toFixed(2)),max:b.max.toArray().map(v=>+v.toFixed(2))}); } });
    const bones=[]; let nan=0, nb=0;
    if(ch.root){
      ch.root.traverse(o=>{ if(o.isBone){ nb++; const v=o.getWorldPosition(new THREE.Vector3()); if(!isFinite(v.x)||!isFinite(v.y)||!isFinite(v.z)) nan++; if(['Head','Hips','LeftArm','Spine','LeftForeArm'].includes(o.name)) bones.push({n:o.name,p:v.toArray().map(x=>+x.toFixed(2)),s:o.getWorldScale(new THREE.Vector3()).toArray().map(x=>+x.toFixed(3))}); } });
    }
    let sk=null;
    ch.root.traverse(o=>{ if(o.isSkinnedMesh&&!sk){ sk={n:o.name,nb:o.skeleton?o.skeleton.bones.length:0,frustum:o.frustumCulled,bs:o.geometry.boundingSphere?{r:+o.geometry.boundingSphere.radius.toFixed(2),c:o.geometry.boundingSphere.center.toArray().map(x=>+x.toFixed(2))}:null, bones:o.skeleton?o.skeleton.bones.slice(0,4).map(b=>({n:b.name,p:b.getWorldPosition(new THREE.Vector3()).toArray().map(x=>+x.toFixed(2))})):null}; } });
    res.cast.push({who:ch.__who||ch.name,nBones:nb,nanBones:nan,skinned:sk,boneSample:bones,rootPos:ch.root.position.toArray().map(v=>+v.toFixed(2)),rootScale:ch.root.scale.toArray().map(v=>+v.toFixed(3)),box:{min:box.min.toArray().map(v=>+v.toFixed(2)),max:box.max.toArray().map(v=>+v.toFixed(2))},nMesh:meshes.length,meshes:meshes.slice(0,14)});
  }
  return res;
});
console.log(JSON.stringify(out,null,1));
await browser.close();srv.close();});
