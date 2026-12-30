const http=require('http'),fs=require('fs'),path=require('path');
let puppeteer,EXEC={};try{puppeteer=require('puppeteer');}catch(e){puppeteer=require('puppeteer-core');EXEC={executablePath:'/usr/bin/google-chrome'};}
const ROOT=__dirname;const MIME={'.html':'text/html','.js':'text/javascript','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png'};
const srv=http.createServer((q,r)=>{const u=decodeURIComponent(q.url.split('?')[0]);const p=path.join(ROOT,u==='/'?'index.html':u);if(!p.startsWith(ROOT)||!fs.existsSync(p)||fs.statSync(p).isDirectory()){r.writeHead(404);r.end('no');return;}r.writeHead(200,{'Content-Type':MIME[path.extname(p)]||'application/octet-stream'});fs.createReadStream(p).pipe(r);});
srv.listen(0,'127.0.0.1',async()=>{const port=srv.address().port;
const b=await puppeteer.launch({...EXEC,headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
const p=await b.newPage();await p.setViewport({width:1080,height:1920,deviceScaleFactor:1});
await p.goto(`http://127.0.0.1:${port}/probe.html`,{waitUntil:'load'});
await p.waitForFunction('window.__ready===true',{timeout:120000});
const r=await p.evaluate(()=>({errs:window.__errors,bb:window.__bb,info:window.__info,all:window.__all,kids:window.__kids,hash:window.__hash,rot:window.__rot,arm:window.__armAfter}));console.log('ERR',JSON.stringify(r.errs),'BB',JSON.stringify(r.bb),'ROT',r.rot,'ARM',JSON.stringify(r.arm),'HASH',JSON.stringify(r.hash));console.log('KIDS',JSON.stringify(r.kids));for(const a of r.all)console.log('ALL',a);
for(const i of r.info)console.log([i.n,i.mat,i.vis?'vis':'HID',i.min.join(','),i.max.join(','),i.tris,i.idx].join(' | '));
await p.evaluate(()=>window.__renderFrame());await new Promise(r=>setTimeout(r,200));
await p.screenshot({path:'/downloads/char/probe_'+Date.now()+'.png'});
await b.close();srv.close();});
