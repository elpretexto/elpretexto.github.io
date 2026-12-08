import { api } from '../js/api.js';
import { $, esc, toast } from '../js/ui.js';
import { createGame } from './game.js';
import * as A from './art.js';
import { initSession, ageTtl } from '../js/session.js';
import qrcode from 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/+esm';

const lsGet = k => { try { return localStorage.getItem(k); } catch { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch { /* sin almacenamiento */ } };
const lsDel = k => { try { localStorage.removeItem(k); } catch { /* sin almacenamiento */ } };
const rid = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36)).replace(/-/g, '');
const SITE = 'https://elpretexto.github.io/';

// La tienda ya pidió mayoría de edad; si no la dio, volver al inicio.
try { const a = JSON.parse(lsGet('pz_age') || 'null'); if (!a || !a.ok || Date.now() - a.ts > ageTtl()) location.replace('../'); } catch { location.replace('../'); }

initSession('../');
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

const fl = (art, css, cls = 'fl') => `<span class="${cls}" style="${css}">${art}</span>`;
const SH = { bg: () => { try { document.body.insertAdjacentHTML('afterbegin', '<div class="club-bg" aria-hidden="true"></div>'); document.querySelector('.club-bg').style.backgroundImage = A.barPattern('#17171D'); } catch { /* sin fondo */ } } };
SH.bg();

