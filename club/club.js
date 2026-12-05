import { api } from '../js/api.js';
import { $, esc, toast } from '../js/ui.js';
import { createGame } from './game.js';
import qrcode from 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/+esm';

const lsGet = k => { try { return localStorage.getItem(k); } catch { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch { /* sin almacenamiento */ } };
const lsDel = k => { try { localStorage.removeItem(k); } catch { /* sin almacenamiento */ } };
const rid = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36)).replace(/-/g, '');
const SITE = 'https://elpretexto.github.io/';

// La tienda ya pidió mayoría de edad; si no la dio, volver al inicio.
try { const a = JSON.parse(lsGet('pz_age') || 'null'); if (!a || !a.ok || Date.now() - a.ts > 864e5) location.replace('../'); } catch { location.replace('../'); }

let dev = lsGet('pz_dev'); if (!dev || dev.length < 8) { dev = rid(); lsSet('pz_dev', dev); }
const h = new URLSearchParams(location.hash.slice(1)).get('t'); if (h && /^[0-9a-f]{32}$/.test(h)) { lsSet('pz_club', h); history.replaceState(null, '', location.pathname); }
let token = lsGet('pz_club'), est = null, card = null, offline = false, playing = false, tick = null;
const main = $('#main');

async function load() {
  const prev = JSON.stringify([est, card, offline]);
  try { est = await api.juegoEstado(dev, token); offline = false; } catch { offline = true; }
  if (token && !card) { try { card = await api.socioTarjeta(token); if (!card) { token = null; lsDel('pz_club'); } } catch { /* sin conexión */ } }
  if (prev === JSON.stringify([est, card, offline]) && main.children.length > 1) return;
  render();
}
setInterval(() => { if (!document.hidden && !playing) load(); }, 6000);

const fmt = iso => new Date(iso).toLocaleDateString('es-EC', { day: 'numeric', month: 'short' });
const mm = s => { const m = Math.floor(s / 60); return m + ':' + String(s % 60).padStart(2, '0'); };

function render() {
  if (playing) return;
  if (!est) { main.innerHTML = `<p class="c-load">${offline ? 'Sin conexión. Revisa tu internet e intenta de nuevo.' : 'Cargando…'}</p>${offline ? '<button class="c-ghost" id="rt" type="button">Reintentar</button>' : ''}`; const r = $('#rt'); if (r) r.onclick = load; return; }
  const left = Math.max(0, est.intentos.max - est.intentos.usados), me = lsGet('pz_apodo') || (est.socio && est.socio.apodo) || '';
  const can = est.activo && est.abierto && left > 0;
  main.innerHTML = `
    <section class="c-card c-hero"><small>Premio de hoy</small><div class="prize">🏆 ${esc(est.premio)}</div>
      <p>Gana quien llegue más lejos hoy. Se reinicia a las ${esc(est.cierra)}.</p>
      ${est.ganador_previo ? `<p>Último campeón: <b style="color:var(--tx)">${esc(est.ganador_previo.apodo || 'Anónimo')}</b> con ${est.ganador_previo.puntaje} m</p>` : ''}
      <button class="c-play" id="play" type="button"${est.activo ? '' : ' disabled'}>${!est.activo ? 'Juego en pausa' : est.abierto ? 'JUGAR' : `Abre a las ${esc(est.abre)}`}</button>
      <p class="c-note">${est.activo && est.abierto ? `Te quedan ${left} de ${est.intentos.max} intentos hoy${est.socio ? '' : '. Con el Club tienes más.'}` : est.activo ? `Abierto de ${esc(est.abre)} a ${esc(est.cierra)}.` : ''}</p>
      ${est.activo && (!est.abierto || left === 0) ? '<button class="c-ghost" id="prac" type="button">Jugar en modo práctica</button>' : ''}</section>
    ${premioHtml()}
    <section class="c-card"><h2>Marcador de hoy</h2><ol class="lb">${est.top.length ? est.top.map((t, i) => `<li class="${me && t.apodo === me ? 'me' : ''}"><span class="pos">${i + 1}</span><span>${esc(t.apodo || 'Anónimo')}${t.club ? ' ⭐' : ''}</span><span class="m">${t.puntaje} m</span></li>`).join('') : '<li class="empty">Aún nadie. ¡Sé el primero!</li>'}</ol><p class="c-note">Se actualiza solo. ⭐ = socio del Club.</p></section>
    ${card ? cardHtml() : formHtml()}`;
  const p = $('#play'); if (p) p.onclick = () => openGame(true);
  const pr = $('#prac'); if (pr) pr.onclick = () => openGame(false);
  bindPremio(); card ? bindCard() : bindForm();
}

