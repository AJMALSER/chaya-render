const dirs = ['standing'];
const NAMES = ['blazer-1','blazer-2','blazer-3','blazer-4','crossed_arms-1','crossed_arms-2','easing-1','easing-2','pointing_finger-1','pointing_finger-2','polka_dots','resting-1','resting-2','robot_dance-1','robot_dance-2','robot_dance-3','shirt-1','shirt-2','shirt-3','shirt-4','walking-1','walking-2','walking-3'];
const cv = document.getElementById('c'), ctx = cv.getContext('2d');
ctx.fillStyle = '#3a3b42'; ctx.fillRect(0,0,1080,1920);
window.__errors = [];
async function load(n) {
  const r = await fetch(`/assets/peeps/pose/standing/${n}.svg`);
  const t = await r.text();
  const img = new Image();
  img.src = URL.createObjectURL(new Blob([t], {type:'image/svg+xml'}));
  await img.decode();
  return img;
}
(async () => {
  try {
    const cw = 1080/6, ch = cw*1.6;
    for (let i=0;i<NAMES.length;i++){
      const img = await load(NAMES[i]);
      const x=(i%6)*cw, y=Math.floor(i/6)*ch;
      ctx.drawImage(img, x, y, cw, ch);
      ctx.fillStyle='#fff'; ctx.font='13px sans-serif'; ctx.fillText(NAMES[i], x+4, y+ch-6);
    }
    window.__ready = true;
  } catch(e){ window.__errors.push(String(e)); window.__ready=true; }
})();
window.__renderFrame = () => {};
