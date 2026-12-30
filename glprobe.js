const puppeteer=require('puppeteer-core');
(async()=>{
 for (const [label,args] of [
   ['swiftshader',['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--hide-scrollbars']],
   ['default-gpu',['--no-sandbox','--disable-dev-shm-usage','--hide-scrollbars','--enable-unsafe-swiftshader']],
   ['egl',['--no-sandbox','--disable-dev-shm-usage','--hide-scrollbars','--use-gl=egl','--enable-unsafe-swiftshader']],
 ]) {
  const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args});
  const p=await b.newPage();
  const r=await p.evaluate(()=>{
    const c=document.createElement('canvas'); const gl=c.getContext('webgl2')||c.getContext('webgl');
    if(!gl) return 'no webgl';
    const d=gl.getExtension('WEBGL_debug_renderer_info');
    return d?gl.getParameter(d.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
  });
  console.log(label,'=>',r);
  await b.close();
 }
})();
