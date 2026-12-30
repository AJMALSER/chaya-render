// Shot 4 in a fully drawn world: the tea shop as illustration, the cast drawn into it.
// Same composition, palette and light direction as the 3D set - warm lamp from the left of the
// counter, deep brown plank wall, cream counter top, rain beyond the door on the left.
import { preparePeep, composePeep } from './peeps.js';

const W = 1080, H = 1920;
const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d');

const P = {
  roof:   '#3a170f',
  roofHi: '#57241a',
  beam:   '#3a2418',
  wall:   '#6a3f26',
  wallLo: '#462818',
  wallHi: '#82522f',
  shelf:  '#412818',
  shelfHi: '#6b4527',
  jar:    '#c9a45f',
  jarLo:  '#8a6a33',
  counterTop: '#e6d8bd',
  counterHi:  '#f3e9d2',
  counterFace:'#402a1a',
  counterLine:'#3a2415',
  lamp:   '#ffcf8a',
  floor:  '#2e2620',
  ink:    '#2a1a10',
};

// ---- the three regulars, as in the 3D version -------------------------------------------
const CAST = [
  { peep: 'oldman',  x: 215, headTop: 800, scale: 1.00, mirror: false,
    cols: { skin: '#7d5a3e', hair: '#b6ada0', cloth: '#b9c3cb', mundu: '#e3d9bf', shoe: '#2a2118' }, face: 'closed' },
  { peep: 'villager', x: 540, headTop: 762, scale: 1.00, mirror: false,
    cols: { skin: '#6f4a2e', hair: '#1d1610', cloth: '#cbb994', mundu: '#ddd3b8', shoe: '#2a2118' }, face: 'open' },
  { peep: 'reg3',    x: 858, headTop: 786, scale: 1.00, mirror: true,
    cols: { skin: '#8a5b3a', hair: '#2a1d12', cloth: '#a8862c', mundu: '#3f3a30', shoe: '#241c14' }, face: 'closed' },
];
const PEEP = {
  oldman:   { pose: 'standing/easing-2', head: 'Gray Short', facial: 'Full 2', faces: { closed: 'Old', open: 'Awe' }, bands: { shirt: 1080, trouser: 2390 } },
  villager: { pose: 'standing/easing-1', head: 'Short 2',    facial: null,     faces: { closed: 'Calm', open: 'Explaining' }, bands: { shirt: 1060, trouser: 2380 } },
  reg3:     { pose: 'standing/resting-1', head: 'Flat Top',  facial: null,     faces: { closed: 'Serious', open: 'Explaining' }, bands: { shirt: 1060, trouser: 2380 } },
};

let PREP = {};

function plank(y0, y1, col, lo, hi, n, vertical) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, hi); g.addColorStop(0.45, col); g.addColorStop(1, lo);
  ctx.fillStyle = g; ctx.fillRect(0, y0, W, y1 - y0);
  ctx.strokeStyle = 'rgba(20,10,6,0.45)'; ctx.lineWidth = 3;
  for (let i = 1; i < n; i++) {
    const y = y0 + ((y1 - y0) * i) / n;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }
}

function jar(x, y, w, h) {
  ctx.save();
  const g = ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, P.jarLo); g.addColorStop(0.35, P.jar); g.addColorStop(1, P.jarLo);
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, w * 0.28); ctx.fill();
  ctx.strokeStyle = 'rgba(30,16,8,0.55)'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = 'rgba(255,240,210,0.35)';
  ctx.fillRect(x + w * 0.16, y + h * 0.12, w * 0.16, h * 0.72);
  ctx.restore();
}

