// Temporada navideña: del 20 de nov al 6 de ene (o forzar con ?navidad=1 / ?navidad=0).
const q = new URLSearchParams(location.search).get('navidad');
const d = new Date(), m = d.getMonth(), day = d.getDate();
const season = (m === 10 && day >= 20) || m === 11 || (m === 0 && day <= 6);
if (q === '1' || (q !== '0' && season)) {
  const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'css/navidad.css'; document.head.appendChild(css);
  const cols = ['#FF5257', '#FFD36B', '#43D98B', '#6FB8FF'];
  const L = document.createElement('div'); L.className = 'xm-lights'; L.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 16; i++) { const b = document.createElement('i'); b.style.setProperty('--c', cols[i % 4]); b.style.setProperty('--d', (i % 4) * .45 + 's'); L.appendChild(b); }
  const S = document.createElement('div'); S.className = 'xm-snow'; S.setAttribute('aria-hidden', 'true');
  const n = innerWidth < 500 ? 24 : 40;
  for (let i = 0; i < n; i++) {
    const f = document.createElement('b'), r = Math.random;
    f.style.cssText = `--x:${(r() * 100).toFixed(1)}%;--s:${(2 + r() * 3).toFixed(1)}px;--o:${(.35 + r() * .5).toFixed(2)};--t:${(9 + r() * 9).toFixed(1)}s;--d:-${(r() * 18).toFixed(1)}s;--w:${(r() * 60 - 30).toFixed(0)}px`;
    S.appendChild(f);
  }
  document.body.append(L, S);
}
