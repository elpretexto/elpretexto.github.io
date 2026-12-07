import * as S from './state.js';
import { icon } from './icons.js';
import { $, esc, vibrate, tick, toast } from './ui.js';
import { api } from './api.js';

const LEGAL = 'Venta exclusiva a mayores de 18 años. Se verificará la cédula en la entrega.';
let f, step, errs, root, done;

export function openCheckout() {
  const c = S.rd(S.K.cust, {});
  const cfg = S.store.cfg;
  f = { mode: c.mode || 'entrega', zone: c.zone || cfg.zones[0]?.id, address: c.address || '', geo: '', name: c.name || '', phone: c.phone || '', pay: ['transferencia', 'deuna', 'link'].includes(c.pay) ? c.pay : 'deuna', cashWith: '' };
  step = 1; errs = {}; done = null;
  root = $('#checkout-root');
  root.innerHTML = `<div class="panel" role="dialog" aria-modal="true" aria-label="Tu pedido">
    <div class="p-head"><button class="x" type="button" id="p-back" aria-label="Volver"></button><h2 id="p-title"></h2><span class="st" id="p-step"></span></div>
    <div class="p-body" id="p-body"></div><div class="p-foot" id="p-foot"></div></div>`;
  const p = $('.panel', root);
  $('#p-body').addEventListener('click', onClick);
  $('#p-body').addEventListener('input', onInput);
  $('#p-back').onclick = back;
  paint();
  requestAnimationFrame(() => p.classList.add('open'));
}

function close() {
  const p = $('.panel', root); if (!p) return;
  p.classList.remove('open'); setTimeout(() => { root.innerHTML = ''; }, 190);
}
function back() { if (done) return close(); if (step === 2) { step = 1; paint(); } else close(); }

const fee = () => f.mode === 'entrega' ? (S.store.cfg.zones.find(z => z.id === f.zone)?.cost || 0) : 0;
const total = () => S.subtotal() + fee();

function linesHtml(lines, editable = true) {
  return lines.map(l => `<div class="line" data-id="${l.p.id}"><div class="nm">${esc(l.p.short)}<small>${esc(l.p.size)} · ${S.money(l.p.price)}</small></div>
    ${editable ? `<div class="step sm"><button type="button" data-act="sub" aria-label="Quitar uno de ${esc(l.p.short)}">${icon('minus', 18, 2.4)}</button><output>${l.q}</output><button type="button" data-act="add" aria-label="Agregar uno de ${esc(l.p.short)}">${icon('plus', 18, 2.4)}</button></div>` : `<span>×${l.q}</span>`}
    <div class="lp">${S.money(l.p.price * l.q)}</div></div>`).join('');
}
const qrCard = (tag, color, img, alt, body) => `<div class="qrbox" style="--qc:${color}"><div class="qrtag">${tag}</div>${img ? `<img src="${esc(img)}" alt="${esc(alt)}" width="220" height="220" loading="lazy">` : ''}<p>${body}</p></div>`;
const bankQr = () => { const b = S.store.cfg.bank || {}; return b.qr ? qrCard(esc(b.qrBanco || 'Transferencia'), '#0B6B3A', b.qr, 'QR de transferencia ' + (b.qrBanco || ''), `Solo para clientes de <b>${esc(b.qrBanco || 'este banco')}</b>. Escanea desde la app de tu banco.`) : ''; };
const deunaHtml = () => { const d = S.store.cfg.deuna || {}; return qrCard('De Una', '#4B2E5E', d.qr, 'QR de De Una para pagar a ' + (d.nombre || 'El Pretexto'), `Abre tu app <b>De Una</b>${d.qr ? ', escanea este QR' : ' y escanea el QR que te enviamos por WhatsApp al confirmar'} y paga <b>${S.money(total())}</b>${d.nombre ? ` a <b>${esc(d.nombre)}</b>` : ''}. Envía el comprobante por WhatsApp.${d.link ? ` <a href="${esc(d.link)}" target="_blank" rel="noopener">Abrir pago en De Una</a>` : ''}`); };
const totalsHtml = () => `<div class="card"><div class="tot"><span>Subtotal</span><span>${S.money(S.subtotal())}</span></div>
  <div class="tot"><span>${f.mode === 'entrega' ? 'Envío' : 'Retiro en local'}</span><span>${f.mode === 'entrega' ? S.money(fee()) : 'Gratis'}</span></div>
  <div class="tot big"><span>Total</span><span>${S.money(total())}</span></div></div>`;

