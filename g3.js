// measure the lens, the people and the counter in world coordinates
const http=require('http'),fs=require('fs'),path=require('path');const puppeteer=require('puppeteer-core');
const ROOT=process.argv[5]||process.cwd();
const MIME={'.html':'text/html','.js':'text/javascript','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png','.ttf':'font/ttf','.wav':'audio/wav'};
const srv=http.createServer((req,res)=>{const u=decodeURIComponent(req.url.split('?')[0]);const p=path.join(ROOT,u==='/'?'index.html':u);if(!p.startsWith(ROOT)||!fs.existsSync(p)||fs.statSync(p).isDirectory()){res.writeHead(404);res.end('no');return;}res.writeHead(200,{'Content-Type':MIME[path.extname(p)]||'application/octet-stream'});fs.createReadStream(p).pipe(res);});
const shot=process.argv[2], T=parseFloat(process.argv[3]), OUTP=process.argv[4];
srv.listen(0,'127.0.0.1',async()=>{const port=srv.address().port;
const browser=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
const page=await browser.newPage();
await page.setViewport({width:540,height:960,deviceScaleFactor:1});
await page.goto(`http://127.0.0.1:${port}/shot.html?n=${shot}${process.env.QS||''}`,{waitUntil:'load'});
await page.waitForFunction('window.__ready===true || (window.__errors&&window.__errors.length)',{timeout:240000});
await page.evaluate((t)=>{window.__renderFrame(t);}, T);
const g=await page.evaluate(()=>{
  const cam=window.__camObj, out={cam:[+cam.position.x.toFixed(2),+cam.position.y.toFixed(2),+cam.position.z.toFixed(2)], fov:cam.fov};
  out.cast=(window.__cast||[]).map(c=>{const b=new window.__THREE.Box3().setFromObject(c.root);return {who:c.name,p:[+c.root.position.x.toFixed(2),+c.root.position.y.toFixed(2),+c.root.position.z.toFixed(2)],min:[+b.min.x.toFixed(2),+b.min.y.toFixed(2),+b.min.z.toFixed(2)],max:[+b.max.x.toFixed(2),+b.max.y.toFixed(2),+b.max.z.toFixed(2)],d:+cam.position.distanceTo(c.root.position).toFixed(2)};});
  out.props=window.__propsDbg||{};
  out.mundus=[];window.__scene.traverse(o=>{if(/mundu/i.test(o.name||'')){const b=new window.__THREE.Box3().setFromObject(o);out.mundus.push({n:o.name,vis:o.visible,min:[+b.min.x.toFixed(2),+b.min.y.toFixed(2),+b.min.z.toFixed(2)],max:[+b.max.x.toFixed(2),+b.max.y.toFixed(2),+b.max.z.toFixed(2)],parent:o.parent&&o.parent.name});}});
  out.near=[];window.__scene.traverse(o=>{if(o.isMesh){const b=new window.__THREE.Box3().setFromObject(o);const c=b.getCenter(new window.__THREE.Vector3());const d=cam.position.distanceTo(c);if(d<14&&b.max.y-b.min.y>0.25&&b.max.y-b.min.y<0.9)out.near.push({n:o.name||o.type,d:+d.toFixed(1),h:+(b.max.y-b.min.y).toFixed(2),y:[+b.min.y.toFixed(2),+b.max.y.toFixed(2)],par:o.parent&&o.parent.name,col:o.material&&o.material.color?'#'+o.material.color.getHexString():null});}});
  out.woman=[];
  try{
    const w=(window.__cast||[]).find(c=>/suni|mani|woman|f5/i.test(c.name||''))||(window.__cast||[])[0];
    if(w){w.root.traverse(o=>{if(!o.isMesh)return;const b=new window.__THREE.Box3().setFromObject(o);
      out.woman.push({n:o.name||o.type,vis:o.visible,sz:[+(b.max.x-b.min.x).toFixed(2),+(b.max.y-b.min.y).toFixed(2),+(b.max.z-b.min.z).toFixed(2)],min:[+b.min.y.toFixed(2)],col:o.material&&o.material.color?'#'+o.material.color.getHexString():null});});}
    const bs=[];const wr=w&&w.root;if(wr)wr.traverse(o=>{if(o.isBone&&/Arm|ForeArm|Hand|Shoulder|Hips|Spine/.test(o.name)){const p=o.getWorldPosition(new window.__THREE.Vector3());bs.push([o.name,+p.x.toFixed(2),+p.y.toFixed(2),+p.z.toFixed(2),+o.scale.x.toFixed(3)]);}});out.bones=bs;
  }catch(e){out.womanErr=String(e);}
  out.reframe=window.__reframe||null;
  out.blockers=[];
  try{
    const pr=window.__propsDbg||{};
    const key=Object.keys(pr)[0];
    if(key){
      const tgt=new window.__THREE.Vector3(pr[key][0],pr[key][1],pr[key][2]);
      const dir=tgt.clone().sub(cam.position).normalize();
      cam.updateMatrixWorld(true); const rc=new window.__THREE.Raycaster(cam.position.clone(),dir,0.01,30);
      const hits=rc.intersectObjects(window.__scene.children,true);
      for(const h of hits.slice(0,5)) out.blockers.push({d:+h.distance.toFixed(2),n:h.object.name||h.object.type,par:h.object.parent&&h.object.parent.name});
    }
  }catch(e){out.blockErr=String(e);}
  const cs=[];window.__scene.traverse(o=>{if(o.isMesh&&/counter/i.test(o.name||'')){const b=new window.__THREE.Box3().setFromObject(o);cs.push({n:o.name,min:[+b.min.x.toFixed(2),+b.min.y.toFixed(2),+b.min.z.toFixed(2)],max:[+b.max.x.toFixed(2),+b.max.y.toFixed(2),+b.max.z.toFixed(2)]});}});
  out.counter=cs.slice(0,4);
  return out;});
console.log(JSON.stringify(g,null,1));
await page.screenshot({path:OUTP});
await browser.close();srv.close();});