// ---------- Premio ganado ----------
function premioHtml() {
  const p = est.mi_premio; if (!p) return '';
  if (p.revelado) return `<section class="c-card c-win"><h2>🎉 ¡Ganaste el premio del ${fmt(p.dia)}!</h2><b>${esc(p.texto)}</b><div class="code">${esc(p.codigo.slice(0, 4))}-${esc(p.codigo.slice(4))}</div>
    <div class="cd" id="cd">${p.club ? 'Guardado en tu tarjeta hasta el ' + fmt(p.vence) : ''}</div><p class="c-note" style="text-align:center">Muéstralo en la tienda${p.club ? '' : '. Vence en pocos minutos'}.</p></section>`;
  return `<section class="c-card c-win"><h2>🎉 ¡Ganaste el premio del ${fmt(p.dia)}!</h2><b>${esc(p.texto)}</b>
    <p class="c-note">Para reclamarlo debes estar en la tienda: al tocar el botón tienes ${mins()} minutos para mostrarlo. Si te registras en el Club, tu premio se guarda ${est.guardado_dias} días.</p><button class="c-play" id="rev" type="button" style="animation:none">Reclamar ahora (estoy en la tienda)</button></section>`;
}
const mins = () => est.caduca_min;
function bindPremio() {
  const r = $('#rev'); if (r) r.onclick = async () => { r.disabled = true; try { await api.premioRevelar(dev, token); await load(); } catch (e) { toast(e.message); r.disabled = false; } };
  clearInterval(tick); const p = est && est.mi_premio, cd = $('#cd');
  if (p && p.revelado && !p.club && p.vence && cd) { const t = () => { const s = Math.round((new Date(p.vence) - Date.now()) / 1000); if (s <= 0) { cd.textContent = 'Vencido'; clearInterval(tick); load(); } else cd.textContent = 'Vence en ' + mm(s); }; t(); tick = setInterval(t, 1000); }
}

