// Malayalam text has to render the same on the render machines as it does here.
// The GitHub runners ship no Malayalam font, so every glyph came out as an empty box.
// The font is bundled in assets/fonts and registered here; nothing draws text until
// document.fonts reports the faces loaded, and the page can prove it happened with
// window.__fontOK (checked in the render log, so a silent fallback cannot pass).
const FACES = [
  { weight: '400', file: 'NotoSansMalayalam-Regular.ttf' },
  { weight: '600', file: 'NotoSansMalayalam-SemiBold.ttf' },
  { weight: '700', file: 'NotoSansMalayalam-Bold.ttf' },
];

let done = null;

export function ensureMalayalamFont() {
  if (done) return done;
  done = (async () => {
    const css = FACES.map((f) => `@font-face{font-family:'ChayaMalayalam';font-style:normal;font-weight:${f.weight};src:url('/assets/fonts/${f.file}') format('truetype');font-display:block;}`).join('\n');
    const st = document.createElement('style');
    st.textContent = css;
    document.head.appendChild(st);
    const sample = '\u0d1a\u0d3e\u0d2f\u0d15\u0d4d\u0d15\u0d1f \u20b9';
    const out = {};
    for (const f of FACES) {
      try { await document.fonts.load(`${f.weight} 120px 'ChayaMalayalam'`, sample); } catch (e) { out[f.weight] = 'error: ' + e.message; }
      out[f.weight] = document.fonts.check(`${f.weight} 120px 'ChayaMalayalam'`, sample);
    }
    // Shape check: with the real font the string is not the width of a run of tofu boxes.
    const c = document.createElement('canvas'); c.width = 600; c.height = 160;
    const x = c.getContext('2d');
    const w = (fam) => { x.font = `700 120px ${fam}`; return +x.measureText(sample).width.toFixed(1); };
    const shaped = w(`'ChayaMalayalam'`);
    const tofu = w(`'NoSuchFamilyZZZ'`);
    const ok = !!(out['400'] && out['600'] && out['700']) && Math.abs(shaped - tofu) > 1;
    window.__fontOK = { loaded: out, shaped, tofu, ok };
    if (!ok) console.warn('MALAYALAM FONT NOT LOADED', JSON.stringify(window.__fontOK));
    return ok;
  })();
  return done;
}

// One place for the family stack: no system Malayalam font in the list, so a missing
// bundle shows up as boxes here too instead of hiding behind the local font.
export const ML_FONT = "'ChayaMalayalam', sans-serif";