function render() {
  if (playing) return;
  if (!est) { main.innerHTML = `<p class="c-load">${offline ? 'Sin conexión. Revisa tu internet e intenta de nuevo.' : 'Cargando…'}</p>${offline ? '<button class="chunk alt" id="rt" type="button">Reintentar</button>' : ''}`; const r = $('#rt'); if (r) r.onclick = load; return; }
  const left = Math.max(0, est.intentos.max - est.intentos.usados), me = lsGet('pz_apodo') || (est.socio && est.socio.apodo) || '';
  const open = est.activo && est.abierto;
  if (!card) {
    main.innerHTML = `${gateHtml()}${formHtml()}${lockedHtml()}
    <section class="stk board"><div class="rib">MARCADOR DE HOY</div>
      ${est.top.length ? `<ol class="lb">${est.top.slice(0, 3).map((t, i) => `<li class="r${i}"><span class="pos">${i === 0 ? A.crown() : i + 1}</span><span class="nm">${esc(t.apodo || 'Anónimo')}${t.club ? ' ⭐' : ''}</span><span class="m">${t.puntaje} m</span></li>`).join('')}</ol>` : `<div class="lb-empty"><img class="mc" src="../img/club/mascota-coctelera.webp" alt="" width="130" height="137"><b style="font:400 22px var(--fd)">¡Sé el primero!</b><span class="c-note">Todavía nadie ha jugado hoy.</span></div>`}
      <p class="c-note">Solo los socios del Club juegan y aparecen aquí.</p>
      <button class="chunk" data-join type="button">Unirme gratis</button></section>`;
    main.querySelectorAll('[data-join]').forEach(b => b.onclick = () => { const f = $('#rf'); f.scrollIntoView({ behavior: 'smooth', block: 'center' }); setTimeout(() => f.tel.focus({ preventScroll: true }), 500); });
    bindForm(); return;
  }
  main.innerHTML = `${installHtml()}${rayosHtml()}
    <section class="hero">
      ${fl(A.squiggle('#fff', 'width="86"'), 'left:46%;top:-4px;--r:-8deg;--dl:.3s')}${fl(A.bolt('#fff', 'width="38"'), 'right:6%;top:2px;--r:14deg;--dl:1s')}${fl(A.worm('#0A0A0C', 'width="34"'), 'left:2%;top:176px;--r:10deg;--dl:.6s')}
      ${fl(A.spark('#fff', 'width="22"'), 'left:40%;top:150px;--dl:.2s', 'tw')}${fl(A.spark('#fff', 'width="16"'), 'right:44%;top:60px;--dl:1.1s', 'tw')}${fl(A.spark('#E2CFC8', 'width="14"'), 'left:8%;top:120px;--dl:.7s', 'tw')}
      <h1 class="hero-t">Club<span>Pretexto</span></h1><p class="hero-s">JUEGA · GANA · BRINDA</p>
      <div class="hero-photo mc"><img src="../img/club/mascota-jarra.webp" alt="" width="300" height="386"></div>
      <div class="hero-mascot mc"><img src="../img/club/mascota-vaso.webp" alt="" width="300" height="386"></div>
      <div class="hero-badge"><small>Juega de</small><b>${esc(est.abre)}</b><small>a ${esc(est.cierra)}</small></div>
    </section>
    <section class="stk prize"><div class="rib">PREMIO DE HOY</div>
      
      <div class="prize-t">${esc(est.premio)}</div>
      <p>Gana quien llegue más lejos hoy. El marcador se reinicia a las ${esc(est.cierra)}.</p>
      ${est.ganador_previo ? `<span class="champ">👑 Último campeón: <b>${esc(est.ganador_previo.apodo || 'Anónimo')}</b> · ${est.ganador_previo.puntaje} m</span>` : ''}
      <button class="chunk${open && left > 0 ? ' play' : ''}" id="play" type="button"${est.activo ? '' : ' disabled'}>${!est.activo ? 'Juego en pausa' : est.abierto ? '¡Jugar!' : `Abre a las ${esc(est.abre)}`}</button>
      ${est.activo ? `<div class="pips" aria-label="Intentos">${Array.from({ length: est.intentos.max }, (_, i) => `<i class="${i < left ? 'on' : ''}"></i>`).join('')}</div><p class="pips-l">${open ? `Te quedan ${left} de ${est.intentos.max} intentos hoy${est.socio ? '' : '. ¡Con el Club tienes más!'}` : `Abierto de ${esc(est.abre)} a ${esc(est.cierra)}`}</p>` : ''}
      ${est.activo && (!open || left === 0) ? '<button class="chunk alt" id="prac" type="button" style="margin-top:12px">Jugar de práctica</button>' : ''}</section>
    ${premioHtml()}
    <section class="stk board"><div class="rib">MARCADOR DE HOY</div>
      ${est.top.length ? `<ol class="lb">${est.top.map((t, i) => `<li class="r${i}${me && t.apodo === me ? ' me' : ''}"><span class="pos">${i === 0 ? A.crown() : i + 1}</span><span class="nm">${esc(t.apodo || 'Anónimo')}${t.club ? ' ⭐' : ''}</span><span class="m">${t.puntaje} m</span></li>`).join('')}</ol>`
      : `<div class="lb-empty"><img class="mc" src="../img/club/mascota-coctelera.webp" alt="" width="130" height="137"><b style="font:400 22px var(--fd)">¡Sé el primero!</b><span class="c-note">Todavía nadie ha jugado hoy.</span></div>`}
      <p class="c-note">Se actualiza solo · ⭐ socio del Club</p></section>
    ${cardHtml()}`;
  const p = $('#play'); if (p) p.onclick = () => openGame(true);
  const pr = $('#prac'); if (pr) pr.onclick = () => openGame(false);
  bindPremio(); bindCard(); bindInstall(); bindRayos();
}