// ---------- Registro y tarjeta ----------
function formHtml() {
  const max = new Date(); max.setFullYear(max.getFullYear() - 18);
  return `<section class="c-card"><h2>⭐ Únete al Club</h2><ul class="perks"><li>🎟️ Tu tarjeta con QR para descuentos y beneficios en el local</li><li>🎂 En tu cumpleaños: ${esc(est.regalo_cumple)}</li><li>🏆 Más intentos al día y premios guardados ${est.guardado_dias} días</li></ul>
    <form class="form" id="rf" style="margin-top:12px" novalidate><label>Celular<input class="in" name="tel" type="tel" inputmode="tel" autocomplete="tel" placeholder="0991234567" required></label>
      <label>Fecha de nacimiento<input class="in" name="nac" type="date" max="${max.toISOString().slice(0, 10)}" required></label>
      <label>Apodo para el marcador (opcional)<input class="in" name="ap" maxlength="14" autocomplete="nickname" value="${esc(lsGet('pz_apodo') || '')}"></label>
      <label class="chk"><input type="checkbox" name="ok" required><span>Acepto que El Pretexto guarde mi celular y fecha de nacimiento para el Club, mi tarjeta y promociones. Soy mayor de 18 años.</span></label>
      <p class="err" id="rerr" role="alert"></p><button class="btn" type="submit">Quiero mi tarjeta</button></form></section>`;
}
function bindForm() {
  const f = $('#rf'); if (!f) return;
  f.onsubmit = async e => {
    e.preventDefault(); const b = f.querySelector('button'), er = $('#rerr'); er.textContent = '';
    if (!f.tel.value.trim() || !f.nac.value) { er.textContent = 'Escribe tu celular y tu fecha de nacimiento.'; return; }
    if (!f.ok.checked) { er.textContent = 'Debes aceptar para continuar.'; return; }
    b.disabled = true; b.textContent = 'Creando…';
    try {
      const r = await api.socioRegistrar(f.tel.value, f.nac.value, f.ap.value, true);
      token = r.token; lsSet('pz_club', token); if (f.ap.value.trim()) lsSet('pz_apodo', f.ap.value.trim());
      card = await api.socioTarjeta(token); toast(r.nuevo ? '¡Listo! Ya eres del Club 🎉' : 'Te encontramos: aquí está tu tarjeta', { ms: 3000 }); await load();
    } catch (x) { er.textContent = x.biz ? x.message : 'Sin conexión. Intenta de nuevo.'; b.disabled = false; b.textContent = 'Quiero mi tarjeta'; }
  };
}
function drawCard(cv) {
  const q = qrcode(0, 'M'); q.addData('PZ-' + token); q.make(); const n = q.getModuleCount(), S = 8, pad = 4, qs = (n + pad * 2) * S, W = 600, H = 820, c = cv.getContext('2d');
  cv.width = W; cv.height = H;
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#2a0d12'); g.addColorStop(1, '#0A0A0C'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.strokeStyle = '#FF5257'; c.lineWidth = 4; c.strokeRect(14, 14, W - 28, H - 28);
  c.fillStyle = '#F6F1EE'; c.textAlign = 'center'; c.font = '900 40px system-ui,sans-serif'; c.fillText('CLUB EL PRETEXTO', W / 2, 150);
  c.fillStyle = '#B9B1AD'; c.font = '600 24px system-ui,sans-serif'; c.fillText('Cualquiera es bueno…', W / 2, 188);
  const x0 = (W - qs) / 2, y0 = 230; c.fillStyle = '#fff'; c.fillRect(x0, y0, qs, qs); c.fillStyle = '#000';
  for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) c.fillRect(x0 + (k + pad) * S, y0 + (r + pad) * S, S, S);
  c.fillStyle = '#F6F1EE'; c.font = '800 34px system-ui,sans-serif'; c.fillText(card.apodo || 'Socio', W / 2, y0 + qs + 56);
  c.fillStyle = '#B9B1AD'; c.font = '600 26px system-ui,sans-serif'; c.fillText('+' + card.telefono, W / 2, y0 + qs + 94);
  c.fillStyle = '#FFD36B'; c.font = '700 22px system-ui,sans-serif'; c.fillText('Muestra este QR en el local', W / 2, H - 56);
  const im = new Image(); im.onload = () => { c.save(); c.beginPath(); c.arc(W / 2, 70, 38, 0, 7); c.clip(); c.drawImage(im, W / 2 - 38, 32, 76, 76); c.restore(); }; im.src = '../icons/logo-160.png';
}
function cardHtml() {
  return `<section class="c-card tcard"><h2 style="margin:0;align-self:start">⭐ Tu tarjeta del Club</h2><canvas id="cv" width="600" height="820" aria-label="Tu tarjeta con código QR"></canvas>
    <div class="two"><button class="c-ghost" id="dl" type="button">Guardar imagen</button><button class="c-ghost" id="wa" type="button">Enviármelo por WhatsApp</button></div>
    <ul class="perks" style="width:100%">${card.regalo_disponible ? `<li class="gift">🎂 ¡Tienes tu regalo de cumpleaños! ${esc(card.regalo_texto)}. Muestra el QR en la tienda.</li>` : `<li>🎂 En tu cumpleaños: ${esc(card.regalo_texto)} (válido 3 días antes y después).</li>`}
      ${card.premios.map(p => `<li class="gift">🏆 ${esc(p.texto)} · código ${esc(p.codigo.slice(0, 4))}-${esc(p.codigo.slice(4))} · vence ${fmt(p.vence)}</li>`).join('')}
      <li>🎟️ Pide en la tienda tus descuentos de socio mostrando el QR.</li></ul>
    <button class="c-ghost" id="out" type="button" style="border-color:transparent;color:var(--tx2);font-weight:600">Salir de este celular</button></section>`;
}
function bindCard() {
  const cv = $('#cv'); if (!cv) return; drawCard(cv);
  $('#dl').onclick = () => cv.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'tarjeta-club-el-pretexto.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); });
  $('#wa').onclick = () => { const link = `${SITE}club/#t=${token}`; window.open(`https://wa.me/${card.telefono}?text=${encodeURIComponent('🍾 Tu tarjeta del Club El Pretexto. Guárdala y muéstrala en el local:\n' + link)}`, '_blank', 'noopener'); };
  $('#out').onclick = () => { if (confirm('¿Salir? Podrás recuperar tu tarjeta con tu celular y fecha de nacimiento.')) { token = null; card = null; lsDel('pz_club'); load(); } };
}