function paint() {
  const cfg = S.store.cfg;
  $('#p-title').textContent = done ? 'Listo' : step === 1 ? 'Tu pedido' : 'Pago';
  $('#p-step').textContent = done ? '' : `${step}/2`;
  $('#p-back').innerHTML = icon(done ? 'close' : 'chev', 24);
  const body = $('#p-body'), foot = $('#p-foot');
  if (done) return paintDone(body, foot);

  if (step === 1) {
    const all = S.lines(), main = all.filter(l => !l.p.addon), add = all.filter(l => l.p.addon);
    if (!main.length && !add.length) { close(); return; }
    const cig = S.store.prods.filter(p => p.addon && !S.isOut(p));
    body.innerHTML = `
      <div class="card"><h3>Resumen</h3>${linesHtml(main)}${add.length ? linesHtml(add) : ''}</div>
      <div class="seg" role="group" aria-label="Entrega o retiro">
        <button type="button" data-mode="entrega" aria-pressed="${f.mode === 'entrega'}">${icon('scooter', 24)}<span>Entrega<small>~${cfg.etaMin} min</small></span></button>
        <button type="button" data-mode="retiro" aria-pressed="${f.mode === 'retiro'}">${icon('store', 24)}<span>Retiro<small>~${cfg.pickupMin || 15} min</small></span></button>
      </div>
      ${f.mode === 'entrega' ? `<div class="card" style="display:flex;flex-direction:column;gap:10px">
        <label class="f">Sector<select class="in" name="zone">${cfg.zones.map(z => `<option value="${z.id}"${z.id === f.zone ? ' selected' : ''}>${esc(z.name)} · ${S.money(z.cost)}</option>`).join('')}</select></label>
        <label class="f">Dirección o referencia<input class="in${errs.address ? ' bad' : ''}" name="address" autocomplete="street-address" placeholder="Calle principal, número, referencia" value="${esc(f.address)}"></label>
        <button type="button" class="loc${f.geo ? ' ok' : ''}" data-act="map">${icon(f.geo ? 'check' : 'pin', 20)}${f.geo ? 'Ubicación marcada · cambiar' : 'Marcar mi ubicación en el mapa'}</button>
        <p class="hint">${f.geo ? 'Revisa que el pin esté en tu puerta o casa.' : 'Con el pin en el mapa llegamos más rápido. También escribe una referencia.'}</p></div>` : `<div class="legal" style="background:var(--surface);border-color:var(--line);color:var(--tx2)">Retira en El Pretexto, Ambato. Te avisamos por WhatsApp cuando esté listo.</div>`}
      <div class="card row2">
        <label class="f">Nombre<input class="in${errs.name ? ' bad' : ''}" name="name" autocomplete="name" placeholder="Tu nombre" value="${esc(f.name)}"></label>
        <label class="f">Teléfono<input class="in${errs.phone ? ' bad' : ''}" name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="09XXXXXXXX" value="${esc(f.phone)}"></label>
      </div>
      ${cfg.venderCigarrillos && cig.length ? `<details class="card cig"${add.length ? ' open' : ''}><summary>¿Agregar cigarrillos?</summary>
        ${cig.map(p => `<div class="line" data-id="${p.id}"><div class="nm">${esc(p.name)}<small>${esc(p.size)} · ${S.money(p.price)}</small></div><div class="step sm"><button type="button" data-act="sub" aria-label="Quitar ${esc(p.name)}">${icon('minus', 18, 2.4)}</button><output>${S.qty(p.id)}</output><button type="button" data-act="add" aria-label="Agregar ${esc(p.name)}">${icon('plus', 18, 2.4)}</button></div></div>`).join('')}
        <p class="note">Prohibida la venta a menores de 18 años. Solo como agregado a un pedido.</p></details>` : ''}
      ${totalsHtml()}
      <div class="legal">${LEGAL}</div>`;
    foot.innerHTML = `<p class="err" id="err" role="alert">${errs.msg ? esc(errs.msg) : ''}</p><button class="btn" id="go" type="button">Continuar · ${S.money(total())}</button>`;
    $('#go').onclick = next;
  } else {
    const opt = (id, t, s) => `<button type="button" class="pay" role="radio" aria-checked="${f.pay === id}" data-pay="${id}"><i></i><span><b>${t}</b><small>${s}</small></span></button>`;
    body.innerHTML = `<div class="card"><h3>Cómo pagas</h3><div style="display:flex;flex-direction:column;gap:8px" role="radiogroup" aria-label="Método de pago">
      ${opt('transferencia', 'Transferencia', 'Te enviamos los datos por WhatsApp')}
      ${opt('deuna', 'De Una (QR)', 'Paga escaneando el QR desde tu app')}
      ${opt('link', 'Tarjeta de crédito', 'Pide aquí tu link de pago')}</div>
      ${f.pay === 'transferencia' ? (cfg.bank && /[1-9]/.test(cfg.bank.numero || '') ? `<div class="bank"><div class="bk"><small>Banco</small><b>${esc(cfg.bank.banco)}</b> · ${esc(cfg.bank.tipo)}</div>
        <div class="bk acc"><div><small>Número de cuenta</small><b class="num">${esc(cfg.bank.numero)}</b></div><button type="button" class="cpy" data-copy="${esc(cfg.bank.numero)}">Copiar</button></div>
        <div class="bk"><small>Titular</small><b>${esc(cfg.bank.titular)}</b>${cfg.bank.correo ? `<br><span>${esc(cfg.bank.correo)}</span>` : ''}</div>
        <p class="bkn">Envía el comprobante por WhatsApp.</p></div>${bankQr()}` : `<p class="note">Te enviamos los datos de transferencia por WhatsApp al confirmar. Envía el comprobante por ahí.</p>`) : ''}
      ${f.pay === 'deuna' ? deunaHtml() : ''}
      ${f.pay === 'link' ? `<p class="note">Envía tu pedido y te mandamos por WhatsApp un <b>link de pago seguro</b> para que pagues con tu tarjeta de crédito.</p>` : ''}</div>
      <div class="card"><h3>Tu pedido</h3>${linesHtml(S.lines(), false)}</div>
      ${totalsHtml()}
      <div class="card"><div class="tot" style="color:var(--tx)"><span>${f.mode === 'entrega' ? 'Entrega' : 'Retiro'}</span><span style="text-align:right">${f.mode === 'entrega' ? esc(S.store.cfg.zones.find(z => z.id === f.zone)?.name || '') : 'En local'}</span></div><div class="tot"><span>${esc(f.name)}</span><span>${esc(f.phone)}</span></div></div>
      <div class="legal">${LEGAL}</div>`;
    foot.innerHTML = `<p class="err" id="err" role="alert"></p><button class="btn" id="go" type="button">Enviar pedido · ${S.money(total())}</button>`;
    $('#go').onclick = send;
  }
}