// ---------- Premio ganado ----------
function premioHtml() {
  const p = est.mi_premio; if (!p) return '';
  const head = `<div class="rib">🎉 ¡GANASTE!</div><span class="prize-m mc" style="right:-6px;top:-86px;width:64px"><img src="../img/club/mascota-botella.webp" alt="" width="128" height="198"></span>`;
  if (p.revelado) return `<section class="stk win">${head}<div class="big">${esc(p.texto)}</div><div class="code">${esc(p.codigo.slice(0, 4))}-${esc(p.codigo.slice(4))}</div>
    <div class="cd" id="cd">${p.club ? 'Guardado en tu tarjeta hasta el ' + fmt(p.vence) : ''}</div><p class="c-note" style="text-align:center">Muéstralo en la tienda${p.club ? '' : '. Vence en pocos minutos'}.</p></section>`;
  return `<section class="stk win">${head}<div class="big">${esc(p.texto)}</div>
    <p class="c-note" style="text-align:center">Ganaste el ${fmt(p.dia)}. Para reclamarlo debes estar en la tienda: al tocar el botón tienes ${mins()} minutos para mostrarlo. Si te registras en el Club, tu premio se guarda ${est.guardado_dias} días.</p><button class="chunk" id="rev" type="button">Reclamar (estoy en la tienda)</button></section>`;
}
const mins = () => est.caduca_min;
function bindPremio() {
  const r = $('#rev'); if (r) r.onclick = async () => { r.disabled = true; try { await api.premioRevelar(dev, token); await load(); } catch (e) { toast(e.message); r.disabled = false; } };
  clearInterval(tick); const p = est && est.mi_premio, cd = $('#cd');
  if (p && p.revelado && !p.club && p.vence && cd) { const t = () => { const s = Math.round((new Date(p.vence) - Date.now()) / 1000); if (s <= 0) { cd.textContent = 'Vencido'; clearInterval(tick); load(); } else cd.textContent = 'Vence en ' + mm(s); }; t(); tick = setInterval(t, 1000); }
}


// ---------- Pantalla para quien aún no es socio ----------
function gateHtml() {
  return `<section class="gate">
    ${fl(A.bolt('#fff', 'width="34"'), 'right:8%;top:10px;--r:14deg;--dl:.5s')}${fl(A.squiggle('#fff', 'width="70"'), 'left:6%;top:6px;--r:-8deg;--dl:.2s')}${fl(A.spark('#fff', 'width="20"'), 'left:44%;top:210px;--dl:.9s', 'tw')}
    <span class="g-kick">Club Pretexto · 100% gratis</span>
    <h1 class="g-t">Entra al club y <span>desbloquea todo</span></h1>
    <ul class="g-l"><li><i>🎮</i>Juegos</li><li><i>⚡</i>Premios instantáneos</li><li><i>🏷️</i>Descuentos relámpago</li><li><i>🎂</i>Regalo de cumpleaños</li></ul>
    <p class="g-s">Todo eso y más, solo por unirte. <b>Unirte es gratis</b> y tarda 30 segundos.</p>
    <button class="chunk g-cta" data-join type="button">Quiero unirme gratis</button>
    <img class="g-m1 mc" src="../img/club/mascota-jarra.webp" alt="" width="300" height="386"><img class="g-m2 mc" src="../img/club/mascota-vaso.webp" alt="" width="300" height="386">
  </section>`;
}
const lockI = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/></svg>';
function lockedHtml() {
  const t = (img, h, p) => `<button class="lk" data-join type="button"><span class="lk-i"><img src="../img/club/${img}.webp" alt=""></span><b>${h}</b><small>${p}</small><span class="lk-c">${lockI} Solo socios</span></button>`;
  return `<section class="stk lock"><div class="rib">LO QUE TE ESPERA</div>
    <div class="lk-g">${t('obs-limon', 'Juega y gana', 'Corre, esquiva y dispara. Cada día hay un campeón.')}${t('mascota-botella', 'Premios al instante', `Hoy: <b>${esc(est.premio)}</b>`)}${t('obs-chile', 'Descuentos relámpago', 'Ofertas que duran poco, solo para socios.')}${t('mascota-coctelera', 'Regalo de cumpleaños', esc(est.regalo_cumple))}</div></section>`;
}


// ---------- Descuentos relámpago (solo socios) ----------
const rt = { t: null };
function rayosHtml() {
  const l = (est.relampagos || []).filter(r => new Date(r.hasta) > Date.now()); if (!l.length) return '';
  return `<section class="rayos"><div class="rib">⚡ DESCUENTO RELÁMPAGO</div>${l.map(r => `<div class="ray"><div><b>${esc(r.titulo)}</b>${r.detalle ? `<small>${esc(r.detalle)}</small>` : ''}<small class="ray-h">Muestra tu QR en el local</small></div><span class="ray-t" data-hasta="${esc(r.hasta)}">--:--</span></div>`).join('')}</section>`;
}
function bindRayos() {
  clearInterval(rt.t); const els = [...main.querySelectorAll('[data-hasta]')]; if (!els.length) return;
  const f = () => { let gone = false; els.forEach(e => { const sec = Math.round((new Date(e.dataset.hasta) - Date.now()) / 1000); if (sec <= 0) { gone = true; return; } const h = Math.floor(sec / 3600); e.textContent = h ? `${h}h ${String(Math.floor(sec % 3600 / 60)).padStart(2, '0')}m` : mm(sec); }); if (gone) { clearInterval(rt.t); load(); } };
  f(); rt.t = setInterval(f, 1000);
}

