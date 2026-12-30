// Render shot frames: serve the project, drive headless Chrome, encode with ffmpeg.
// usage: node render.js --out /workspace/chaya/out/shot1 --fps 24 --dur 4.8 --mode both|still|clip
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const puppeteer = require('puppeteer-core');

const ROOT = __dirname;
const args = process.argv.slice(2);
const arg = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };

const OUT = arg('out', path.join(ROOT, 'out', 'shot1'));
const FPS = parseInt(arg('fps', '24'), 10);
const DUR = parseFloat(arg('dur', '4.8'));
const MODE = arg('mode', 'both');
const START = parseFloat(arg('start', '0'));
const FROM = parseInt(arg('from', '0'), 10);
const TO = parseInt(arg('to', '-1'), 10);
const SKIP_STILL = args.includes('--skipstill');
const NO_ENCODE = args.includes('--noencode');
const PAGE = arg('page', 'index.html');

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png', '.ttf': 'font/ttf', '.wav': 'audio/wav', '.svg': 'image/svg+xml' };

function serve() {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      const u = decodeURIComponent(req.url.split('?')[0]);
      const p = path.join(ROOT, u === '/' ? 'index.html' : u);
      if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) {
        res.writeHead(404); res.end('nope'); return;
      }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' });
      fs.createReadStream(p).pipe(res);
    });
    srv.listen(0, '127.0.0.1', () => resolve(srv));
  });
}

(async () => {
  fs.mkdirSync(path.join(OUT, 'frames'), { recursive: true });
  const srv = await serve();
  const port = srv.address().port;
  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader',
      '--use-gl=angle', '--use-angle=swiftshader', '--hide-scrollbars', '--force-device-scale-factor=1']
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1080, height: 1920, deviceScaleFactor: 1 });
  await page.setCacheEnabled(false);
  page.on('console', (m) => { if (m.type() === 'error') console.log('[page]', m.text()); });
  page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  await page.goto(`http://127.0.0.1:${port}/${PAGE}`, { waitUntil: 'load' });
  await page.evaluate((d) => { window.__DUR = d; }, DUR);
  await page.waitForFunction('window.__ready === true || (window.__errors && window.__errors.length)', { timeout: 240000 });
  const errs = await page.evaluate(() => window.__errors || []);
  if (errs.length) { console.log('BUILD ERRORS:', errs.join('\n')); await browser.close(); srv.close(); process.exit(2); }
  console.log('stats', JSON.stringify(await page.evaluate(() => window.__stats)));

  const el = await page.$('#c');

  const shoot = async (t, file) => {
    const t0 = Date.now();
    await page.evaluate((tt) => window.__renderFrame(tt), t);
    await el.screenshot({ path: file });
    return Date.now() - t0;
  };

  // hero still
  if (!SKIP_STILL) {
    const stillT = parseFloat(arg('still', String(DUR * 0.82)));
    const t1 = await shoot(stillT, path.join(OUT, 'still.png'));
    console.log('still frame ms', t1);
  }

  if (MODE !== 'still') {
    const nTotal = Math.max(1, Math.round(DUR * FPS));
    const n = (TO >= 0 ? Math.min(TO, nTotal) : nTotal);
    let tot = 0;
    for (let i = FROM; i < n; i++) {
      const t = START + (i / FPS);
      const ms = await shoot(t, path.join(OUT, 'frames', `f${String(i).padStart(4, '0')}.png`));
      tot += ms;
      if (i % 5 === 0) console.log(`frame ${i}/${n} ${ms}ms`);
    }
    console.log('avg frame ms', Math.round(tot / Math.max(1, n - FROM)));
    if (NO_ENCODE) { await browser.close(); srv.close(); console.log('frames only', OUT); return; }
    const ff = spawnSync('ffmpeg', ['-y', '-framerate', String(FPS), '-i', path.join(OUT, 'frames', 'f%04d.png'),
      '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-pix_fmt', 'yuv420p',
      '-movflags', '+faststart', path.join(OUT, 'clip.mp4')], { stdio: 'inherit' });
    if (ff.status !== 0) console.log('ffmpeg failed', ff.status);
  }

  await browser.close();
  srv.close();
  console.log('done', OUT);
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
