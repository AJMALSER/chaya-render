// Measure the drawn hand positions of each pose atom, so a prop can be placed in a hand.
// The fill path is the silhouette; the ink path is the linework (and any dark garment baked
// into the art), so only the fill is rasterised here.
const POSES = ['blazer-3','blazer-4','crossed_arms-1','crossed_arms-2','easing-1','easing-2',
  'pointing_finger-1','pointing_finger-2','resting-1','resting-2','shirt-3','shirt-4',
  'walking-1','walking-2','walking-3','polka_dots','robot_dance-1','robot_dance-2'];

async function svgImg(text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'image/svg+xml' }));
  const img = new Image();
  img.src = url;
  await img.decode();
  return img;
}

function profile(data, W, H) {
  const rows = [];
  for (let y = 0; y < H; y++) {
    let lo = -1, hi = -1;
    for (let x = 0; x < W; x++) {
      if (data[(y * W + x) * 4 + 3] > 128) { if (lo < 0) lo = x; hi = x; }
    }
    rows.push(lo < 0 ? null : [lo, hi]);
  }
  return rows;
}

(async () => {
  const c = document.getElementById('c'), g = c.getContext('2d', { willReadFrequently: true });
  const out = {};
  for (const name of POSES) {
    const txt = await (await fetch('/assets/peeps/pose/standing/' + name + '.svg')).text();
    const img = await svgImg(txt.replace(/#FFFFFF/gi, '#ffffff').replace(/#000000/gi, 'none'));
    const W = c.width, H = c.height;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, W, H);
    g.drawImage(img, 0, 0, img.naturalWidth, img.naturalHeight);
    const px = g.getImageData(0, 0, W, H).data;
    const rows = profile(px, W, H);
    let top = -1, bot = -1;
    rows.forEach((r, y) => { if (r) { if (top < 0) top = y; bot = y; } });
    if (top < 0) { out[name] = { error: 'empty' }; continue; }
    const h = bot - top;
    // arms: the outer edge of the silhouette, below the chest and above the knee
    const y0 = Math.round(top + h * 0.55), y1 = Math.round(top + h * 0.85);
    let lBest = null, rBest = null;
    for (let y = y0; y <= y1; y++) {
      const r = rows[y]; if (!r) continue;
      if (!lBest || r[0] < lBest.x) lBest = { x: r[0], y };
      if (!rBest || r[1] > rBest.x) rBest = { x: r[1], y };
    }
    // width profile every 5% of the figure, to sanity-check the picks by eye
    const prof = [];
    for (let i = 0; i <= 20; i++) {
      const y = Math.round(top + (h * i) / 20); const r = rows[y];
      prof.push(r ? [y, r[0], r[1], r[1] - r[0]] : [y, 0, 0, 0]);
    }
    out[name] = { nat: [img.naturalWidth, img.naturalHeight], top, bot, h, handL: lBest, handR: rBest, prof };
  }
  window.__result = out;
  window.__ready = true;
})().catch((e) => { window.__errors = [String(e && e.stack || e)]; window.__ready = true; });
