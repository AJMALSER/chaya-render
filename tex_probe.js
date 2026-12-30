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
  const c=T.board && T.board.image;
  return {keys:Object.keys(T).slice(0,20), hasBoard:!!c, url:c?c.toDataURL('image/png'):null, flipY:T.board?T.board.flipY:null, w:c?c.width:0, h:c?c.height:0};
});
if(d.url){fs.writeFileSync('/downloads/board_tex.png', Buffer.from(d.url.split(',')[1],'base64'));}
delete d.url; console.log(JSON.stringify(d));
await browser.close();srv.close();});
