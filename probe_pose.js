// Prove the arm pose numerically before any render is pushed.
// Prints, for a frame in the middle of a shot, each character's wrist position relative to the
// hips in the character's own frame: x is out to the side, y is up. A person standing naturally
// keeps the wrists near |x| 0.15-0.30 m and slightly below hip height; an A-pose puts them past
// 0.40 m out and level with the hips. Also prints the retargeted track names so a filter that
// matches nothing cannot hide again.
const http = require('http'), fs = require('fs'), path = require('path');
const puppeteer = require('puppeteer-core');
const ROOT = __dirname;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png', '.ttf': 'font/ttf', '.wav': 'audio/wav', '.svg': 'image/svg+xml' };
const srv = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0]);
  const p = path.join(ROOT, u === '/' ? 'index.html' : u);
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); res.end('no'); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});
const shot = parseInt(process.argv[2] || '21', 10);
srv.listen(0, '127.0.0.1', async () => {
  const port = srv.address().port;
  const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'] });
  const page = await browser.newPage();
  page.on('console', (m) => { if (m.type() === 'error') console.log('[page]', m.text().slice(0, 300)); });
  await page.goto(`http://127.0.0.1:${port}/shot.html?n=${shot}${process.env.QS || ''}`, { waitUntil: 'load' });
  await page.waitForFunction('window.__ready === true || (window.__errors && window.__errors.length)', { timeout: 240000 });
  const errs = await page.evaluate(() => window.__errors || []);
  if (errs.length) console.log('BUILD ERRORS:', errs.join(' | '));
  const out = await page.evaluate(() => {
    const T = window.THREE, S = window.__shot;
    const rows = [];
    const fontOK = window.__fontOK;
    for (const ch of S.cast) {
      const b = ch.bones;
      const find = (n) => b[n] || Object.values(b).find((x) => x.name.replace(/[^A-Za-z0-9]/g, '').toLowerCase() === n.replace(/[^A-Za-z0-9]/g, '').toLowerCase());
      const hips = find('Hips'), hl = find('Hand.L'), hr = find('Hand.R');
      if (!hips || !hl || !hr) { rows.push({ who: ch.__who, err: 'missing bones' }); continue; }
      const inv = new T.Matrix4().copy(ch.root.matrixWorld).invert();
      const rel = (bone) => {
        const p = bone.getWorldPosition(new T.Vector3()).applyMatrix4(inv);
        const h = hips.getWorldPosition(new T.Vector3()).applyMatrix4(inv);
        return { x: +(p.x - h.x).toFixed(3), y: +(p.y - h.y).toFixed(3), z: +(p.z - h.z).toFixed(3) };
      };
      const tracks = (ch.__action && ch.__action.getClip().tracks || []).map((t) => t.name).filter((n) => /Arm/.test(n));
      rows.push({ who: ch.__who, L: rel(hl), R: rel(hr), tracks: tracks.slice(0, 6), act: !!ch.__actBones });
    }
    return { fontOK, rows, lip: window.__lip };
  });
  console.log(JSON.stringify(out, null, 1));
  await browser.close(); srv.close();
});