function onInput(e) {
  const n = e.target.name; if (!n) return;
  if (n === 'zone') { f.zone = e.target.value; refreshTotals(); return; }
  f[n] = e.target.value; e.target.classList.remove('bad');
}
function refreshTotals() { const y = $('#p-body').scrollTop; paint(); $('#p-body').scrollTop = y; }

function copyText(t, btn) {
  const ok = () => { vibrate(8); const o = btn.textContent; btn.textContent = '¡Copiado!'; btn.classList.add('ok'); toast('Número de cuenta copiado'); setTimeout(() => { btn.textContent = o; btn.classList.remove('ok'); }, 1600); };
  const fb = () => { const i = document.createElement('input'); i.value = t; i.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(i); i.select(); i.setSelectionRange(0, 99); try { document.execCommand('copy'); ok(); } catch { toast('Mantén presionado el número para copiarlo'); } i.remove(); };
  if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(t).then(ok, fb); else fb();
}
function onClick(e) {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.mode) { f.mode = b.dataset.mode; refreshTotals(); return; }
  if (b.dataset.pay) { f.pay = b.dataset.pay; refreshTotals(); return; }
  if (b.dataset.copy) { copyText(b.dataset.copy, b); return; }
  if (b.dataset.act === 'map') return openMap();
  const row = b.closest('.line');
  if (row && b.dataset.act) { S.add(row.dataset.id, b.dataset.act === 'add' ? 1 : -1); vibrate(8); tick(b.dataset.act === 'add' ? 880 : 520); errs = {}; refreshTotals(); }
}

