const http=require('http'),fs=require('fs'),path=require('path');
let puppeteer,EXEC={};try{puppeteer=require('puppeteer');}catch(e){puppeteer=require('puppeteer-core');EXEC={executablePath:'/usr/bin/google-chrome'};}
const ROOT='/workspace/chaya';const MIME={'.html':'text/html','.js':'text/javascript','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png','.ttf':'font/ttf'};
const srv=http.createServer((q,s)=>{const u=decodeURIComponent(q.url.split('?')[0]);const p=path.join(ROOT,u==='/'?'index.html':u);if(!fs.existsSync(p)){s.writeHead(404);s.end();return;}s.writeHead(200,{'Content-Type':MIME[path.extname(p)]||'application/octet-stream'});fs.createReadStream(p).pipe(s);});
srv.listen(0,'127.0.0.1',async()=>{const port=srv.address().port;
const b=await puppeteer.launch({...EXEC,headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
const p=await b.newPage();await p.setViewport({width:600,height:900});
const url=`http://127.0.0.1:${port}/rpm_babu.html?view=front&model=/models/${process.argv[2]||'rpm_m6.glb'}&hide=Wolf3D_Outfit_Top,Wolf3D_Outfit_Bottom,Wolf3D_Outfit_Footwear`;
await p.goto(url,{waitUntil:'load'});
await p.waitForFunction('window.__ready===true',{timeout:120000});
const r=await p.evaluate(()=>{
  const S=window.__scene; const out={bones:{},meshes:{}};
  const want=['Hips','Spine','Spine1','Spine2','Neck','Head','LeftArm','LeftForeArm','LeftHand','LeftUpLeg','LeftLeg','LeftFoot','LeftShoulder','RightArm','RightForeArm','RightHand'];
  const wp=o=>{const e=o.matrixWorld.elements;return [+e[12].toFixed(3),+e[13].toFixed(3),+e[14].toFixed(3)];};
  S.traverse(o=>{ if(o.isBone&&want.includes(o.name)) out.bones[o.name]=wp(o); });
  S.traverse(o=>{ if(o.isMesh||o.isSkinnedMesh){ const e=o.matrixWorld.elements; const c=o.material&&o.material.color?o.material.color.getHexString():'?'; out.meshes[o.name+'#'+(o.geometry.attributes.position.count)+'#'+c]=[o.visible,+e[13].toFixed(2),+(o.material&&o.material.map?1:0)]; } });
  return out;});
console.log(JSON.stringify(r));
await b.close();srv.close();});
