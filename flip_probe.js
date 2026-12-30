const http=require('http'),fs=require('fs'),path=require('path');const puppeteer=require('puppeteer-core');
const ROOT=__dirname;const MIME={'.html':'text/html','.js':'text/javascript','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png','.ttf':'font/ttf','.wav':'audio/wav'};
const srv=http.createServer((req,res)=>{const u=decodeURIComponent(req.url.split('?')[0]);const p=path.join(ROOT,u==='/'?'index.html':u);if(!p.startsWith(ROOT)||!fs.existsSync(p)||fs.statSync(p).isDirectory()){res.writeHead(404);res.end('no');return;}res.writeHead(200,{'Content-Type':MIME[path.extname(p)]||'application/octet-stream'});fs.createReadStream(p).pipe(res);});
srv.listen(0,'127.0.0.1',async()=>{const port=srv.address().port;
const browser=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
const page=await browser.newPage();await page.goto(`http://127.0.0.1:${port}/shot.html?n=4`,{waitUntil:'load'});
await page.waitForFunction('window.__ready===true',{timeout:240000});
const d=await page.evaluate(async()=>{
  const m=await import('/src/tex.js');
  const T=m.buildTextures();
  const src=T.board.image;
  const W=src.width,H=src.height;
  const ref=document.createElement('canvas'); ref.width=W; ref.height=H;
  const x=ref.getContext('2d');
  x.fillStyle='#14181a'; x.fillRect(0,0,W,H);
  x.textAlign='center'; x.fillStyle='rgba(240,242,232,0.93)';
  x.font='700 168px ChayaMalayalam, sans-serif';
  x.fillText('\u0d1a\u0d3e\u0d2f\u0d15\u0d4d\u0d15\u0d1f', W/2, 224);
  const grab=(c)=>{const g=c.getContext('2d').getImageData(0,0,c.width,c.height).data; return g;};
  const a=grab(src), b=grab(ref);
  // flipped reference
  const fr=document.createElement('canvas'); fr.width=W; fr.height=H;
  const fx=fr.getContext('2d'); fx.translate(0,H); fx.scale(1,-1); fx.drawImage(ref,0,0);
  const c2=grab(fr);
  const diff=(p,q)=>{let s=0;for(let i=0;i<p.length;i+=4){s+=Math.abs(p[i]-q[i]);}return Math.round(s/(p.length/4));};
  return {w:W,h:H,upright:diff(a,b), flipped:diff(a,c2)};
});
console.log(JSON.stringify(d));
await browser.close();srv.close();});
