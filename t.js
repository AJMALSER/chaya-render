const puppeteer = require('puppeteer-core');
(async () => {
  const b = await puppeteer.launch({executablePath:'/usr/bin/google-chrome', headless:'new',
    args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage','--window-size=1080,1920']});
  const p = await b.newPage();
  await p.setViewport({width:1080,height:1920,deviceScaleFactor:1});
  await p.setContent(`<canvas id=c width=1080 height=1920></canvas><script>
  const gl=document.getElementById('c').getContext('webgl2');
  window.info = gl ? gl.getParameter(gl.VERSION)+' | '+gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL||gl.RENDERER) : 'no webgl2';
  </script>`);
  console.log(await p.evaluate(()=>window.info));
  const t0=Date.now();
  await p.screenshot({path:'/tmp/t.png'});
  console.log('shot ms', Date.now()-t0);
  await b.close();
})().catch(e=>{console.error('ERR',e.message)});
