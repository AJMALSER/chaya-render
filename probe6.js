const fs=require('fs'); const puppeteer=require('puppeteer-core'); const http=require('http'); const path=require('path');
const ROOT='/workspace/chaya';
const srv=http.createServer((q,s)=>{const p=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]));
 fs.readFile(p,(e,d)=>{if(e){s.writeHead(404);return s.end('nf');}
 const t=p.endsWith('.html')?'text/html':p.endsWith('.js')?'text/javascript':'application/octet-stream';
 s.writeHead(200,{'content-type':t}); s.end(d);});});
srv.listen(8127,async()=>{
 const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
 const p=await b.newPage();
 await p.goto('http://localhost:8127/shot.html?n=5',{waitUntil:'load'});
 await new Promise(r=>setTimeout(r,12000));
 const out=await p.evaluate(()=>{
   const {scene,camera,props}=window.__shot; const T=window.THREE;
   const g=props.glass; const gp=g?g.getWorldPosition(new T.Vector3()):null;
   const cp=camera.position;
   const inside=[]; const near=[];
   scene.traverse(o=>{ if(!o.isMesh||!o.matrixWorld) return; const bb=new T.Box3().setFromObject(o);
     if(bb.containsPoint(cp)) inside.push({col:o.material&&o.material.color?'#'+o.material.color.getHexString():'?', min:[+bb.min.y.toFixed(2)], max:[+bb.max.y.toFixed(2)]});
     const c=bb.getCenter(new T.Vector3()); if(gp && c.distanceTo(gp)<1.2) near.push({col:o.material&&o.material.color?'#'+o.material.color.getHexString():'?', d:+c.distanceTo(gp).toFixed(2), y:+c.y.toFixed(2), sz:[+(bb.max.x-bb.min.x).toFixed(2),+(bb.max.y-bb.min.y).toFixed(2),+(bb.max.z-bb.min.z).toFixed(2)]});});
   return {cam:[+cp.x.toFixed(2),+cp.y.toFixed(2),+cp.z.toFixed(2)], glass: gp?[+gp.x.toFixed(2),+gp.y.toFixed(2),+gp.z.toFixed(2)]:null,
     camToGlass: gp?+cp.distanceTo(gp).toFixed(2):null, hasGlass: !!g, inside:inside.slice(0,6), near:near.slice(0,8)};
 });
 console.log(JSON.stringify(out));
 await b.close(); srv.close();
});