// ---------- Instalar la app (para no volver a entrar) ----------
let deferred = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; if (card) render(); });
addEventListener('appinstalled', () => { deferred = null; lsSet('pz_installed', '1'); if (card) render(); });
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function installHtml() {
  if (!card || standalone() || lsGet('pz_installed') || Date.now() < +(lsGet('pz_inst_no') || 0)) return '';
  const body = deferred ? '<button class="chunk" id="inst" type="button">Instalar la app</button>'
    : isIOS() ? '<ol class="inst-s"><li>Toca <b>Compartir</b> <span aria-hidden="true">⬆️</span> en Safari</li><li>Elige <b>Añadir a pantalla de inicio</b></li></ol>'
    : '<ol class="inst-s"><li>Abre el menú <b>⋮</b> del navegador</li><li>Elige <b>Instalar app</b> o <b>Añadir a pantalla de inicio</b></li></ol>';
  return `<section class="inst"><div class="inst-h"><img src="../icons/logo-160.png" alt="" width="52" height="52"><div><b>Instala la app de El Pretexto</b><small>Así tu tarjeta y tu sesión quedan guardadas y no vuelves a entrar.</small></div></div>${body}<button class="linkbtn" id="instno" type="button">Ahora no</button></section>`;
}
function bindInstall() {
  const b = $('#inst'); if (b) b.onclick = async () => { if (!deferred) return; deferred.prompt(); try { await deferred.userChoice; } catch { /* nada */ } deferred = null; render(); };
  const n = $('#instno'); if (n) n.onclick = () => { lsSet('pz_inst_no', String(Date.now() + 3 * 864e5)); render(); };
}

