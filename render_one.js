// Render ONE shot to a clip. Used by the CI matrix, one job per shot.
// usage: node render_one.js --shot 12 [--fps 24] [--maxframes N]
const http = require('http'), fs = require('fs'), path = require('path');
const { spawnSync } = require('child_process');
let puppeteer, EXEC = {};
try { puppeteer = require('puppeteer'); } catch (e) { puppeteer = require('puppeteer-core'); EXEC = { executablePath: '/usr/bin/google-chrome' }; }

const ROOT = __dirname;
const args = process.argv.slice(2);
const arg = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const SHOT = +(arg('shot', '1'));
const FPS = +(arg('fps', '24'));
const MAXF = +(arg('maxframes', '0'));
const QUAL = arg('quality', 'msaa=0&shadow=768&shrad=2&shblur=4&mist=8&rain=0.4&grassn=1000&bloomres=0.25');

const TL_PATH = fs.existsSync(path.join(ROOT, 'data', 'timeline40.json'))
  ? path.join(ROOT, 'data', 'timeline40.json')
  : path.join(ROOT, 'out', 'timeline40.json');
const TL = JSON.parse(fs.readFileSync(TL_PATH, 'utf8'));
const shot = TL.shots.find((s) => s.n === SHOT);
if (!shot) { console.error('no such shot'); process.exit(2); }
const total = MAXF || Math.round(shot.dur * FPS);

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg' };
const srv = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0]);
  const p = path.join(ROOT, u === '/' ? 'index.html' : u);
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); res.end('no'); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});

srv.listen(0, '127.0.0.1', async () => {
  const port = srv.address().port;
  const fdir = path.join(ROOT, 'out', 'shot-' + SHOT, 'frames');
  fs.mkdirSync(fdir, { recursive: true });
  const browser = await puppeteer.launch({
    ...EXEC,
    headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader',
      '--use-gl=angle', '--use-angle=swiftshader', '--hide-scrollbars', '--force-device-scale-factor=1']
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1080, height: 1920, deviceScaleFactor: 1 });
  await page.setCacheEnabled(false);
  page.on('pageerror', (e) => console.log('[pageerror]', e.message.slice(0, 200)));
  await page.goto(`http://127.0.0.1:${port}/shot.html?n=${SHOT}&${QUAL}`, { waitUntil: 'load' });
  await page.waitForFunction('window.__ready === true', { timeout: 240000 });
  const errs = await page.evaluate(() => window.__errors || []);
  if (errs.length) { console.log('BUILD ERRORS: ' + errs.join(' | ')); process.exit(3); }
  const el = await page.$('#c');
  const t0 = Date.now();
  for (let i = 0; i < total; i++) {
    await page.evaluate((t) => window.__renderFrame(t), i / FPS);
    await el.screenshot({ path: path.join(fdir, 'f' + String(i).padStart(4, '0') + '.jpg'), type: 'jpeg', quality: 94 });
    if (i % 25 === 0) console.log(`frame ${i}/${total} ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  }
  await browser.close(); srv.close();
  const out = path.join(ROOT, 'out', 'shot-' + SHOT + '.mp4');
  const ff = spawnSync('ffmpeg', ['-y', '-framerate', String(FPS), '-i', path.join(fdir, 'f%04d.jpg'),
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-pix_fmt', 'yuv420p', out], { stdio: 'inherit' });
  if (ff.status !== 0) { console.log('ffmpeg failed', ff.status, ff.error && ff.error.message); process.exit(4); }
  fs.writeFileSync(path.join(ROOT, 'out', 'shot-' + SHOT + '.json'),
    JSON.stringify({ shot: SHOT, fps: FPS, frames: total, dur: total / FPS }));
  console.log(`shot ${SHOT} done: ${total} frames -> ${out}`);
});