function drawWorld(t) {
  // roof tiles above the eave
  const rg = ctx.createLinearGradient(0, 0, 0, H * 0.13);
  rg.addColorStop(0, P.roofHi); rg.addColorStop(1, P.roof);
  ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H * 0.13);
  ctx.strokeStyle = 'rgba(20,8,6,0.35)'; ctx.lineWidth = 2;
  for (let i = 0; i < 26; i++) {
    const x = (i * W) / 26;
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H * 0.13); ctx.stroke();
  }
  for (let i = 1; i < 7; i++) {
    const y = (H * 0.13 * i) / 7;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }

  // eave beam
  ctx.fillStyle = P.beam; ctx.fillRect(0, H * 0.125, W, H * 0.035);
  ctx.fillStyle = 'rgba(255,200,140,0.10)'; ctx.fillRect(0, H * 0.125, W, 4);

  // back wall planks
  plank(H * 0.16, H * 0.66, P.wall, P.wallLo, P.wallHi, 9);

  // doorway at the left: rain beyond it
  const dx0 = 0, dx1 = W * 0.135, dy0 = H * 0.20, dy1 = H * 0.66;
  const sky = ctx.createLinearGradient(0, dy0, 0, dy1);
  sky.addColorStop(0, '#5d6b6b'); sky.addColorStop(0.55, '#4a5654'); sky.addColorStop(1, '#39423c');
  ctx.fillStyle = sky; ctx.fillRect(dx0, dy0, dx1, dy1 - dy0);
  // rain
  ctx.strokeStyle = 'rgba(210,225,225,0.30)'; ctx.lineWidth = 1.6;
  for (let i = 0; i < 90; i++) {
    const seed = i * 7919;
    const x = dx0 + ((seed * 37) % dx1);
    const y = dy0 + ((seed * 53 + t * 900) % (dy1 - dy0));
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 5, y + 26); ctx.stroke();
  }
  // door frame
  ctx.strokeStyle = P.beam; ctx.lineWidth = 14;
  ctx.strokeRect(dx0 + 7, dy0, dx1, dy1 - dy0);

  // wood grain: a few long strokes and knots so the wall is drawn, not filled
  for (let i = 0; i < 120; i++) {
    const r = Math.abs(Math.sin(i * 78.233) * 43758.5453) % 1;
    const r2 = Math.abs(Math.sin(i * 12.9898) * 24634.6345) % 1;
    const y = H * 0.16 + r * H * 0.50;
    ctx.strokeStyle = `rgba(${r2 > 0.5 ? '30,16,9' : '160,104,64'},${0.05 + r2 * 0.10})`;
    ctx.lineWidth = 1 + r2 * 2.2;
    ctx.beginPath();
    ctx.moveTo(-20, y);
    ctx.bezierCurveTo(W * 0.3, y + r2 * 14 - 7, W * 0.7, y - r * 12 + 6, W + 20, y + r2 * 8 - 4);
    ctx.stroke();
  }

  // shelves with jars
  for (const [sy, n] of [[H * 0.285, 7], [H * 0.435, 6]]) {
    ctx.fillStyle = P.shelf; ctx.fillRect(W * 0.06, sy, W * 0.88, H * 0.016);
    ctx.fillStyle = P.shelfHi; ctx.fillRect(W * 0.06, sy, W * 0.88, 3);
    ctx.fillStyle = 'rgba(0,0,0,0.30)'; ctx.fillRect(W * 0.06, sy + H * 0.016, W * 0.88, 10);
    for (let i = 0; i < n; i++) {
      const r = Math.abs(Math.sin((i + 1) * 12.9898 + sy) * 43758.5453) % 1;
      const w = W * (0.042 + r * 0.022), h = H * (0.045 + r * 0.030);
      jar(W * 0.085 + i * (W * 0.125) + r * 14, sy - h - 4, w, h);
    }
  }

  // hanging lamp with a warm glow, left of centre
  const lx = W * 0.235, ly = H * 0.185;
  ctx.strokeStyle = '#241a12'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(lx, 0); ctx.lineTo(lx, ly); ctx.stroke();
  const glow = ctx.createRadialGradient(lx, ly, 2, lx, ly, H * 0.30);
  glow.addColorStop(0, 'rgba(255,214,150,0.55)');
  glow.addColorStop(0.35, 'rgba(255,190,120,0.18)');
  glow.addColorStop(1, 'rgba(255,180,110,0)');
  ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = P.lamp;
  ctx.beginPath(); ctx.ellipse(lx, ly, 17, 21, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,240,0.85)';
  ctx.beginPath(); ctx.ellipse(lx - 4, ly - 6, 6, 7, 0, 0, Math.PI * 2); ctx.fill();

}