// ---------- Juego ----------
function openGame(real) {
  playing = true; clearInterval(tick);
  const root = $('#gm-root');
  root.innerHTML = `<div class="gm" role="dialog" aria-modal="true" aria-label="Corre, Pretexto"><div class="gm-top"><button class="gm-x" id="gx" type="button" aria-label="Cerrar">✕</button><b id="gl"></b><span style="width:44px"></span></div>
    <div class="gm-stage"><canvas id="gc"></canvas></div>
    <div class="gm-pad"><button id="gd" type="button">AGACHAR</button><button class="jump" id="gj" type="button">SALTAR</button></div>
    <div class="gm-hint">Toca o mantén SALTAR (más tiempo = más alto). Agáchate para pasar las tapas voladoras.</div><div class="gm-ov" id="ov"></div></div>`;
  let pid = null, game = null, bestNow = (est.top.find(t => t.apodo === lsGet('pz_apodo')) || {}).puntaje || 0, isReal = real;
  game = createGame($('#gc'), { best: bestNow, onEnd });
  const bind = (id, kind) => { const b = $(id); b.addEventListener('pointerdown', e => { e.preventDefault(); game.press(kind, true); }); ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => b.addEventListener(ev, () => game.press(kind, false))); };
  bind('#gj', 'jump'); bind('#gd', 'duck');
  $('#gx').onclick = close;
  function close() { game.destroy(); root.innerHTML = ''; playing = false; render(); load(); }
  const left = () => Math.max(0, est.intentos.max - est.intentos.usados);
  function start() {
    const ov = $('#ov'); $('#gl').textContent = isReal ? `Intentos restantes: ${left()}` : 'Modo práctica';
    const reason = !est.activo ? 'El juego está en pausa.' : !est.abierto ? `El juego está cerrado. Abre a las ${est.abre}.` : left() <= 0 ? 'Ya usaste tus intentos de hoy.' : '';
    if (isReal && reason) { isReal = false; }
    ov.innerHTML = `<h3>Corre, Pretexto</h3><p>${isReal ? 'Esquiva todo lo que puedas. Cuenta tu mejor carrera del día.' : (reason ? reason + ' Puedes practicar sin puntos.' : 'Práctica: no cuenta para el marcador.')}</p>
      ${isReal ? `<input id="ap" maxlength="14" placeholder="Tu apodo" autocomplete="nickname" value="${esc(lsGet('pz_apodo') || (est.socio && est.socio.apodo) || '')}" aria-label="Tu apodo">` : ''}
      <div class="gbtn"><button class="go" id="st" type="button">${isReal ? 'Empezar' : 'Practicar'}</button></div><p id="er" style="color:var(--red-hi)"></p>`;
    ov.hidden = false; game.idle();
    $('#st').onclick = async () => {
      const b = $('#st'); b.disabled = true;
      if (isReal) {
        const ap = $('#ap').value.trim(); b.textContent = 'Iniciando…';
        try { const r = await api.juegoIniciar(dev, token, ap); pid = r.id; lsSet('pz_apodo', ap); est.intentos.usados = est.intentos.max - r.restantes; $('#gl').textContent = `Intentos restantes: ${r.restantes}`; }
        catch (e) { $('#er').textContent = e.biz ? e.message : 'Sin conexión: puedes practicar.'; b.disabled = false; b.textContent = 'Empezar'; if (!e.biz) { isReal = false; } return; }
      }
      ov.hidden = true; game.setBest(bestNow); game.start();
    };
  }
  async function onEnd(score) {
    const ov = $('#ov'); ov.hidden = false;
    if (!isReal || pid == null) { ov.innerHTML = `<h3>¡Choque!</h3><div class="big">${score} m</div><p>Práctica: no cuenta para el marcador.</p><div class="gbtn"><button class="go" id="again" type="button">Otra vez</button><button id="cl" type="button">Cerrar</button></div>`; $('#again').onclick = start; $('#cl').onclick = close; return; }
    ov.innerHTML = `<h3>¡Choque!</h3><div class="big">${score} m</div><p>Guardando tu puntaje…</p>`;
    let res = null; try { res = await api.juegoTerminar(pid, dev, score); } catch { /* sin conexión */ }
    pid = null; if (res && res.ok) bestNow = Math.max(bestNow, res.mejor || score);
    const again = left() > 0 && est.abierto;
    ov.innerHTML = `<h3>${res && res.ok ? (res.puesto === 1 ? '🏆 ¡Vas primero!' : `Vas #${res.puesto} hoy`) : 'No se pudo guardar'}</h3><div class="big">${score} m</div>
      <p>${res && res.ok ? `Tu mejor de hoy: ${res.mejor} m` : 'Revisa tu conexión.'} · ${left()} intentos más</p>
      <div class="gbtn">${again ? '<button class="go" id="again" type="button">Otra vez</button>' : '<button class="go" id="prac2" type="button">Practicar</button>'}<button id="cl" type="button">Marcador</button></div>`;
    const a = $('#again') || $('#prac2'); a.onclick = () => { isReal = !!$('#again'); start(); }; $('#cl').onclick = close;
  }
  start();
}

load();