// ---------- Mapa para marcar la ubicación (Leaflet + OpenStreetMap, sin llaves) ----------
const AMBATO = [-1.2491, -78.6168];
let leafP;
function loadLeaflet() {
  if (window.L) return Promise.resolve();
  if (leafP) return leafP;
  leafP = new Promise((ok, no) => {
    const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'js/vendor/leaflet.css'; document.head.appendChild(css);
    const s = document.createElement('script'); s.src = 'js/vendor/leaflet.js';
    s.onload = ok; s.onerror = () => { leafP = null; no(new Error('leaflet')); }; document.head.appendChild(s);
  });
  return leafP;
}
const kmFromAmbato = ([la, lo]) => { const r = Math.PI / 180, dl = (la - AMBATO[0]) * r, dn = (lo - AMBATO[1]) * r, h = Math.sin(dl / 2) ** 2 + Math.cos(la * r) * Math.cos(AMBATO[0] * r) * Math.sin(dn / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };
async function openMap() {
  const ov = document.createElement('div'); ov.className = 'mapov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'Marca tu ubicación');
  ov.innerHTML = `<div class="mapbar"><button type="button" class="mclose" aria-label="Cerrar">${icon('close', 22)}</button><b>Marca tu ubicación</b><span></span></div>
    <div class="mapwrap"><div id="pmap"></div><div class="mpin" aria-hidden="true"><svg viewBox="0 0 24 24" width="44" height="44"><path d="M12 22s7-6.2 7-12a7 7 0 10-14 0c0 5.8 7 12 7 12z" fill="#D4141C" stroke="#fff" stroke-width="1.6"/><circle cx="12" cy="10" r="2.6" fill="#fff"/></svg></div><div class="mload" id="mload">Cargando mapa…</div></div>
    <div class="mfoot"><p id="mhint">Mueve el mapa hasta que el pin quede sobre tu casa o puerta.</p><div class="mbtns"><button type="button" class="mgps" id="mgps">${icon('pin', 18)} Mi ubicación</button><button type="button" class="btn mok" id="mok">Confirmar ubicación</button></div></div>`;
  document.body.appendChild(ov);
  const close = () => { try { map && map.remove(); } catch { /* ya cerrado */ } ov.remove(); };
  ov.querySelector('.mclose').onclick = close;
  let map;
  try { await loadLeaflet(); } catch { close(); toast('No se pudo cargar el mapa. Usa "Mi ubicación" o escribe tu dirección.'); return gpsOnly(); }
  const start = f.geo ? f.geo.split(',').map(Number) : AMBATO;
  map = L.map('pmap', { zoomControl: false, attributionControl: true }).setView(start, f.geo ? 18 : 14);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(map);
  L.control.zoom({ position: 'topright' }).addTo(map);
  ov.querySelector('#mload').remove();
  setTimeout(() => map.invalidateSize(), 50);
  const gps = btn => {
    if (!navigator.geolocation) { toast('Tu navegador no permite ubicación. Mueve el mapa a mano.'); return; }
    const t = btn.innerHTML; btn.textContent = 'Buscando…'; btn.disabled = true;
    navigator.geolocation.getCurrentPosition(p => { map.setView([p.coords.latitude, p.coords.longitude], 18); btn.innerHTML = t; btn.disabled = false; },
      () => { btn.innerHTML = t; btn.disabled = false; toast('No pudimos ubicarte. Mueve el mapa a tu casa.'); }, { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 });
  };
  ov.querySelector('#mgps').onclick = e => gps(e.currentTarget);
  ov.querySelector('#mok').onclick = () => {
    const c = map.getCenter(), pt = [c.lat, c.lng];
    if (kmFromAmbato(pt) > 35 && !confirm('El pin está lejos de Ambato. ¿Seguro que esa es tu ubicación?')) return;
    f.geo = `${pt[0].toFixed(5)},${pt[1].toFixed(5)}`;
    if (!f.address) f.address = 'Ubicación marcada en el mapa';
    vibrate(8); close(); refreshTotals();
  };
  if (!f.geo && navigator.permissions && navigator.permissions.query) navigator.permissions.query({ name: 'geolocation' }).then(r => { if (r.state === 'granted') gps(ov.querySelector('#mgps')); }).catch(() => {});
}
function gpsOnly() {
  if (!navigator.geolocation) return;
  navigator.geolocation.getCurrentPosition(p => { f.geo = `${p.coords.latitude.toFixed(5)},${p.coords.longitude.toFixed(5)}`; if (!f.address) f.address = 'Ubicación GPS compartida'; refreshTotals(); }, () => toast('No pudimos ubicarte. Escribe tu dirección.'), { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 });
}

function validate() {
  errs = {};
  const cfg = S.store.cfg;
  const st = S.status();
  if (!st.open) errs.msg = st.msg;
  else if (!S.nonAddonCount()) errs.msg = 'Los cigarrillos solo se venden junto con otro producto.';
  else if (S.lines().filter(l => !l.p.addon).reduce((s, l) => s + l.p.price * l.q, 0) < cfg.minOrder) errs.msg = `Pedido mínimo ${S.money(cfg.minOrder)}.`;
  if (f.name.trim().length < 2) { errs.name = 1; errs.msg = errs.msg || 'Escribe tu nombre.'; }
  if (f.phone.replace(/\D/g, '').length < 9) { errs.phone = 1; errs.msg = errs.msg || 'Escribe un teléfono válido.'; }
  if (f.mode === 'entrega' && !f.address.trim() && !f.geo) { errs.address = 1; errs.msg = errs.msg || 'Escribe tu dirección o usa tu ubicación.'; }
  return !Object.keys(errs).length;
}

function next() {
  if (!validate()) { paint(); vibrate([30, 40, 30]); const bad = $('.in.bad'); if (bad) bad.focus(); return; }
  vibrate(10); step = 2; paint(); $('#p-body').scrollTop = 0;
}

let sending = false;
async function send() {
  if (sending) return;
  if (!validate()) { step = 1; paint(); return; }
  sending = true;
  const btn = $('#go'), err = $('#err'), label = btn.textContent;
  btn.disabled = true; btn.textContent = 'Enviando…'; err.textContent = '';
  // Se abre la ventana de WhatsApp en el toque (los celulares bloquean ventanas abiertas después de esperar la red).
  let w = null; try { w = window.open('about:blank', '_blank'); } catch { w = null; }
  const cfg = S.store.cfg, zone = cfg.zones.find(z => z.id === f.zone), all = S.lines();
  const base = {
    items: all.map(l => ({ id: l.p.id, name: l.p.short, size: l.p.size, qty: l.q, price: l.p.price, cat: l.p.cat })),
    mode: f.mode, zone: f.mode === 'entrega' ? zone?.name : '', address: f.mode === 'entrega' ? f.address.trim() : '', geo: f.geo,
    name: f.name.trim(), phone: f.phone.trim(), pay: f.pay, cashWith: parseFloat(String(f.cashWith).replace(',', '.')) || 0
  };
  try {
    const r = await api.pedidoCrear({ ...base, lines: all.map(l => ({ id: l.p.id, qty: l.q })) });
    const order = { ...base, id: String(r.numero).padStart(4, '0'), ts: Date.now(), subtotal: r.subtotal_cent / 100, fee: r.envio_cent / 100, total: r.total_cent / 100 };
    S.wr(S.K.cust, { name: order.name, phone: order.phone, address: f.address.trim(), zone: f.zone, mode: f.mode, pay: f.pay });
    const keep = {}; all.filter(l => !l.p.addon).forEach(l => keep[l.p.id] = l.q);
    S.wr(S.K.last, { items: keep, total: all.filter(l => !l.p.addon).reduce((s, l) => s + l.p.price * l.q, 0), ts: order.ts });
    S.clearCart();
    const url = S.waLink(order);
    if (w) { try { w.location.href = url; } catch { /* el botón final lo permite */ } }
    vibrate([20, 40, 20]);
    done = { order, url };
    paint();
  } catch (e) {
    if (w) { try { w.close(); } catch { /* nada */ } }
    btn.disabled = false; btn.textContent = label;
    if (e.biz) {
      err.textContent = e.message; vibrate([30, 40, 30]); S.refresh();
    } else {
      // Sin conexión con el servidor: el cliente no pierde el pedido, puede mandarlo igual por WhatsApp.
      const d = new Date(), id = 'W' + String(d.getHours()).padStart(2, '0') + String(d.getMinutes()).padStart(2, '0');
      const url = S.waLink({ ...base, id, subtotal: S.subtotal(), fee: fee(), total: total() });
      err.innerHTML = 'No pudimos registrar el pedido (sin conexión). Reintenta, o <a href="' + url + '" target="_blank" rel="noopener" style="color:var(--bone)">envíalo por WhatsApp</a>.';
    }
  } finally { sending = false; }
}

function paintDone(body, foot) {
  const { order, url } = done, cfg = S.store.cfg;
  body.innerHTML = `<div class="done" style="display:flex;flex-direction:column"><div class="ok">${icon('check', 44, 3)}</div>
    <h2>Pedido recibido</h2><p class="big">#${order.id} · ${S.money(order.total)}</p>
    <p>${order.mode === 'entrega' ? `Llega en ~${cfg.etaMin} min` : `Listo para retirar en ~${cfg.pickupMin || 15} min`}</p>
    <p style="font-size:14px">Se abrió WhatsApp con tu pedido. Si no se envió, toca el botón de abajo y envíalo.</p></div>`;
  foot.innerHTML = `<a class="btn wa" href="${url}" target="_blank" rel="noopener" style="text-decoration:none">${icon('wa', 22)}Seguir por WhatsApp</a><button class="btn ghost" type="button" id="again">Hacer otro pedido</button>`;
  $('#again').onclick = close;
}
