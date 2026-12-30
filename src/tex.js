import * as THREE from 'three';
// Procedural canvas textures. No external files, no downloads.
export function rng(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function cv(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function fbmCanvas(w, h, seed, octaves = 5, base = 4) {
  const r = rng(seed);
  const grids = [];
  for (let o = 0; o < octaves; o++) {
    const n = base * Math.pow(2, o);
    const g = new Float32Array(n * n);
    for (let i = 0; i < g.length; i++) g[i] = r();
    grids.push({ n, g });
  }
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let v = 0, amp = 1, tot = 0;
      for (const { n, g } of grids) {
        const fx = (x / w) * n, fy = (y / h) * n;
        const x0 = Math.floor(fx) % n, y0 = Math.floor(fy) % n;
        const x1 = (x0 + 1) % n, y1 = (y0 + 1) % n;
        const tx = fx - Math.floor(fx), ty = fy - Math.floor(fy);
        const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
        const a = g[y0 * n + x0], b = g[y0 * n + x1], c = g[y1 * n + x0], d = g[y1 * n + x1];
        v += amp * ((a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy);
        tot += amp; amp *= 0.5;
      }
      out[y * w + x] = v / tot;
    }
  }
  return out;
}

function toTex(canvas, { srgb = true, repeat = [1, 1], aniso = 4 } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = aniso;
  t.needsUpdate = true;
  return t;
}

function normalFromHeight(hw, hh, field, strength = 2.0) {
  const c = cv(hw, hh);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(hw, hh);
  for (let y = 0; y < hh; y++) {
    for (let x = 0; x < hw; x++) {
      const l = field[y * hw + ((x - 1 + hw) % hw)];
      const r = field[y * hw + ((x + 1) % hw)];
      const u = field[((y - 1 + hh) % hh) * hw + x];
      const d = field[((y + 1) % hh) * hw + x];
      let nx = (l - r) * strength, ny = (u - d) * strength, nz = 1;
      const len = Math.hypot(nx, ny, nz);
      nx /= len; ny /= len; nz /= len;
      const i = (y * hw + x) * 4;
      img.data[i] = (nx * 0.5 + 0.5) * 255;
      img.data[i + 1] = (ny * 0.5 + 0.5) * 255;
      img.data[i + 2] = (nz * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

// ------------------------------------------------------------------ ground --
function groundColor() {
  const S = 1024;
  const c = cv(S, S), ctx = c.getContext('2d');
  const n1 = fbmCanvas(S, S, 11, 6, 3);
  const n2 = fbmCanvas(S, S, 29, 5, 6);
  const n3 = fbmCanvas(S, S, 71, 4, 14);
  const img = ctx.createImageData(S, S);
  for (let i = 0; i < S * S; i++) {
    const a = n1[i], b = n2[i], d = n3[i];
    // wet mud: dark olive-brown, green moss in the hollows, lighter grit on the tops
    let r = 46 + a * 34 + d * 20;
    let g = 41 + a * 30 + d * 18;
    let bl = 33 + a * 22 + d * 14;
    const moss = Math.max(0, (b - 0.52)) * 2.4;
    r += moss * -6; g += moss * 26; bl += moss * -4;
    const wet = Math.max(0, (0.45 - b)) * 1.6;
    r -= wet * 14; g -= wet * 12; bl -= wet * 8;
    const i4 = i * 4;
    img.data[i4] = r; img.data[i4 + 1] = g; img.data[i4 + 2] = bl; img.data[i4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  // scattered pebbles / grit
  const r = rng(5);
  for (let i = 0; i < 2600; i++) {
    const x = r() * S, y = r() * S, s = 0.6 + r() * 1.9;
    const v = 70 + r() * 60;
    ctx.fillStyle = `rgba(${v},${v - 4},${v - 10},${0.25 + r() * 0.4})`;
    ctx.beginPath(); ctx.ellipse(x, y, s, s * 0.7, r() * 3, 0, 6.283); ctx.fill();
  }
  return c;
}

function groundRough() {
  const S = 512;
  const c = cv(S, S), ctx = c.getContext('2d');
  const n = fbmCanvas(S, S, 17, 5, 4);
  const p = fbmCanvas(S, S, 91, 4, 3); // puddle mask
  const img = ctx.createImageData(S, S);
  for (let i = 0; i < S * S; i++) {
    let rough = 0.62 + (n[i] - 0.5) * 0.35;
    const pud = Math.max(0, (p[i] - 0.55)) / 0.45; // 0..1
    rough = rough * (1 - pud) + 0.30 * pud;
    const v = Math.max(0, Math.min(255, rough * 255));
    const i4 = i * 4;
    img.data[i4] = v; img.data[i4 + 1] = v; img.data[i4 + 2] = v; img.data[i4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

// -------------------------------------------------------------------- bark --
function barkColor() {
  const W = 256, H = 512;
  const c = cv(W, H), ctx = c.getContext('2d');
  const n = fbmCanvas(W, H, 33, 5, 4);
  const img = ctx.createImageData(W, H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const ring = 0.5 + 0.5 * Math.sin(y * 0.16 + n[i] * 7.0);
      let v = 52 + n[i] * 40 + ring * 26;
      const i4 = i * 4;
      img.data[i4] = v * 1.02; img.data[i4 + 1] = v * 0.94; img.data[i4 + 2] = v * 0.80; img.data[i4 + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  // vertical fibres
  const r = rng(9);
  for (let i = 0; i < 260; i++) {
    const x = r() * W;
    ctx.strokeStyle = `rgba(${20 + r() * 30},${18 + r() * 26},${14 + r() * 20},${0.15 + r() * 0.3})`;
    ctx.lineWidth = 0.6 + r() * 2.2;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    for (let y = 0; y < H; y += 32) ctx.lineTo(x + (r() - 0.5) * 5, y);
    ctx.stroke();
  }
  return c;
}

// ------------------------------------------------------------------- frond --
// palm frond drawn along +x (u = along length, v = across)
function frondAlpha() {
  const W = 1024, H = 256;
  const c = cv(W, H), ctx = c.getContext('2d');
  ctx.clearRect(0, 0, W, H);
  const midY = H / 2;
  const r = rng(3);
  // dense leaflets: filled tapered blades that merge into a serrated blade
  for (let x = 6; x < W - 4; x += 3.0) {
    const t = x / W;
    const reach = (0.30 + 0.95 * Math.sin(Math.PI * Math.pow(t, 0.72))) * (H * 0.5) * 0.96;
    if (reach < 3) continue;
    for (const dir of [-1, 1]) {
      const jitter = (r() - 0.5) * 0.22;
      const len = reach * (0.82 + r() * 0.3);
      const tipX = x + len * 0.34 + jitter * 14;
      const tipY = midY + dir * len;
      const baseW = 2.6 + r() * 1.6;
      ctx.beginPath();
      ctx.moveTo(x - baseW, midY + dir * 1.5);
      ctx.lineTo(x + baseW, midY + dir * 1.5);
      ctx.lineTo(tipX + baseW * 0.25, tipY);
      ctx.closePath();
      ctx.fillStyle = `rgba(255,255,255,${0.82 + r() * 0.18})`;
      ctx.fill();
    }
  }
  // rachis
  ctx.strokeStyle = 'rgba(255,255,255,1)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(0, midY);
  ctx.lineTo(W, midY);
  ctx.stroke();
  return c;
}

function grassAlpha() {
  const W = 256, H = 256;
  const c = cv(W, H), ctx = c.getContext('2d');
  const r = rng(21);
  for (let i = 0; i < 26; i++) {
    const x = 20 + r() * (W - 40);
    const h = H * (0.45 + r() * 0.55);
    const bend = (r() - 0.5) * 70;
    ctx.strokeStyle = `rgba(255,255,255,${0.7 + r() * 0.3})`;
    ctx.lineWidth = 2.4 + r() * 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, H);
    ctx.quadraticCurveTo(x + bend * 0.4, H - h * 0.6, x + bend, H - h);
    ctx.stroke();
  }
  return c;
}

// ------------------------------------------------------------------- shop ---
function plankColor() {
  const W = 512, H = 512;
  const c = cv(W, H), ctx = c.getContext('2d');
  const r = rng(41);
  ctx.fillStyle = '#4a4038'; ctx.fillRect(0, 0, W, H);
  const rows = 8;
  for (let i = 0; i < rows; i++) {
    const y = (i * H) / rows;
    const v = 56 + r() * 34;
    ctx.fillStyle = `rgb(${v + 14},${v + 4},${v - 8})`;
    ctx.fillRect(0, y + 1.5, W, H / rows - 3);
    // grain
    for (let g = 0; g < 26; g++) {
      const gy = y + 4 + r() * (H / rows - 8);
      ctx.strokeStyle = `rgba(${20 + r() * 30},${16 + r() * 24},${12 + r() * 18},${0.10 + r() * 0.22})`;
      ctx.lineWidth = 0.7 + r() * 1.5;
      ctx.beginPath();
      ctx.moveTo(0, gy);
      for (let x = 0; x < W; x += 48) ctx.lineTo(x, gy + Math.sin(x * 0.02 + g) * 1.8);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(10,8,6,0.55)';
    ctx.fillRect(0, y, W, 2);
  }
  return c;
}

function corrugatedColor() {
  const W = 512, H = 512;
  const c = cv(W, H), ctx = c.getContext('2d');
  const n = fbmCanvas(W, H, 55, 5, 5);
  const img = ctx.createImageData(W, H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const ridge = 0.5 + 0.5 * Math.cos((x / W) * Math.PI * 2 * 22);
      const rust = Math.max(0, n[i] - 0.5) * 2.0;
      let r = 92 + ridge * 42 + rust * 80;
      let g = 88 + ridge * 40 + rust * 34;
      let b = 84 + ridge * 36 + rust * 10;
      const streak = Math.max(0, Math.sin(y * 0.9 + n[i] * 12)) * 0.12;
      r *= 1 - streak; g *= 1 - streak * 0.8; b *= 1 - streak * 0.6;
      const i4 = i * 4;
      img.data[i4] = Math.min(255, r); img.data[i4 + 1] = Math.min(255, g); img.data[i4 + 2] = Math.min(255, b); img.data[i4 + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

// ------------------------------------------------------------------ sprites --
function softBlob(S = 256, power = 2.2) {
  const c = cv(S, S), ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    g.addColorStop(t, `rgba(255,255,255,${Math.pow(1 - t, power)})`);
  }
  ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
  return c;
}

function mistBlob() {
  const S = 512;
  const c = cv(S, S), ctx = c.getContext('2d');
  const n = fbmCanvas(S, S, 123, 5, 4);
  const img = ctx.createImageData(S, S);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const i = y * S + x;
      const dx = (x / S - 0.5) * 2, dy = (y / S - 0.5) * 2;
      const d = Math.min(1, Math.hypot(dx, dy));
      const fall = Math.pow(Math.max(0, 1 - d), 2.0);
      const a = fall * (0.45 + n[i] * 0.9);
      const i4 = i * 4;
      img.data[i4] = 255; img.data[i4 + 1] = 255; img.data[i4 + 2] = 255;
      img.data[i4 + 3] = Math.min(255, a * 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

function rainVeil() {
  const W = 512, H = 512;
  const c = cv(W, H), ctx = c.getContext('2d');
  const r = rng(77);
  ctx.clearRect(0, 0, W, H);
  for (let i = 0; i < 1400; i++) {
    const x = r() * W, y = r() * H, len = 12 + r() * 46;
    ctx.strokeStyle = `rgba(255,255,255,${0.05 + r() * 0.16})`;
    ctx.lineWidth = 0.7 + r() * 1.1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - len * 0.10, y + len);
    ctx.stroke();
  }
  return c;
}

function canopyAlpha() {
  const S = 512;
  const c = cv(S, S), ctx = c.getContext('2d');
  const r = rng(88);
  ctx.clearRect(0, 0, S, S);
  for (let i = 0; i < 260; i++) {
    const x = S * 0.5 + (r() - 0.5) * S * 0.86;
    const y = S * 0.62 + (r() - 0.5) * S * 0.62;
    const rr = 8 + r() * 30;
    ctx.fillStyle = `rgba(255,255,255,${0.35 + r() * 0.65})`;
    ctx.beginPath(); ctx.ellipse(x, y, rr, rr * (0.5 + r() * 0.5), r() * 3, 0, 6.283); ctx.fill();
  }
  return c;
}

function ripple() {
  const S = 128;
  const c = cv(S, S), ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(S / 2, S / 2, S * 0.18, S / 2, S / 2, S * 0.5);
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(0.55, 'rgba(255,255,255,0.85)');
  g.addColorStop(0.85, 'rgba(255,255,255,0.25)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
  return c;
}

function treeSilhouette() {
  const W = 512, H = 512;
  const c = cv(W, H), ctx = c.getContext('2d');
  ctx.clearRect(0, 0, W, H);
  const r = rng(303);
  // trunk
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.beginPath();
  ctx.moveTo(W * 0.5 - 9, H);
  ctx.lineTo(W * 0.5 - 4, H * 0.45);
  ctx.lineTo(W * 0.5 + 4, H * 0.45);
  ctx.lineTo(W * 0.5 + 9, H);
  ctx.closePath();
  ctx.fill();
  // crown: layered clusters with an irregular edge
  const cl = [];
  for (let i = 0; i < 46; i++) {
    const a = r() * Math.PI * 2;
    const d = Math.pow(r(), 0.6) * W * 0.34;
    cl.push([W * 0.5 + Math.cos(a) * d, H * 0.34 + Math.sin(a) * d * 0.72, 26 + r() * 44]);
  }
  for (const [x, y, rr] of cl) {
    ctx.fillStyle = `rgba(255,255,255,${0.5 + r() * 0.5})`;
    ctx.beginPath(); ctx.ellipse(x, y, rr, rr * 0.82, r() * 3, 0, 6.283); ctx.fill();
  }
  // spiky leaf tips around the rim
  for (let i = 0; i < 220; i++) {
    const a = r() * Math.PI * 2;
    const d = W * (0.30 + r() * 0.12);
    const x = W * 0.5 + Math.cos(a) * d, y = H * 0.34 + Math.sin(a) * d * 0.72;
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath(); ctx.ellipse(x, y, 3 + r() * 7, 2 + r() * 4, r() * 3, 0, 6.283); ctx.fill();
  }
  return c;
}

function skyEquirect() {
  const W = 1024, H = 512;
  const c = cv(W, H), ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0.00, '#5d6f79');
  g.addColorStop(0.34, '#8b9aa1');
  g.addColorStop(0.46, '#c6cdc9');
  g.addColorStop(0.52, '#d3d6ce');
  g.addColorStop(0.62, '#8f948c');
  g.addColorStop(1.00, '#3b3d34');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // brighter break of light low in the west
  const rg = ctx.createRadialGradient(W * 0.62, H * 0.47, 0, W * 0.62, H * 0.47, W * 0.30);
  rg.addColorStop(0, 'rgba(255,247,225,0.55)');
  rg.addColorStop(1, 'rgba(255,247,225,0)');
  ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H);
  return c;
}


// Real CC0 surface scans (Polyhaven, CC0). Loaded over the procedural defaults.
export async function loadRealTextures(T) {
  const L = new THREE.TextureLoader();
  const load = (url, srgb, rep) => new Promise((res) => {
    L.load(url, (t) => {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(rep[0], rep[1]);
      t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.anisotropy = 8;
      t.needsUpdate = true;
      res(t);
    }, undefined, () => res(null));
  });
  const [plankD, plankN, plankR, corrD, corrN, corrR, mudD, mudN, mudR, barkD, barkN, roofD, roofN, roofR] = await Promise.all([
    load('/tex/brown_planks_04_diff.jpg', true, [2, 1]),
    load('/tex/brown_planks_04_nor_gl.jpg', false, [2, 1]),
    load('/tex/brown_planks_04_rough.jpg', false, [2, 1]),
    load('/tex/corrugated_iron_diff.jpg', true, [5, 2]),
    load('/tex/corrugated_iron_nor_gl.jpg', false, [5, 2]),
    load('/tex/corrugated_iron_rough.jpg', false, [5, 2]),
    load('/tex/brown_mud_diff.jpg', true, [22, 22]),
    load('/tex/brown_mud_nor_gl.jpg', false, [22, 22]),
    load('/tex/brown_mud_rough.jpg', false, [22, 22]),
    load('/tex/palm_bark_diff.jpg', true, [1, 2]),
    load('/tex/palm_bark_nor_gl.jpg', false, [1, 2]),
    load('/tex/clay_roof_tiles_diff.jpg', true, [4, 3]),
    load('/tex/clay_roof_tiles_nor_gl.jpg', false, [4, 3]),
    load('/tex/clay_roof_tiles_rough.jpg', false, [4, 3])
  ]);
  if (plankD) { T.plankColor = plankD; T.plankNormal = plankN; T.plankRough = plankR; }
  if (corrD) { T.corrugated = corrD; T.corrugatedNormal = corrN; T.corrugatedRough = corrR; }
  if (mudD) { T.groundColor = mudD; T.groundNormal = mudN; T.groundRough = mudR; }
  if (barkD) { T.barkColor = barkD; T.barkNormal = barkN; }
  if (roofD) { T.roofColor = roofD; T.roofNormal = roofN; T.roofRough = roofR; }
  return T;
}

function frondDiffuse() {
  const W = 1024, H = 256;
  const c = cv(W, H), ctx = c.getContext('2d');
  ctx.clearRect(0, 0, W, H);
  const midY = H / 2;
  const r = rng(3);
  for (let x = 4; x < W - 3; x += 2.6) {
    const t = x / W;
    const reach = (0.28 + 0.98 * Math.sin(Math.PI * Math.pow(t, 0.70))) * (H * 0.5) * 0.97;
    if (reach < 3) continue;
    for (const dir of [-1, 1]) {
      const len = reach * (0.80 + r() * 0.34);
      const jitter = (r() - 0.5) * 0.22;
      const tipX = x + len * 0.36 + jitter * 16;
      const tipY = midY + dir * len;
      const baseW = 3.0 + r() * 1.8;
      const g = ctx.createLinearGradient(x, midY, tipX, tipY);
      const dark = 42 + r() * 16, mid = 62 + r() * 26, blue = 26 + r() * 12;
      g.addColorStop(0, `rgb(${dark * 0.9},${mid},${blue})`);
      g.addColorStop(0.65, `rgb(${dark},${mid * 1.06},${blue})`);
      g.addColorStop(1, `rgb(${dark * 1.25},${mid * 0.95},${blue * 0.8})`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x - baseW, midY + dir * 1.2);
      ctx.lineTo(x + baseW, midY + dir * 1.2);
      ctx.lineTo(tipX + baseW * 0.18, tipY);
      ctx.closePath();
      ctx.fill();
    }
  }
  const rg = ctx.createLinearGradient(0, 0, W, 0);
  rg.addColorStop(0, '#5c6a34');
  rg.addColorStop(1, '#8a8f52');
  ctx.strokeStyle = rg;
  ctx.lineWidth = 8;
  ctx.beginPath(); ctx.moveTo(0, midY); ctx.lineTo(W, midY); ctx.stroke();
  ctx.strokeStyle = 'rgba(120,130,70,0.5)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0, midY - 3); ctx.lineTo(W, midY - 3); ctx.stroke();
  return c;
}

function boardTex() {
  const W = 1024, H = 768;
  const c = cv(W, H), ctx = c.getContext('2d');
  ctx.fillStyle = '#14181a'; ctx.fillRect(0, 0, W, H);
  // chalk dust haze
  for (let i = 0; i < 5200; i++) {
    ctx.fillStyle = `rgba(230,232,225,${Math.random() * 0.035})`;
    ctx.fillRect(Math.random() * W, Math.random() * H, 3, 3);
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(240,242,232,0.93)';
  ctx.font = '700 168px "Noto Sans Malayalam", "Noto Sans", sans-serif';
  ctx.fillText('\u0d1a\u0d3e\u0d2f\u0d15\u0d4d\u0d15\u0d1f', W / 2, 224);
  ctx.font = '600 136px "Noto Sans Malayalam", "Noto Sans", sans-serif';
  const rows = [['\u0d1a\u0d3e\u0d2f', '8'], ['\u0d15\u0d3e\u0d2a\u0d4d\u0d2a\u0d3f', '10']];
  rows.forEach((row, i) => {
    const y = 452 + i * 186;
    ctx.textAlign = 'left'; ctx.fillText(row[0], 150, y);
    ctx.textAlign = 'right'; ctx.fillText('\u20b9' + row[1], W - 150, y);
  });
  return c;
}

function calendarTex() {
  const W = 256, H = 384;
  const c = cv(W, H), ctx = c.getContext('2d');
  ctx.fillStyle = '#efe9dc'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#b8362a'; ctx.fillRect(0, 0, W, 92);
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.textAlign = 'center';
  ctx.font = '700 34px "Noto Sans Malayalam", sans-serif';
  ctx.fillText('ഡിസംബർ', W / 2, 46);
  ctx.font = '600 26px "Noto Sans", sans-serif';
  ctx.fillText('2026', W / 2, 80);
  // date grid
  ctx.fillStyle = '#4a453c';
  ctx.font = '600 13px "Noto Sans", sans-serif';
  const cols = 7, cw = (W - 28) / cols;
  for (let r = 0; r < 6; r++) {
    for (let k = 0; k < cols; k++) {
      const n = r * cols + k + 1;
      if (n > 31) break;
      const x = 14 + k * cw + cw / 2, y = 126 + r * 40;
      ctx.fillStyle = k === 0 ? '#b8362a' : '#4a453c';
      ctx.fillText(String(n), x, y);
    }
  }
  ctx.strokeStyle = 'rgba(90,84,72,0.25)';
  ctx.lineWidth = 1;
  for (let r = 0; r <= 6; r++) { ctx.beginPath(); ctx.moveTo(10, 108 + r * 40); ctx.lineTo(W - 10, 108 + r * 40); ctx.stroke(); }
  return c;
}

export function buildTextures() {
  const T = {};
  const gc = groundColor(), gr = groundRough();
  T.groundColor = toTex(gc, { repeat: [30, 30], aniso: 8 });
  T.groundRough = toTex(gr, { srgb: false, repeat: [30, 30], aniso: 8 });
  const gw = 512, gh = 512;
  const hField = fbmCanvas(gw, gh, 17, 5, 4);
  T.groundNormal = toTex(normalFromHeight(gw, gh, hField, 1.1), { srgb: false, repeat: [30, 30], aniso: 8 });

  const hb = fbmCanvas(256, 512, 33, 5, 4);
  T.barkNormal = toTex(normalFromHeight(256, 512, hb, 2.2), { srgb: false, repeat: [1, 2], aniso: 4 });
  T.barkColor = toTex(barkColor(), { repeat: [1, 2], aniso: 4 });

  T.frondAlpha = toTex(frondAlpha(), { repeat: [1, 1], aniso: 4 });
  T.frondColor = toTex(frondDiffuse(), { repeat: [1, 1], aniso: 8 });
  T.board = toTex(boardTex(), { repeat: [1, 1], aniso: 4 });
  T.calendar = toTex(calendarTex(), { repeat: [1, 1], aniso: 4 });
  T.grassAlpha = toTex(grassAlpha(), { repeat: [1, 1], aniso: 4 });
  T.plankColor = toTex(plankColor(), { repeat: [2, 1], aniso: 4 });
  T.corrugated = toTex(corrugatedColor(), { repeat: [6, 2], aniso: 4 });
  T.blob = toTex(softBlob(256, 2.4), { repeat: [1, 1] });
  T.mist = toTex(mistBlob(), { repeat: [1, 1] });
  T.rainVeil = toTex(rainVeil(), { repeat: [4, 1], aniso: 2 });
  T.canopy = toTex(canopyAlpha(), { repeat: [1, 1] });
  T.treeSil = toTex(treeSilhouette(), { repeat: [1, 1], aniso: 4 });
  T.skyEquirect = toTex(skyEquirect(), { repeat: [1, 1], aniso: 1 });
  T.ripple = toTex(ripple(), { repeat: [1, 1] });
  return T;
}
