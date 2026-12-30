const http=require('http'),fs=require('fs'),path=require('path');
let puppeteer,EXEC={};try{puppeteer=require('puppeteer');}catch(e){puppeteer=require('puppeteer-core');EXEC={executablePath:'/usr/bin/google-chrome'};}
const ROOT='/workspace/chaya';const MIME={'.html':'text/html','.js':'text/javascript','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png','.ttf':'font/ttf'};
const srv=http.createServer((q,s)=>{const u=decodeURIComponent(q.url.split('?')[0]);const p=path.join(ROOT,u==='/'?'index.html':u);if(!fs.existsSync(p)){s.writeHead(404);s.end();return;}s.writeHead(200,{'Content-Type':MIME[path.extname(p)]||'application/octet-stream'});fs.createReadStream(p).pipe(s);});
srv.listen(0,'127.0.0.1',async()=>{const port=srv.address().port;
const b=await puppeteer.launch({...EXEC,headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
const p=await b.newPage();await p.setViewport({width:600,height:900});
await p.goto(`http://127.0.0.1:${port}/rpm_babu.html?view=front&model=/models/rpm_m6.glb`,{waitUntil:'load'});
await p.waitForFunction('window.__ready===true',{timeout:120000});
const r=await p.evaluate(()=>{const out=[];window.__scene&&window.__scene.traverse(o=>{if(o.isMesh||o.isSkinnedMesh)out.push([o.name,o.visible,o.geometry&&o.geometry.index?o.geometry.index.count:0]);});return out;});
console.log(JSON.stringify(r,null,0));
await b.close();srv.close();});
