// Render the whole film shot by shot, resuming where the last call stopped.
// usage: node render_all.js --budget 95 [--fps 24] [--quality "..."]
const http = require('http'), fs = require('fs'), path = require('path');
const { spawnSync } = require('child_process');
const puppeteer = require('puppeteer-core');

const ROOT = __dirname;
const args = process.argv.slice(2);
const arg = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const BUDGET = +(arg('budget', 95)) * 1000;
const FPS = +(arg('fps', 24));
const QUAL = arg('quality', 'msaa=0&shadow=768&shrad=2&shblur=4&mist=8&rain=0.4&grassn=1000&bloomres=0.25');
const STATE = path.join(ROOT, 'out', 'render_state.json');
const TL = JSON.parse(fs.readFileSync(path.join(ROOT, 'out', 'timeline40.json'), 'utf8'));

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg' };
const t0 = Date.now();

let state = { shot: 1, frame: 0, done: [] };
if (fs.existsSync(STATE)) state = JSON.parse(fs.readFileSync(STATE, 'utf8'));
const save = () => fs.writeFileSync(STATE, JSON.stringify(state));

function serve() {
  return new Promise((res) => {
    const srv = http.createServer((req, rq) => {
      const u = decodeURIComponent(req.url.split('?')[0]);
      const p = path.join(ROOT, u === '/' ? 'index.html' : u);
      if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { rq.writeHead(404); rq.end('no'); return; }
      rq.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' });
      fs.createReadStream(p).pipe(rq);
    });
    srv.listen(0, '127.0.0.1', () => res(srv));
  });
}

(async () => {
  const srv = await serve();
  const port = srv.address().port;
  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome', headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--hide-scrollbars', '--force-device-scale-factor=1']
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1080, height: 1920, deviceScaleFactor: 1 });
  await page.setCacheEnabled(false);
  page.on('pageerror', (e) => console.log('[pageerror]', e.message.slice(0, 200)));

  let loaded = -1;
  while (true) {
    const shot = TL.shots.find((s) => s.n === state.shot);
    if (!shot) break;
    const total = Math.round(shot.dur * FPS);
    const dir = path.join(ROOT, 'out', 's' + shot.n);
    const fdir = path.join(dir, 'frames');
    fs.mkdirSync(fdir, { recursive: true });
    if (loaded !== shot.n) {
      loaded = shot.n;
      await page.goto(`http://127.0.0.1:${port}/shot.html?n=${shot.n}&${QUAL}`, { waitUntil: 'load' });
      await page.waitForFunction('window.__ready === true', { timeout: 180000 });
      const errs = await page.evaluate(() => window.__errors || []);
      if (errs.length) console.log('BUILD ERRORS shot ' + shot.n + ': ' + errs.join(' | ').slice(0, 400));
      console.log(`shot ${shot.n}: ${total} frames, build ${((Date.now() - t0) / 1000).toFixed(1)}s`);
    }
    const el = await page.$('#c');
    while (state.frame < total) {
      if (Date.now() - t0 > BUDGET) { save(); console.log('budget out at shot ' + state.shot + ' frame ' + state.frame + '/' + total); await browser.close(); srv.close(); return; }
      await page.evaluate((t) => window.__renderFrame(t), state.frame / FPS);
      await el.screenshot({ path: path.join(fdir, 'f' + String(state.frame).padStart(4, '0') + '.jpg'), type: 'jpeg', quality: 94 });
      state.frame++;
      if (state.frame % 5 === 0) save();
    }
    save();
    const ff = spawnSync('ffmpeg', ['-y', '-framerate', String(FPS), '-i', path.join(fdir, 'f%04d.jpg'),
      '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-pix_fmt', 'yuv420p', path.join(dir, 'clip.mp4')], { stdio: 'ignore' });
    console.log(`shot ${shot.n} encoded ${ff.status === 0 ? 'ok' : 'FAILED'} (${((Date.now() - t0) / 1000).toFixed(0)}s)`);
    if (ff.status === 0) fs.rmSync(fdir, { recursive: true, force: true });
    state.done.push(shot.n);
    state.shot = shot.n + 1; state.frame = 0;
    save();
    if (Date.now() - t0 > BUDGET) break;
  }
  await browser.close(); srv.close();
  console.log('DONE shots:', state.done.join(','));
})().catch((e) => { console.error('FATAL', e.message); process.exit(1); });