function drawCounter(t) {
  // counter: pale top band, then the front panel down to the floor
  const topY = H * 0.775, topH = H * 0.030;
  const tg = ctx.createLinearGradient(0, topY, 0, topY + topH);
  tg.addColorStop(0, P.counterHi); tg.addColorStop(0.5, P.counterTop); tg.addColorStop(1, '#b9a88b');
  ctx.fillStyle = tg; ctx.fillRect(0, topY, W, topH);
  ctx.fillStyle = 'rgba(255,240,210,0.30)'; ctx.fillRect(0, topY, W, 4);
  const pool = ctx.createLinearGradient(0, topY - H * 0.06, 0, topY + topH);
  pool.addColorStop(0, 'rgba(255,214,150,0)'); pool.addColorStop(1, 'rgba(255,214,150,0.16)');
  ctx.fillStyle = pool; ctx.fillRect(0, topY - H * 0.06, W, topH + H * 0.06);
  // shade the men where the counter meets them
  const meet = ctx.createLinearGradient(0, topY - 70, 0, topY + 6);
  meet.addColorStop(0, 'rgba(24,12,6,0)'); meet.addColorStop(1, 'rgba(24,12,6,0.55)');
  ctx.fillStyle = meet; ctx.fillRect(0, topY - 70, W, 76);
  plank(topY + topH, H, P.counterFace, '#3a2415', '#5e3d26', 7);
  ctx.fillStyle = 'rgba(0,0,0,0.42)'; ctx.fillRect(0, topY + topH, W, 16);
  ctx.strokeStyle = 'rgba(18,10,5,0.55)'; ctx.lineWidth = 4;
  for (const fx of [W * 0.34, W * 0.68]) { ctx.beginPath(); ctx.moveTo(fx, topY + topH); ctx.lineTo(fx, H); ctx.stroke(); }
  const sheen = ctx.createLinearGradient(0, topY + topH, 0, H);
  sheen.addColorStop(0, 'rgba(255,200,140,0.10)'); sheen.addColorStop(0.5, 'rgba(0,0,0,0.18)'); sheen.addColorStop(1, 'rgba(0,0,0,0.42)');
  ctx.fillStyle = sheen; ctx.fillRect(0, topY + topH, W, H - topY - topH);
  // a glass on the counter
  for (const gx of [W * 0.60, W * 0.62]) {
    ctx.fillStyle = 'rgba(216,226,224,0.30)';
    ctx.fillRect(gx, topY - 34, 26, 34);
    ctx.strokeStyle = 'rgba(240,248,246,0.55)'; ctx.lineWidth = 2;
    ctx.strokeRect(gx, topY - 34, 26, 34);
  }
}

function drawFigure(ch, prep, t) {
  const Hc = Math.round(1965), Wc = Math.round(Hc * 0.5);
  const c = document.createElement('canvas');
  c.width = Wc; c.height = Hc;
  const g = c.getContext('2d');
  composePeep(prep, ch.cols, ch.face, g, Wc, Hc, ch.mirror);
  const footY = Hc - 0.055 * (Hc / 2.05);
  const figH = 0.839 * Hc;                       // the drawn figure's height in its own canvas
  const top = ch.headTop - (footY - figH);       // where the canvas top lands
  ctx.drawImage(c, ch.x - Wc / 2, top);
}

async function boot() {
  for (const c of CAST) {
    const spec = PEEP[c.peep];
    PREP[c.peep] = await preparePeep({ pose: spec.pose, head: spec.head, facial: spec.facial, faces: spec.faces });
    c.cols = Object.assign({ bands: spec.bands, ink: P.ink }, c.cols);
  }
  drawWorld(0);
  // a soft shadow on the wall behind each man, so they sit in the room
  for (const c of CAST) {
    const g = ctx.createRadialGradient(c.x, c.headTop + 380, 40, c.x, c.headTop + 380, 420);
    g.addColorStop(0, 'rgba(20,10,5,0.42)'); g.addColorStop(1, 'rgba(20,10,5,0)');
    ctx.fillStyle = g; ctx.fillRect(c.x - 430, c.headTop - 40, 860, 900);
  }
  for (const c of CAST) drawFigure(c, PREP[c.peep], 0);
  drawCounter(0);
  // grade: warm vignette and grain, as the film has
  const vg = ctx.createRadialGradient(W / 2, H * 0.45, H * 0.18, W / 2, H * 0.45, H * 0.75);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(10,6,4,0.55)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  // paper grain, the same trick the film's grade uses
  const img = ctx.getImageData(0, 0, W, H);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (Math.random() - 0.5) * 16;
    d[i] += n; d[i + 1] += n; d[i + 2] += n;
  }
  ctx.putImageData(img, 0, 0);
  window.__ready = true;
  window.__renderFrame = () => true;
}
boot().catch((e) => { window.__errors = [String(e && e.stack || e)]; window.__ready = true; });