// ---------- Registro y tarjeta ----------
const perk = (ico, txt, cls = '') => `<li class="${cls}"><span class="ic">${ico}</span><span>${txt}</span></li>`;
function formHtml() {
  const max = new Date(); max.setFullYear(max.getFullYear() - 18);
  return `<section class="stk join"><div class="j-h"><h2>Crea tu tarjeta gratis</h2><p>¿Ya eres socio? Escribe los mismos datos y recuperas tu tarjeta.</p></div>
    <ul class="perks">${perk(A.icoTicket(), 'Tu <b>tarjeta con QR</b> para descuentos y beneficios en el local')}${perk(A.icoCake(), `En tu cumpleaños: <b>${esc(est.regalo_cumple)}</b>`)}${perk(A.icoCup(), `<b>Más intentos</b> al día y premios guardados ${est.guardado_dias} días`)}</ul>
    <form class="form" id="rf" novalidate><label>Celular<input class="in" name="tel" type="tel" inputmode="tel" autocomplete="tel" placeholder="0991234567" required></label>
      <label>Fecha de nacimiento<input class="in" name="nac" type="date" max="${max.toISOString().slice(0, 10)}" required></label>
      <label>Apodo para el marcador (opcional)<input class="in" name="ap" maxlength="14" autocomplete="nickname" value="${esc(lsGet('pz_apodo') || '')}"></label>
      <label class="chk"><input type="checkbox" name="ok" required><span>Acepto que El Pretexto guarde mi celular y fecha de nacimiento para el Club, mi tarjeta y promociones. Soy mayor de 18 años.</span></label>
      <p class="err" id="rerr" role="alert"></p><button class="chunk" type="submit" style="margin-top:0">Unirme al Club</button></form></section>`;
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
    } catch (x) { er.textContent = x.biz ? x.message : 'Sin conexión. Intenta de nuevo.'; b.disabled = false; b.textContent = 'Unirme al Club'; }
  };
}
const dataUrl = async url => { const b = await (await fetch(url)).blob(); return new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); }); };
let assets = null;
const CW = 600, CH = 920, FONT = "Impact,'Arial Black','Arial Rounded MT Bold',sans-serif";
async function drawCard(cv) {
  if (!assets) assets = { logo: await dataUrl('../icons/logo-160.png'), photo: await dataUrl('../img/club/mascota-coctelera.webp'), mascot: await dataUrl('../img/club/mascota-jarra.webp') };
  const q = qrcode(0, 'M'); q.addData('PZ-' + token); q.make(); const n = q.getModuleCount(), S = 8, pad = 4, qs = (n + pad * 2) * S, x0 = (CW - qs) / 2, y0 = 250;
  let d = ''; for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) d += `M${x0 + (k + pad) * S} ${y0 + (r + pad) * S}h${S}v${S}h-${S}z`;
  const ink = A.INK, nm = esc((card.apodo || 'Socio').toUpperCase());
  const T = (t, y, sz, fill, sw = 10) => `<text x="${CW / 2}" y="${y}" text-anchor="middle" font-family="${FONT}" font-size="${sz}" fill="${fill}" stroke="${ink}" stroke-width="${sw}" stroke-linejoin="round" paint-order="stroke" letter-spacing="2">${t}</text>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${CW}" height="${CH}" viewBox="0 0 ${CW} ${CH}">
    <rect width="${CW}" height="${CH}" fill="${ink}"/><rect x="10" y="10" width="${CW - 20}" height="${CH - 20}" rx="44" fill="#D4141C"/>
    <path d="M10 640Q150 590 300 640T590 620V${CH - 54}Q590 ${CH - 10} 546 ${CH - 10}H54Q10 ${CH - 10} 10 ${CH - 54}Z" fill="#A50D14" opacity=".55"/>
    ${A.squiggle('#fff', 'x="420" y="26" width="120" height="42"')}${A.bolt('#fff', 'x="40" y="40" width="48" height="58"')}${A.spark('#fff', 'x="96" y="200" width="30" height="30"')}${A.spark('#E2CFC8', 'x="500" y="216" width="22" height="22"')}${A.worm('#0A0A0C', 'x="540" y="300" width="36" height="64"')}
    ${T('CLUB', 112, 92, '#fff', 14)}${T('PRETEXTO', 184, 70, '#fff', 12)}
    <rect x="${x0 + 8}" y="${y0 + 10}" width="${qs}" height="${qs}" rx="28" fill="${ink}"/><rect x="${x0}" y="${y0}" width="${qs}" height="${qs}" rx="28" fill="#fff" stroke="${ink}" stroke-width="7"/><path d="${d}" fill="${ink}"/>
    ${T(nm.length > 12 ? nm.slice(0, 12) : nm, y0 + qs + 78, 56, '#fff', 12)}
    <text x="${CW / 2}" y="${y0 + qs + 124}" text-anchor="middle" font-family="${FONT}" font-size="30" fill="#fff" stroke="${ink}" stroke-width="7" paint-order="stroke" letter-spacing="3">+${esc(card.telefono)}</text>
    <image href="${assets.mascot}" xlink:href="${assets.mascot}" x="8" y="650" width="190" height="234" preserveAspectRatio="xMidYMid meet"/>
    <image href="${assets.photo}" xlink:href="${assets.photo}" x="380" y="650" width="190" height="234" preserveAspectRatio="xMidYMid meet"/>
    ${T('MUESTRA ESTE QR EN EL LOCAL', CH - 30, 24, '#fff', 8)}</svg>`;
  const full = svg.replace('</svg>', `<circle cx="508" cy="76" r="50" fill="#fff" stroke="${ink}" stroke-width="7"/><clipPath id="lg"><circle cx="508" cy="76" r="44"/></clipPath><image href="${assets.logo}" xlink:href="${assets.logo}" x="464" y="32" width="88" height="88" clip-path="url(#lg)"/></svg>`);
  const img = new Image(); img.onload = () => { cv.width = CW; cv.height = CH; cv.getContext('2d').drawImage(img, 0, 0, CW, CH); }; img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(full);
}
function cardHtml() {
  return `<section class="stk mem"><div class="rib">TU TARJETA</div><canvas id="cv" width="${CW}" height="${CH}" aria-label="Tu tarjeta del Club con código QR"></canvas>
    <div class="two"><button class="chunk alt" id="dl" type="button" style="margin-top:0">Guardar</button><button class="chunk alt" id="wa" type="button" style="margin-top:0">WhatsApp</button></div>
    <ul class="perks">${card.regalo_disponible ? perk(A.icoCake(), `¡Tienes tu regalo de cumpleaños! <b>${esc(card.regalo_texto)}</b>. Muestra el QR en la tienda.`, 'gift') : perk(A.icoCake(), `En tu cumpleaños: <b>${esc(card.regalo_texto)}</b> (válido 3 días antes y después).`)}
      ${card.premios.map(p => perk(A.icoCup(), `<b>${esc(p.texto)}</b> · código ${esc(p.codigo.slice(0, 4))}-${esc(p.codigo.slice(4))} · vence ${fmt(p.vence)}`, 'gift')).join('')}
      ${perk(A.icoTicket(), 'Pide en la tienda tus <b>descuentos de socio</b> mostrando el QR.')}</ul>
    <button class="linkbtn" id="out" type="button">Salir de este celular</button></section>`;
}
function bindCard() {
  const cv = $('#cv'); if (!cv) return; drawCard(cv).catch(() => {});
  $('#dl').onclick = () => cv.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'tarjeta-club-el-pretexto.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); });
  $('#wa').onclick = () => { const link = `${SITE}club/#t=${token}`; window.open(`https://wa.me/${card.telefono}?text=${encodeURIComponent('🍾 Tu tarjeta del Club El Pretexto. Guárdala y muéstrala en el local:\n' + link)}`, '_blank', 'noopener'); };
  $('#out').onclick = () => { if (confirm('¿Salir? Podrás recuperar tu tarjeta con tu celular y fecha de nacimiento.')) { token = null; card = null; lsDel('pz_club'); load(); } };
}

