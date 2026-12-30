// Render the character sheets for approval: full body front, three-quarter, face close-up.
// usage: node char_views.js [who] [outdir]
const http = require('http'), fs = require('fs'), path = require('path');
let puppeteer, EXEC = {};
try { puppeteer = require('puppeteer'); } catch (e) { puppeteer = require('puppeteer-core'); EXEC = { executablePath: '/usr/bin/google-chrome' }; }
const ROOT = __dirname;
const WHO = process.argv[2] || 'babu';
const OUT = process.argv[3] || '/downloads/char';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.ttf': 'font/ttf' };
const srv = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0]);
  const p = path.join(ROOT, u === '/' ? 'index.html' : u);
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); res.end('no'); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});
srv.listen(0, '127.0.0.1', async () => {
  const port = srv.address().port;
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await puppeteer.launch({ ...EXEC, headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1080, height: 1920, deviceScaleFactor: 1 });
  for (const view of ['front', 'q', 'face', 'qface']) {
    await page.goto(`http://127.0.0.1:${port}/char.html?who=${WHO}&view=${view}`, { waitUntil: 'load' });
    await page.waitForFunction('window.__ready===true || (window.__errors&&window.__errors.length)', { timeout: 120000 });
    const errs = await page.evaluate(() => window.__errors || []);
    if (errs.length) { console.log('ERRORS', view, errs.join(' | ')); continue; }
    await page.evaluate(() => window.__renderFrame(0));
    await new Promise((r) => setTimeout(r, 250));
    const f = path.join(OUT, `${WHO}_${view}.png`);
    await page.screenshot({ path: f });
    console.log('wrote', f);
  }
  await browser.close(); srv.close();
});
