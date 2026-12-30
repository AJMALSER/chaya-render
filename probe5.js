const fs=require('fs'); const puppeteer=require('puppeteer-core'); const http=require('http'); const path=require('path');
const ROOT='/workspace/chaya';
const srv=http.createServer((q,s)=>{const p=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]));
 fs.readFile(p,(e,d)=>{if(e){s.writeHead(404);return s.end('nf');}
 const t=p.endsWith('.html')?'text/html':p.endsWith('.js')?'text/javascript':'application/octet-stream';
 s.writeHead(200,{'content-type':t}); s.end(d);});});
srv.listen(8126,async()=>{
 const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
 const p=await b.newPage();
 await p.goto('http://localhost:8126/shot.html?n=5',{waitUntil:'load'});
 await new Promise(r=>setTimeout(r,12000));
 const out=await p.evaluate(()=>{
   const {scene,camera,props}=window.__shot;
   const THREE=window.THREE;
   const g=props.glass; const gp=g?g.position.clone():null;
   const rc=new THREE.Raycaster();
   const dir=gp.clone().sub(camera.position).normalize();
   rc.set(camera.position,dir); rc.far=8;
   const meshes=[]; scene.traverse(o=>{ if(o.isMesh && o.matrixWorld) meshes.push(o); });
   let raw=[]; try { raw = rc.intersectObjects(meshes,false); } catch(e) { raw=[]; }
   const hits=raw.slice(0,6).map(h=>({
     d:+h.distance.toFixed(2), name:h.object.name||h.object.type,
     mat:(h.object.material&&h.object.material.color)?'#'+h.object.material.color.getHexString():'?',
     par:h.object.parent?h.object.parent.name||h.object.parent.type:'-'}));
   // what is around the glass: list meshes within 0.6 m
   const near=[];
   scene.traverse(o=>{ if(!o.isMesh||o===g) return; const b2=new THREE.Box3().setFromObject(o); const c=b2.getCenter(new THREE.Vector3());
     if(c.distanceTo(gp)<0.75) near.push({name:o.name||o.type, c:[+c.x.toFixed(2),+c.y.toFixed(2),+c.z.toFixed(2)], sz:[+(b2.max.x-b2.min.x).toFixed(2),+(b2.max.y-b2.min.y).toFixed(2),+(b2.max.z-b2.min.z).toFixed(2)]});});
   return {cam:[+camera.position.x.toFixed(2),+camera.position.y.toFixed(2),+camera.position.z.toFixed(2)],
           glass:gp?[+gp.x.toFixed(2),+gp.y.toFixed(2),+gp.z.toFixed(2)]:null, hits, near:near.slice(0,10)};
 });
 console.log(JSON.stringify(out,null,1));
 await b.close(); srv.close();
});