// ---------- Juego ----------
function confetti(el) {
  const cols = ['#D4141C', '#FF2D37', '#0A0A0C', '#E2CFC8', '#fff'];
  for (let i = 0; i < 36; i++) { const c = document.createElement('i'); c.className = 'cf'; c.style.cssText = `left:${Math.random() * 100}%;background:${cols[i % 5]};--dx:${(Math.random() - .5) * 120}px;--rt:${Math.random() * 720}deg;animation-delay:${Math.random() * .5}s;border:1.5px solid #0A0A0C`; el.appendChild(c); }
}
function openGame(real) {
  if (!card) return; // solo socios
  playing = true; clearInterval(tick);
  const root = $('#gm-root');
  root.innerHTML = `<div class="gm" role="dialog" aria-modal="true" aria-label="Corre, Pretexto"><div class="gm-top"><button class="gm-x" id="gx" type="button" aria-label="Cerrar">✕</button><b id="gl"></b><span style="width:44px"></span></div>
    <div class="gm-main"><div class="gm-stage"><canvas id="gc"></canvas></div>
    <div class="gm-pad"><button id="gd" type="button"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 9l7 7 7-7"/><path d="M5 17h14"/></svg><span>AGACHAR</span></button><button class="shoot" id="gs" type="button"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="12" r="4" fill="currentColor"/><path d="M15 12h6M18 9l3 3-3 3"/></svg><span>DISPARAR</span></button><button class="jump" id="gj" type="button"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 15l7-7 7 7"/><path d="M5 7h14"/></svg><span>SALTAR</span></button></div>
    <div class="gm-hint">Usa los 3 botones de abajo · el tiro se recarga solo</div><div class="gm-ov" id="ov"></div></div></div>`;
  let pid = null, game = null, bestNow = (est.top.find(t => t.apodo === lsGet('pz_apodo')) || {}).puntaje || 0, isReal = real;
  game = createGame($('#gc'), { best: bestNow, onEnd });
  const bind = (id, kind) => { const b = $(id); b.addEventListener('pointerdown', e => { e.preventDefault(); game.press(kind, true); }); ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => b.addEventListener(ev, () => game.press(kind, false))); };
  bind('#gj', 'jump'); bind('#gd', 'duck'); bind('#gs', 'shoot');
  $('#gx').onclick = close;
  function close() { game.destroy(); root.innerHTML = ''; playing = false; render(); load(); }
  const left = () => Math.max(0, est.intentos.max - est.intentos.usados);
  function start() {
    const ov = $('#ov'); $('#gl').textContent = isReal ? `Intentos restantes: ${left()}` : 'Modo práctica';
    const reason = !est.activo ? 'El juego está en pausa.' : !est.abierto ? `El juego está cerrado. Abre a las ${est.abre}.` : left() <= 0 ? 'Ya usaste tus intentos de hoy.' : '';
    if (isReal && reason) { isReal = false; }
    ov.innerHTML = `<span class="gm-m mc"><img src="../img/club/mascota-jarra.webp" alt="" width="120"></span><h3>Corre, Pretexto</h3><p class="rs-n">${isReal ? 'Cuenta tu mejor carrera del día.' : (reason ? reason + ' Puedes practicar sin puntos.' : 'Práctica: no cuenta para el marcador.')}</p>
      <ul class="lg"><li><i><img src="../img/club/obs-tapa.webp" alt=""></i><span><b>Tapa voladora</b>Agáchate o dispara</span></li><li><i><img src="../img/club/obs-caja.webp" alt=""></i><span><b>Cajas y hielo</b>Salta o dispara</span></li><li><i><img src="../img/club/obs-limon.webp" alt=""></i><span><b>Limón volador</b>Dispara</span></li><li><i><img src="../img/club/obs-pina.webp" alt=""></i><span><b>Piña gigante</b>2 disparos</span></li></ul>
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
    if (!isReal || pid == null) { ov.innerHTML = `<span class="gm-m mc"><img src="../img/club/mascota-vaso.webp" alt="" width="84"></span><div class="rs-k">Práctica</div><div class="big">${score}<small>m</small></div><p class="rs-n">No cuenta para el marcador.</p><div class="gbtn"><button class="go" id="again" type="button">Otra vez</button><button id="cl" type="button">Cerrar</button></div>`; $('#again').onclick = start; $('#cl').onclick = close; return; }
    ov.innerHTML = `<div class="rs-k">¡Choque!</div><div class="big">${score}<small>m</small></div><p class="rs-n">Guardando tu puntaje…</p>`;
    let res = null; try { res = await api.juegoTerminar(pid, dev, score); } catch { /* sin conexión */ }
    pid = null; if (res && res.ok) bestNow = Math.max(bestNow, res.mejor || score);
    const again = left() > 0 && est.abierto;
    const first = res && res.ok && res.puesto === 1, n = left();
    ov.innerHTML = `<span class="gm-m mc"><img src="../img/club/${first ? 'mascota-jarra' : 'mascota-coctelera'}.webp" alt="" width="84"></span>
      <div class="rs-k${first ? ' top' : ''}">${res && res.ok ? (first ? '¡Vas primero!' : `Vas #${res.puesto} hoy`) : 'No se pudo guardar'}</div>
      <div class="big">${score}<small>m</small></div>
      <div class="rs-st"><div><small>Tu mejor de hoy</small><b>${res && res.ok ? res.mejor + ' m' : '—'}</b></div><div><small>Te quedan</small><b>${n} ${n === 1 ? 'intento' : 'intentos'}</b></div></div>
      ${res && res.ok ? '' : '<p class="rs-n">Revisa tu conexión.</p>'}
      <div class="gbtn">${again ? '<button class="go" id="again" type="button">Otra vez</button>' : '<button class="go" id="prac2" type="button">Practicar</button>'}<button id="cl" type="button">Marcador</button></div>`;
    if (res && res.ok && res.puesto === 1) confetti(ov);
    const a = $('#again') || $('#prac2'); a.onclick = () => { isReal = !!$('#again'); start(); }; $('#cl').onclick = close;
  }
  start();
}

load();
