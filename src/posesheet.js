// Labelled pose sheet: each atom drawn with a peep-space grid, so a hand can be read off by eye
// and written into src/hands.js. Coordinates are the atom's own pixels (1645 x 2500), which map
// 1:1 onto the compose canvas at (0, 560).
const POSES = ['easing-1','easing-2','resting-1','resting-2','crossed_arms-1','blazer-3','pointing_finger-1','walking-1'];
const S = 0.30, COLS = 4, CW = Math.round(1645 * S), CH = Math.round(2500 * S);

async function img(text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'image/svg+xml' }));
  const i = new Image(); i.src = url; await i.decode(); return i;
}

(async () => {
  const c = document.getElementById('c'), g = c.getContext('2d');
  g.fillStyle = '#f4efe4'; g.fillRect(0, 0, c.width, c.height);
  for (let n = 0; n < POSES.length; n++) {
    const ox = (n % COLS) * CW, oy = Math.floor(n / COLS) * CH;
    const txt = await (await fetch('/assets/peeps/pose/standing/' + POSES[n] + '.svg')).text();
    const fill = await img(txt.replace(/#FFFFFF/gi, '#e8e2d4').replace(/#000000/gi, '#2a1a10'));
    g.save();
    g.translate(ox, oy);
    g.drawImage(fill, 0, 0, CW, CH);
    // grid every 100 peep units
    g.strokeStyle = 'rgba(20,60,120,0.22)'; g.lineWidth = 1;
    for (let x = 0; x <= 1645; x += 100) {
      g.beginPath(); g.moveTo(x * S, 0); g.lineTo(x * S, CH); g.stroke();
      if (x % 500 === 0) { g.fillStyle = 'rgba(20,60,120,0.75)'; g.font = '11px monospace'; g.fillText(String(x), x * S + 2, 12); }
    }
    for (let y = 0; y <= 2500; y += 100) {
      g.beginPath(); g.moveTo(0, y * S); g.lineTo(CW, y * S); g.stroke();
      if (y % 500 === 0) { g.fillStyle = 'rgba(20,60,120,0.75)'; g.font = '11px monospace'; g.fillText(String(y), 2, y * S - 2); }
    }
    g.fillStyle = '#7a1a1a'; g.font = 'bold 16px monospace';
    g.fillText(POSES[n], 6, CH - 8);
    g.strokeStyle = 'rgba(0,0,0,0.25)'; g.strokeRect(0, 0, CW, CH);
    g.restore();
  }
  window.__ready = true;
})().catch((e) => { window.__errors = [String(e && e.stack || e)]; window.__ready = true; });
