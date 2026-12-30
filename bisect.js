const http=require('http'),fs=require('fs'),path=require('path');
const puppeteer=require('puppeteer-core');
const ROOT=__dirname;
const MIME={'.html':'text/html','.js':'text/javascript','.png':'image/png'};
(async()=>{
 const srv=http.createServer((req,res)=>{const u=req.url.split('?')[0];const p=path.join(ROOT,u==='/'?'index.html':u);
  if(!fs.existsSync(p)){res.writeHead(404);res.end();return;} res.writeHead(200,{'Content-Type':MIME[path.extname(p)]||'application/octet-stream'});fs.createReadStream(p).pipe(res);});
 await new Promise(r=>srv.listen(0,'127.0.0.1',r)); const port=srv.address().port;
 const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
 const page=await b.newPage(); await page.setViewport({width:1080,height:1920,deviceScaleFactor:1});
 page.on('pageerror',e=>console.log('ERR',e.message));
 await page.goto(`http://127.0.0.1:${port}/index.html`,{waitUntil:'load'});
 await page.waitForFunction('window.__ready===true||(window.__errors&&window.__errors.length)',{timeout:240000});
 // measure the strongest horizontal edge in the lower half of the canvas
 const measure = async () => page.evaluate(()=>{
   const c=document.getElementById('c');
   const gl=c.getContext('webgl2');
   const w=c.width,h=c.height;
   const px=new Uint8Array(w*4);
   const rows=[];
   for(let y=Math.floor(h*0.5);y<h;y+=1){
     gl.readPixels(0,h-1-y,w,1,gl.RGBA,gl.UNSIGNED_BYTE,px);
     let s=0; for(let x=0;x<w;x++) s+=px[x*4]+px[x*4+1]+px[x*4+2];
     rows.push(s/(w*3));
   }
   let best=0,bi=0;
   for(let i=1;i<rows.length;i++){ const d=Math.abs(rows[i]-rows[i-1]); if(d>best){best=d;bi=i;} }
   return {best:Math.round(best*10)/10, y: Math.floor(h*0.5)+bi};
 });
 await page.evaluate(()=>window.__renderFrame(3.9));
 console.log('baseline', JSON.stringify(await measure()));
 const n = await page.evaluate(()=>window.__dbg.scene.children.length);
 for(let i=0;i<n;i++){
   const info = await page.evaluate((idx)=>{
     const o=window.__dbg.scene.children[idx];
     o.visible=false;
     return {idx, type:o.type, name:o.name||'', mat:(o.material&&o.material.type)||''};
   }, i);
   await page.evaluate(()=>window.__renderFrame(3.9));
   const m = await measure();
   await page.evaluate((idx)=>{ window.__dbg.scene.children[idx].visible=true; }, i);
   if(m.best < 6) console.log('LINE GONE with', JSON.stringify(info), JSON.stringify(m));
 }
 await b.close(); srv.close();
})().catch(e=>{console.error(e);process.exit(1)});
