import { sb, api } from '../js/api.js';
import { icon } from '../js/icons.js';
import { $, esc, toast } from '../js/ui.js';

const money = n => '$' + (Math.round(n * 100) / 100).toFixed(2);
const root = $('#root');
const STAT = ['nuevo', 'preparando', 'en camino', 'entregado', 'cancelado'];
const STAT_COL = { nuevo: '#FF5257', preparando: '#FFB84D', 'en camino': '#6FD6CC', entregado: '#43D98B', cancelado: '#8a817d' };
const NEXT = { nuevo: ['preparando', 'Pasar a preparando'], preparando: ['en camino', 'Enviar en camino'], 'en camino': ['entregado', 'Marcar entregado'] };
const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
let role = null, tab = null, filter = 'activos', orders = [], seen = null, fresh = new Set(), poll = null, cfg = null, saveT = null;
const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sin almacenamiento */ } };

boot();

// ---------- Sesión ----------
async function boot() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return login();
  let me = null;
  try { me = await api.yo(); } catch { me = null; }
  if (!me) { await sb.auth.signOut(); return login('Tu usuario no tiene acceso al panel de El Pretexto.'); }
  role = me.rol; shell(me);
}
function login(msg = '') {
  clearInterval(poll); role = null; tab = null; seen = null;
  root.innerHTML = `<form class="login" id="lf"><img src="../icons/logo-160.png" alt="El Pretexto"><h1>Panel El Pretexto</h1><p>Ingresa con tu correo y contraseña.</p>
    <input class="in" type="email" name="email" autocomplete="username" placeholder="Correo" required>
    <input class="in" type="password" name="pw" autocomplete="current-password" placeholder="Contraseña" required>
    <p class="err" id="lerr" role="alert">${esc(msg)}</p><button class="btn" type="submit">Entrar</button>
    <p style="font-size:13px"><a href="../" style="color:var(--tx2)">← Volver a la tienda</a></p></form>`;
  $('#lf').onsubmit = async e => {
    e.preventDefault();
    const b = e.target.querySelector('button'); b.disabled = true; b.textContent = 'Entrando…';
    const { error } = await sb.auth.signInWithPassword({ email: e.target.email.value.trim(), password: e.target.pw.value });
    if (error) { $('#lerr').textContent = 'Correo o contraseña incorrectos.'; b.disabled = false; b.textContent = 'Entrar'; return; }
    boot();
  };
}
const logout = async () => { await sb.auth.signOut(); login(); };
// Todas las llamadas pasan por aquí: si la sesión venció o no hay permiso, vuelve al login.
async function run(fn) {
  try { return await fn(); } catch (e) {
    if (e.auth || /Sin permiso|JWT/i.test(e.message)) { await sb.auth.signOut(); login('Tu sesión terminó. Entra de nuevo.'); throw e; }
    toast(e.biz ? e.message : 'Sin conexión. Intenta de nuevo.', { ms: 3500 }); throw e;
  }
}

const tabsFor = () => role === 'dueno'
  ? [['resultados', 'Resultados'], ['pedidos', 'Pedidos'], ['productos', 'Productos'], ['club', 'Club'], ['config', 'Configuración'], ['equipo', 'Equipo']]
  : [['pedidos', 'Pedidos'], ['productos', 'Productos'], ['club', 'Club']];

// Acepta "2,5", "2.5", "$2,50", "1.250,75"… y devuelve un número con 2 decimales.
const num = v => {
  let t = String(v ?? '').replace(/[^\d.,]/g, '');
  const lc = t.lastIndexOf(','), ld = t.lastIndexOf('.'), sep = Math.max(lc, ld);
  if (sep < 0) return Math.max(0, +t || 0);
  const x = Math.round((parseFloat(t.slice(0, sep).replace(/[.,]/g, '') + '.' + t.slice(sep + 1).replace(/[.,]/g, '')) || 0) * 100) / 100;
  return Math.max(0, x);
};
const TABICO = {
  resultados: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  pedidos: '<path d="M6 2l-2 4v14a2 2 0 002 2h12a2 2 0 002-2V6l-2-4zM4 6h16M16 10a4 4 0 01-8 0"/>',
  productos: '<path d="M21 8l-9-5-9 5 9 5zM3 8v8l9 5 9-5V8M12 13v8"/>',
  club: '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8L3.5 9.7l5.9-.9z"/>',
  config: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z"/>',
  equipo: '<path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2M9 11a4 4 0 100-8 4 4 0 000 8zM23 21v-2a4 4 0 00-3-3.9M16 3.1a4 4 0 010 7.8"/>'
};
function shell(me) {
  const ts = tabsFor(); tab = ts[0][0];
  root.innerHTML = `<header class="a-head"><div class="a-top"><img src="../icons/logo-160.png" alt=""><b>Panel</b><span class="role">${esc(me.nombre)} · ${role === 'dueno' ? 'Dueño' : 'Despachador'}</span><button class="out" type="button" id="out">Salir</button></div>
    <nav class="tabs" role="tablist">${ts.map(([id, l]) => `<button class="tab" role="tab" data-tab="${id}" aria-selected="${id === tab}"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${TABICO[id] || ''}</svg><span>${l}</span>${id === 'pedidos' ? '<span class="cnt" id="cnt" hidden></span>' : ''}</button>`).join('')}</nav></header><main id="view"></main>`;
  $('#out').onclick = logout;
  root.querySelectorAll('.tab').forEach(t => t.onclick = () => { tab = t.dataset.tab; root.querySelectorAll('.tab').forEach(x => x.setAttribute('aria-selected', x === t)); view(); });
  view();
  clearInterval(poll); poll = setInterval(refreshOrders, 10000); refreshOrders();
}
const VIEWS = () => ({ resultados, pedidos, productos, club, config, equipo });
function view() { const v = $('#view'); if (!v) return; if (scanStop) scanStop(); v.onchange = null; v.dataset.q = tab === 'productos' ? (v.dataset.q || '') : ''; VIEWS()[tab](v); }

// ---------- Pedidos ----------
async function refreshOrders() {
  let list; try { list = await api.pedidosLista(72); } catch { return; }
  orders = list;
  const nuevos = list.filter(o => o.status === 'nuevo');
  if (seen) nuevos.filter(o => !seen.has(o.id)).forEach(o => alertNew(o));
  seen = new Set(list.map(o => o.id));
  const c = $('#cnt'); if (c) { c.hidden = !nuevos.length; c.textContent = nuevos.length; }
  if (tab === 'pedidos') pedidos($('#view'));
}
let actx; function beep() { try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); [880, 1175].forEach((f, i) => { const o = actx.createOscillator(), g = actx.createGain(); o.frequency.value = f; g.gain.value = .08; o.connect(g); g.connect(actx.destination); o.start(actx.currentTime + i * .16); o.stop(actx.currentTime + i * .16 + .14); }); } catch { /* sin audio */ } }
function alertNew(o) {
  fresh.add(o.id);
  const a = $('#alert'); a.innerHTML = `${icon('bell', 22)}<span>Nuevo pedido #${esc(o.id)} · ${money(o.total)}</span>`;
  a.classList.add('show'); setTimeout(() => a.classList.remove('show'), 4500);
  if (lsGet('pz_asnd', true)) beep();
  document.title = `(1) Pedido #${o.id} · Panel`; setTimeout(() => { document.title = 'Panel · El Pretexto'; }, 5000);
}
const ago = ts => { const m = Math.max(0, Math.round((Date.now() - ts) / 6e4)); return m < 1 ? 'ahora' : m < 60 ? `hace ${m} min` : m < 1440 ? `hace ${Math.floor(m / 60)} h` : `hace ${Math.floor(m / 1440)} d`; };

function pedidos(v) {
  const cnt = s => orders.filter(o => o.status === s).length;
  const list = orders.filter(o => filter === 'activos' ? ['nuevo', 'preparando', 'en camino'].includes(o.status) : o.status === filter);
  v.innerHTML = `<div class="chips" role="group" aria-label="Filtro">${[['activos', 'Activos'], ...STAT.map(s => [s, s[0].toUpperCase() + s.slice(1)])].map(([k, l]) => `<button type="button" data-f="${k}" aria-pressed="${filter === k}">${l}${k !== 'activos' ? ' · ' + cnt(k) : ''}</button>`).join('')}</div>
    <div class="orders">${list.length ? list.map(card).join('') : '<div class="empty wide">No hay pedidos en esta lista.</div>'}</div>
    <div class="tools"><label class="sw"><input type="checkbox" id="asnd" ${lsGet('pz_asnd', true) ? 'checked' : ''}><i></i>Sonido de alerta</label><span>Se actualiza solo cada 10 segundos.</span></div>`;
  v.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { filter = b.dataset.f; pedidos(v); });
  v.querySelectorAll('[data-adv]').forEach(b => b.onclick = async () => {
    b.disabled = true;
    try { await run(() => api.pedidoEstado(+b.dataset.id, b.dataset.adv)); fresh.delete(b.dataset.num); await refreshOrders(); } catch { b.disabled = false; }
  });
  v.querySelectorAll('[data-cancel]').forEach(b => b.onclick = async () => {
    if (!confirm(`¿Cancelar el pedido #${b.dataset.num}? El stock se devuelve.`)) return;
    try { await run(() => api.pedidoEstado(+b.dataset.cancel, 'cancelado')); await refreshOrders(); } catch { /* aviso ya mostrado */ }
  });
  $('#asnd').onchange = e => { lsSet('pz_asnd', e.target.checked); if (e.target.checked) beep(); };
  setTimeout(() => fresh.clear(), 2600);
}
function card(o) {
  const pay = { efectivo: 'Efectivo', transferencia: 'Transferencia', deuna: 'De Una (QR)', link: 'Tarjeta (enviar link)' }[o.pay], nx = NEXT[o.status];
  return `<article class="oc${fresh.has(o.id) ? ' fresh' : ''}" style="--c:${STAT_COL[o.status]}"><div class="hd"><b>#${esc(o.id)}</b><span class="tg" style="color:${STAT_COL[o.status]}">${o.status}</span><small>${ago(o.ts)}</small></div>
    <div class="it">${o.items.map(i => `${i.qty} × ${esc(i.name)}`).join(' · ')}</div>
    <div class="meta"><b>${money(o.total)}</b><span>${esc(o.name)} · <a href="https://wa.me/${esc(o.phone)}" target="_blank" rel="noopener" style="color:var(--bone)">${esc(o.phone)}</a></span>
      <span>${o.mode === 'entrega' ? esc([o.zone, o.address].filter(Boolean).join(' · ')) + (o.geo ? ` · <a href="https://maps.google.com/?q=${esc(o.geo)}" target="_blank" rel="noopener" style="color:var(--bone)">mapa</a>` : '') : 'Retiro en local'}</span>
      <span>${pay}${o.cashWith ? ' · paga con ' + money(o.cashWith) : ''}</span>${o.hasCig ? '<span class="tg">Incluye tabaco: verificar cédula</span>' : ''}</div>
    ${nx ? `<button class="btn go" type="button" data-adv="${nx[0]}" data-id="${o.dbid}" data-num="${o.id}">${nx[1]}</button>` : ''}
    ${nx ? `<button class="btn ghost go" type="button" data-cancel="${o.dbid}" data-num="${o.id}" style="height:40px;font-size:13px">Cancelar pedido</button>` : ''}</article>`;
}

// ---------- Productos ----------
async function productos(v) {
  if (!v.dataset.loaded) { v.innerHTML = '<div class="empty">Cargando…</div>'; try { v._d = await run(() => api.productosAdmin()); v.dataset.loaded = '1'; } catch { return; } }
  const d = v._d, own = role === 'dueno', q = (v.dataset.q || '').toLowerCase();
  const list = d.products.filter(p => p.activo && (!q || (p.name + ' ' + p.short + ' ' + p.cat).toLowerCase().includes(q)));
  v.innerHTML = `<div class="find"><input class="in" id="q" placeholder="Buscar producto…" value="${esc(v.dataset.q || '')}" aria-label="Buscar producto">${own ? '<button class="btn" id="new" type="button">+ Nuevo</button>' : ''}</div>
    <p class="sub">${own ? 'Los cambios se guardan al salir de cada campo.' : 'Como despachador puedes cambiar stock y marcar agotado.'} Un producto agotado se ve tachado en la tienda; si se agota toda la categoría, su círculo se apaga. Deja el stock vacío para no controlarlo.</p>
    ${d.categories.map(c => { const l = list.filter(p => p.cat === c.id); return l.length ? `<h2 class="sec">${esc(c.name)}</h2>${l.map(p => pcard(p, own, d.categories)).join('')}` : ''; }).join('')}`;
  $('#q').oninput = e => { v.dataset.q = e.target.value; const pos = e.target.selectionStart; productos(v).then(() => { const i = $('#q'); i.focus(); i.setSelectionRange(pos, pos); }); };
  const nb = $('#new'); if (nb) nb.onclick = async () => {
    try { await run(() => api.productoGuardar({ name: 'Nuevo producto', short: 'Nuevo', cat: d.categories[0].id, price: 1, size: '', stock: 20 })); delete v.dataset.loaded; v.dataset.q = ''; toast('Producto creado: edítalo'); productos(v); } catch { /* aviso ya mostrado */ }
  };
  v.querySelectorAll('.pr-card').forEach(c => {
    const p = d.products.find(x => x.id === c.dataset.id);
    c.addEventListener('change', async e => {
      const k = e.target.dataset.k; if (!k) return;
      let val = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
      if (k === 'price') { val = num(val); e.target.value = val.toFixed(2); }
      if (k === 'stock') val = val === '' ? null : Math.max(0, parseInt(val, 10) || 0);
      const prev = { ...p }; p[k] = val;
      try {
        if (own) { const r = await run(() => api.productoGuardar(p)); Object.assign(p, r); }
        else await run(() => api.productoStock(p.id, p.stock, p.soldOut));
        toast('Guardado', { ms: 900 });
        if (['soldOut', 'stock', 'cat'].includes(k)) productos(v);
      } catch { Object.assign(p, prev); productos(v); }
    });
    const x = c.querySelector('.x'); if (x) x.onclick = async () => {
      if (!confirm(`¿Quitar "${p.name}" de la tienda? Los pedidos anteriores se conservan.`)) return;
      try { await run(() => api.productoBorrar(p.id)); p.activo = false; productos(v); } catch { /* aviso ya mostrado */ }
    };
  });
}
function pcard(p, own, cats) {
  const dis = own ? '' : ' disabled', out = p.soldOut || (p.stock != null && p.stock <= 0);
  return `<div class="pr-card${out ? ' out' : ''}" data-id="${esc(p.id)}">
    <label class="f w">Nombre<input class="in nm" data-k="name" value="${esc(p.name)}"${dis}></label>
    <label class="f">Precio ($)<input class="in" data-k="price" data-num="1" type="text" inputmode="decimal" autocomplete="off" placeholder="0.00" value="${(+p.price).toFixed(2)}"${dis}></label>
    <label class="f">Stock<input class="in" data-k="stock" type="number" min="0" inputmode="numeric" value="${p.stock ?? ''}" placeholder="sin control"></label>
    <label class="f">Categoría<select class="in" data-k="cat"${dis}>${cats.map(c => `<option value="${esc(c.id)}"${c.id === p.cat ? ' selected' : ''}>${esc(c.name.split(' (')[0])}</option>`).join('')}</select></label>
    <label class="f w">Foto (archivo en la carpeta img/)<input class="in" data-k="img" placeholder="img/${esc(p.id)}.jpg" value="${esc(p.img || '')}"${dis}></label>
    <label class="sw"><input type="checkbox" data-k="soldOut" ${p.soldOut ? 'checked' : ''}><i></i>Agotado</label>
    ${own && !p.addon ? `<label class="sw"><input type="checkbox" data-k="best" ${p.best ? 'checked' : ''}><i></i>Más vendido (pulsación larga)</label><label class="sw"><input type="checkbox" data-k="quick" ${p.quick ? 'checked' : ''}><i></i>Pedido rápido</label>` : ''}
    ${own ? '<button class="x" type="button">Quitar</button>' : ''}</div>`;
}

// ---------- Configuración ----------
async function config(v) {
  if (!cfg) { v.innerHTML = '<div class="empty">Cargando…</div>'; try { const c = await run(() => api.catalogo()); cfg = c.cfg; } catch { return; } }
  const c = cfg;
  v.innerHTML = `<div class="cfg" style="margin-top:14px">
    <div class="card"><h3>Estado de la tienda</h3>
      <label class="sw"><input type="checkbox" data-k="leySeca.on" ${c.leySeca.on ? 'checked' : ''}><i></i>Ley seca / cerrado temporalmente</label>
      <label class="f" style="margin-top:8px">Mensaje al cliente<input class="in" data-k="leySeca.msg" value="${esc(c.leySeca.msg)}"></label>
      <div style="height:10px"></div>
      <label class="sw"><input type="checkbox" data-k="venderCigarrillos" ${c.venderCigarrillos ? 'checked' : ''}><i></i>Vender cigarrillos (solo como agregado en el checkout)</label>
      <label class="sw"><input type="checkbox" data-k="realImages" ${c.realImages ? 'checked' : ''}><i></i>Usar fotos reales de producto (carpeta img/)</label></div>
    <div class="card"><h3>Pedidos</h3>
      <label class="f">Pedido mínimo ($)<input class="in" data-k="minOrder" data-num="1" type="text" inputmode="decimal" autocomplete="off" value="${(+c.minOrder).toFixed(2)}"></label>
      <label class="f" style="margin-top:8px">Número de WhatsApp (593 + 9 dígitos, sin +)<input class="in" data-k="whatsapp" inputmode="tel" value="${esc(c.whatsapp)}"></label>
      <div class="row2" style="margin-top:8px"><label class="f">Entrega (min)<input class="in" data-k="etaMin" type="number" min="5" value="${c.etaMin}"></label><label class="f">Retiro (min)<input class="in" data-k="pickupMin" type="number" min="5" value="${c.pickupMin || 15}"></label></div></div>
    <div class="card"><h3>Horario de venta por día</h3><p class="note" style="margin:0 0 8px">Si cierra es menor que abre, pasa de medianoche (10:00–02:00). Hora de Ecuador.</p>
      ${[1, 2, 3, 4, 5, 6, 0].map(d => { const h = c.hours[d]; return `<div class="hrs"><b>${DIAS[d]}</b><input class="in" type="time" data-k="hours.${d}.open" value="${h.open}" aria-label="Abre ${DIAS[d]}"><input class="in" type="time" data-k="hours.${d}.close" value="${h.close}" aria-label="Cierra ${DIAS[d]}"><label class="sw"><input type="checkbox" data-k="hours.${d}.closed" ${h.closed ? 'checked' : ''}><i></i>Cerrado</label></div>`; }).join('')}</div>
    <div class="card"><h3>Zonas y costo de envío</h3><div id="zones">${c.zones.map((z, i) => `<div class="zrow"><input class="in" data-k="zones.${i}.name" value="${esc(z.name)}" aria-label="Zona"><input class="in" type="text" inputmode="decimal" autocomplete="off" data-num="1" data-k="zones.${i}.cost" value="${(+z.cost).toFixed(2)}" aria-label="Costo"><button class="x" data-delz="${i}" type="button" aria-label="Eliminar zona" style="border-radius:12px;border:1px solid var(--line)">${icon('close', 18)}</button></div>`).join('')}</div>
      <button class="btn ghost" id="addz" type="button" style="height:44px;font-size:14px">+ Agregar zona</button></div>
    <div class="card wide"><h3>Pago por transferencia y De Una</h3><p class="note" style="margin:0 0 8px">Si dejas vacío el número de cuenta, la tienda dice que enviarás los datos por WhatsApp.</p>
      <div class="row2"><label class="f">Banco<input class="in" data-k="bank.banco" value="${esc(c.bank?.banco || '')}"></label><label class="f">Tipo de cuenta<input class="in" data-k="bank.tipo" value="${esc(c.bank?.tipo || '')}"></label>
      <label class="f">Número de cuenta<input class="in" data-k="bank.numero" inputmode="numeric" value="${esc(c.bank?.numero || '')}"></label><label class="f">Titular<input class="in" data-k="bank.titular" value="${esc(c.bank?.titular || '')}"></label>
      <label class="f">Correo (opcional)<input class="in" data-k="bank.correo" inputmode="email" value="${esc(c.bank?.correo || '')}"></label><label class="f">QR de transferencia (imagen en img/)<input class="in" data-k="bank.qr" placeholder="img/produbanco-qr.png" value="${esc(c.bank?.qr || '')}"></label><label class="f">Banco de ese QR<input class="in" data-k="bank.qrBanco" placeholder="Produbanco" value="${esc(c.bank?.qrBanco || '')}"></label></div>
      <h3 style="margin-top:14px">De Una (pago con QR)</h3><p class="note" style="margin:0 0 8px">Sube la imagen del QR de tu negocio a la carpeta <b>img/</b> y escribe aquí su nombre de archivo (ej. img/deuna-qr.png). Si lo dejas vacío, el cliente recibe el QR por WhatsApp.</p>
      <div class="row2"><label class="f">Nombre del negocio en De Una<input class="in" data-k="deuna.nombre" value="${esc(c.deuna?.nombre || '')}"></label><label class="f">Imagen del QR<input class="in" data-k="deuna.qr" placeholder="img/deuna-qr.png" value="${esc(c.deuna?.qr || '')}"></label></div>
      <label class="f" style="margin-top:8px">Link de pago De Una (opcional)<input class="in" data-k="deuna.link" inputmode="url" placeholder="https://…" value="${esc(c.deuna?.link || '')}"></label></div></div>`;
  v.onchange = e => {
    const k = e.target.dataset.k; if (!k) return;
    const val = e.target.type === 'checkbox' ? e.target.checked : e.target.dataset.num ? num(e.target.value) : e.target.type === 'number' ? (parseFloat(e.target.value) || 0) : e.target.value;
    if (e.target.dataset.num) e.target.value = val.toFixed(2);
    const path = k.split('.'); let o = cfg; path.slice(0, -1).forEach(p => { o = o[p] = o[p] || {}; }); o[path.at(-1)] = val;
    save();
  };
  $('#addz').onclick = () => { cfg.zones.push({ id: 'z' + Date.now().toString(36), name: 'Nueva zona', cost: 2 }); save(); config(v); };
  v.querySelectorAll('[data-delz]').forEach(b => b.onclick = () => { cfg.zones.splice(+b.dataset.delz, 1); save(); config(v); });
}
function save() {
  clearTimeout(saveT);
  saveT = setTimeout(async () => { try { await run(() => api.configGuardar(cfg)); toast('Guardado', { ms: 900 }); } catch { cfg = null; if (tab === 'config') config($('#view')); } }, 400);
}

// ---------- Equipo ----------
async function equipo(v) {
  let list; v.innerHTML = '<div class="empty">Cargando…</div>';
  try { list = await run(() => api.equipoLista()); } catch { return; }
  v.innerHTML = `<h2 class="sec">Personal con acceso</h2><div class="orders">${list.map(m => `<div class="oc" style="--c:${m.activo ? '#43D98B' : '#8a817d'}"><div class="hd"><b>${esc(m.nombre)}</b><span class="tg">${m.rol === 'dueno' ? 'Dueño' : 'Despachador'}</span><small>${m.activo ? 'activo' : 'desactivado'}</small></div><div class="it">${esc(m.correo || '')}</div>
      <button class="btn ghost go" type="button" data-t="${esc(m.correo)}" data-n="${esc(m.nombre)}" data-r="${m.rol}" data-a="${m.activo ? 0 : 1}" style="height:40px;font-size:13px">${m.activo ? 'Desactivar' : 'Reactivar'}</button></div>`).join('')}</div>
    <h2 class="sec">Agregar o actualizar</h2><form class="card" id="ef" style="display:grid;gap:10px"><p class="note" style="margin:0">Primero crea el usuario en Supabase (Authentication → Users) con su correo y contraseña; luego regístralo aquí.</p>
      <label class="f">Correo<input class="in" name="correo" type="email" required></label><label class="f">Nombre<input class="in" name="nombre" required minlength="2"></label>
      <label class="f">Rol<select class="in" name="rol"><option value="despachador">Despachador</option><option value="dueno">Dueño</option></select></label><button class="btn" type="submit">Guardar</button></form>`;
  v.querySelectorAll('[data-t]').forEach(b => b.onclick = async () => { try { await run(() => api.equipoGuardar(b.dataset.t, b.dataset.n, b.dataset.r, b.dataset.a === '1')); equipo(v); } catch { /* aviso ya mostrado */ } });
  $('#ef').onsubmit = async e => { e.preventDefault(); const f = e.target; try { await run(() => api.equipoGuardar(f.correo.value, f.nombre.value, f.rol.value, true)); toast('Guardado'); equipo(v); } catch { /* aviso ya mostrado */ } };
}

// ---------- Resultados ----------
const pct = (a, b) => b ? (a - b) / b * 100 : null;
const dl = d => d === null ? '<span class="dl">—</span>' : `<span class="dl ${d >= 0 ? 'up' : 'dn'}">${d >= 0 ? '▲' : '▼'} ${Math.abs(d).toFixed(0)}%</span>`;
const bar = (l, v, max, right, col) => `<div class="br"><span>${esc(l)}</span><span class="t"><i style="width:${max ? Math.max(2, v / max * 100) : 2}%;${col ? 'background:' + col : ''}"></i></span><em>${right}</em></div>`;

async function resultados(v) {
  v.innerHTML = '<div class="empty">Cargando resultados…</div>';
  let r; try { r = await run(() => api.resultados()); } catch { return; }
  const V = r.ventas, P = r.pedidos, tk = P.d30 ? V.d30 / P.d30 : 0, tkp = P.p30 ? V.p30 / P.p30 : 0;
  const dm = Math.max(...r.diarias.map(d => d.total), 1), bw = 100 / r.diarias.length;
  const spark = `<svg class="spark" viewBox="0 0 100 40" preserveAspectRatio="none" role="img" aria-label="Ventas diarias de los últimos 30 días">${r.diarias.map((d, i) => `<rect x="${i * bw + .25}" y="${40 - d.total / dm * 38}" width="${bw - .5}" height="${Math.max(.3, d.total / dm * 38)}" rx=".5" fill="${[4, 5, 6].includes(d.dow) ? '#FF5257' : '#8a817d'}"><title>${d.dia}: ${money(d.total)}</title></rect>`).join('')}</svg>`;
  const hm = Array.from({ length: 7 }, () => Array(16).fill(0)); r.heat.forEach(x => { if (x.h >= 11 && x.h <= 26) hm[x.dow][x.h - 11] = x.n; });
  const hmax = Math.max(...hm.flat(), 1), LD = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
  const heat = `<div class="heat" role="img" aria-label="Mapa de pedidos por día y hora"><span></span>${Array.from({ length: 16 }, (_, i) => `<span class="h">${i % 3 === 0 ? (11 + i) % 24 : ''}</span>`).join('')}${[1, 2, 3, 4, 5, 6, 0].map(w => `<span class="l">${LD[w]}</span>${hm[w].map((n, i) => `<span class="c" title="${LD[w]} ${(11 + i) % 24}:00 · ${n} pedidos" style="background:rgba(255,82,87,${(.06 + .94 * n / hmax).toFixed(2)})"></span>`).join('')}`).join('')}</div>`;
  const E = r.embudo, f = [['Entró a la página', E.visit], ['Pasó el age gate', E.age_ok], ['Agregó al carrito', E.cart], ['Envió el pedido', E.pedidos]], f0 = Math.max(f[0][1], 1);
  const C = r.clientes || { nuevos: 0, recurrentes: 0 }, ct = Math.max(C.nuevos + C.recurrentes, 1), S = r.sugerencias;
  const topMax = r.top[0]?.unidades || 1, catMax = r.categorias[0]?.total || 1;
  v.innerHTML = `<div class="kpis">
    <div class="kpi"><small>Ventas hoy</small><b>${money(V.hoy)}</b>${dl(pct(V.hoy, V.ayer))} <small style="display:inline">vs ayer a esta hora</small></div>
    <div class="kpi"><small>Últimos 7 días</small><b>${money(V.d7)}</b>${dl(pct(V.d7, V.p7))} <small style="display:inline">vs 7 previos</small></div>
    <div class="kpi"><small>Últimos 30 días</small><b>${money(V.d30)}</b>${dl(pct(V.d30, V.p30))} <small style="display:inline">vs 30 previos</small></div>
    <div class="kpi"><small>Ticket promedio</small><b>${money(tk)}</b>${dl(pct(tk, tkp))}</div>
    <div class="kpi"><small>Pedidos (30 d)</small><b>${P.d30}</b>${dl(pct(P.d30, P.p30))}</div></div>
    ${P.d30 || P.hoy ? '' : '<p class="sub" style="margin-top:10px">Todavía no hay pedidos. Los resultados aparecen desde el primer pedido que entre por la tienda.</p>'}
    <div class="grid2">
    <section class="card wide"><h3>Ventas diarias · 30 días</h3>${spark}<div class="lg"><span style="--c:#FF5257">Jue–Sáb</span><span style="--c:#8a817d">Resto de la semana</span></div></section>
    <section class="card"><h3>Top 5 productos · 30 días</h3><div class="bars">${r.top.length ? r.top.map(x => bar(x.nombre, x.unidades, topMax, `${x.unidades} u · ${money(x.total)}`)).join('') : '<p class="note">Sin ventas todavía.</p>'}</div></section>
    <section class="card"><h3>Ventas por categoría · 30 días</h3><div class="bars">${r.categorias.length ? r.categorias.map(c => bar(c.nombre, c.total, catMax, money(c.total), c.acento)).join('') : '<p class="note">Sin ventas todavía.</p>'}</div></section>
    <section class="card wide"><h3>Pedidos por día y hora · 90 días</h3>${heat}<p class="note">Cada cuadro es un día y una hora (hora de Ecuador); más rojo, más pedidos.</p></section>
    <section class="card"><h3>Embudo · 30 días</h3><div class="fun">${f.map(([l, n], i) => `<div class="st"><span>${l}</span><b>${n.toLocaleString('es-EC')}</b><span class="t"><i style="width:${Math.min(100, n / f0 * 100)}%"></i></span>${i ? `<small>${f[i - 1][1] ? (n / f[i - 1][1] * 100).toFixed(0) : 0}% del paso anterior</small>` : '<small>&nbsp;</small>'}</div>`).join('')}</div></section>
    <section class="card"><h3>Clientes · 30 días</h3><div class="split"><i style="width:${C.recurrentes / ct * 100}%;background:#FF5257"></i><i style="width:${C.nuevos / ct * 100}%;background:#E2CFC8"></i></div>
      <div class="lg"><span style="--c:#FF5257">Recurrentes ${C.recurrentes} (${(C.recurrentes / ct * 100).toFixed(0)}%)</span><span style="--c:#E2CFC8">Nuevos ${C.nuevos} (${(C.nuevos / ct * 100).toFixed(0)}%)</span></div>
      <h3 style="margin-top:16px">Combos y sugerencias</h3>
      <div class="bars">${bar('Sugerencia hielo y cola aceptada', S.aceptadas, Math.max(S.mostradas, 1), `${S.mostradas ? (S.aceptadas / S.mostradas * 100).toFixed(0) : 0}% de ${S.mostradas}`)}${bar('Pedidos con combo', S.con_combo, Math.max(P.d30, 1), `${P.d30 ? (S.con_combo / P.d30 * 100).toFixed(0) : 0}% de ${P.d30}`)}</div></section></div>`;
}

// ---------- Club y juegos ----------
let scanStop = null;
const fdate = iso => iso ? new Date(iso).toLocaleDateString('es-EC', { day: 'numeric', month: 'short' }) : '';
const cd = c => c.slice(0, 4) + '-' + c.slice(4);
async function club(v) {
  v.innerHTML = '<div class="empty">Cargando…</div>';
  let d; try { d = await run(() => api.clubPanel()); } catch { return; }
  const own = role === 'dueno', a = d.ajustes, T = d.totales;
  v.innerHTML = `<h2 class="sec">Validar QR o código</h2><div class="card"><form id="vf" style="display:grid;gap:10px"><label class="f">Código del premio, QR o celular del socio<input class="in" id="vcode" placeholder="Ej. ABCD-1234 o 0991234567" autocomplete="off"></label>
      <div class="row2"><button class="btn" type="submit">Validar</button>${'BarcodeDetector' in window ? '<button class="btn ghost" id="scan" type="button">Escanear con la cámara</button>' : ''}</div></form><div id="vres" style="margin-top:12px"></div></div>
    <h2 class="sec">⚡ Descuentos relámpago (solo socios)</h2><div class="card"><form id="rf2" style="display:grid;gap:10px"><label class="f">Oferta<input class="in" name="t" maxlength="60" placeholder="Ej. 2x1 en cerveza Pilsener" required></label>
      <label class="f">Detalle (opcional)<input class="in" name="d" maxlength="160" placeholder="Ej. Muestra tu QR en el local"></label>
      <label class="f">Dura<select class="in" name="m"><option value="30">30 minutos</option><option value="60" selected>1 hora</option><option value="120">2 horas</option><option value="240">4 horas</option><option value="720">12 horas</option><option value="1440">1 día</option></select></label>
      <button class="btn" type="submit">Publicar a los socios</button></form>
      <div style="margin-top:12px">${d.relampagos.filter(r => r.activo).map(r => `<div class="br"><span><b>${esc(r.titulo)}</b><br><small>hasta ${new Date(r.hasta).toLocaleTimeString('es-EC', { hour: '2-digit', minute: '2-digit' })}</small></span><button class="btn ghost" data-rt="${r.id}" type="button">Terminar</button></div>`).join('') || '<p class="note">No hay ofertas activas. Los socios las ven en su pantalla del Club con cuenta regresiva.</p>'}</div></div>
    <h2 class="sec">Marcador de hoy ${d.abierto ? '· juego abierto' : '· juego cerrado'}</h2><div class="card">${d.top.length ? d.top.map((t, i) => `<div class="br"><span>${i + 1}. ${esc(t.apodo || 'Anónimo')}${t.club ? ' ⭐' : ''}</span><span class="t"><i style="width:${Math.max(4, t.puntaje / d.top[0].puntaje * 100)}%"></i></span><em>${t.puntaje} m</em></div>`).join('') : '<p class="note">Aún nadie ha jugado hoy.</p>'}</div>
    <h2 class="sec">Premios de los últimos días</h2><div class="orders">${d.premios.length ? d.premios.map(p => `<div class="oc" style="--c:${p.estado === 'pendiente' ? '#FFB84D' : p.estado === 'entregado' ? '#43D98B' : '#8a817d'}"><div class="hd"><b>${fdate(p.dia)} · ${esc(p.apodo || 'Anónimo')}${p.club ? ' ⭐' : ''}</b><span class="tg">${p.estado}</span><small>${p.puntaje} m</small></div><div class="it">${esc(p.texto)} · código ${esc(cd(p.codigo))}</div></div>`).join('') : '<div class="empty wide">Todavía no hay ganadores. El ganador se define al cerrar cada día.</div>'}</div>
    ${own ? `<h2 class="sec">Configuración del juego</h2><div class="cfg"><div class="card"><label class="sw"><input type="checkbox" data-j="activo" ${a.activo ? 'checked' : ''}><i></i>Juego activo</label>
      <label class="f" style="margin-top:8px">Premio del día (se ve en la tienda)<input class="in" data-j="premio_texto" maxlength="80" value="${esc(a.premio_texto)}"></label>
      <label class="f" style="margin-top:8px">Regalo de cumpleaños<input class="in" data-j="regalo_cumple" maxlength="80" value="${esc(a.regalo_cumple)}"></label></div>
      <div class="card"><div class="row2"><label class="f">Abre el juego<input class="in" type="time" data-j="abre" value="${a.abre}"></label><label class="f">Cierra (fin del día)<input class="in" type="time" data-j="cierra" value="${a.cierra}"></label></div>
      <div class="row2" style="margin-top:8px"><label class="f">Intentos sin Club<input class="in" type="number" min="1" max="50" data-j="intentos_sin_club" value="${a.intentos_sin_club}"></label><label class="f">Intentos con Club<input class="in" type="number" min="1" max="50" data-j="intentos_club" value="${a.intentos_club}"></label></div>
      <div class="row2" style="margin-top:8px"><label class="f">Minutos para reclamar (sin Club)<input class="in" type="number" min="1" data-j="caduca_min" value="${a.caduca_min}"></label><label class="f">Días guardado (con Club)<input class="in" type="number" min="1" data-j="guardado_dias" value="${a.guardado_dias}"></label></div>
      <p class="note">El marcador se reinicia a la hora de cierre. El premio es para el primer puesto del día.</p></div></div>
    <h2 class="sec">Club</h2><div class="kpis"><div class="kpi"><small>Socios</small><b>${T.total}</b></div><div class="kpi"><small>Nuevos 7 días</small><b>${T.ultimos7}</b></div><div class="kpi"><small>Partidas hoy</small><b>${T.partidas_hoy}</b></div></div>
    <h2 class="sec">Cumpleaños próximos (30 días)</h2><div class="orders">${d.cumples.length ? d.cumples.map(c => `<div class="oc" style="--c:#FF5257"><div class="hd"><b>${esc(c.apodo || 'Socio')}</b><small>${new Date(c.nacimiento + 'T12:00').toLocaleDateString('es-EC', { day: 'numeric', month: 'long' })}</small></div><div class="it"><a href="https://wa.me/${esc(c.telefono)}" target="_blank" rel="noopener" style="color:var(--bone)">+${esc(c.telefono)}</a>${c.regalo_entregado ? ' · regalo entregado' : ''}</div></div>`).join('') : '<div class="empty wide">Sin cumpleaños en los próximos 30 días.</div>'}</div>` : ''}`;
  $('#vf').onsubmit = e => { e.preventDefault(); validar($('#vcode').value); };
  const sc = $('#scan'); if (sc) sc.onclick = scan;
  $('#rf2').onsubmit = async e => { e.preventDefault(); const f = e.target; try { await run(() => api.relampagoCrear(f.t.value, f.d.value, +f.m.value)); toast('Publicado ⚡', { ms: 1500 }); club(v); } catch { /* run ya avisa */ } };
  v.querySelectorAll('[data-rt]').forEach(b => b.onclick = async () => { try { await run(() => api.relampagoTerminar(+b.dataset.rt)); club(v); } catch { /* run ya avisa */ } });
  v.querySelectorAll('[data-j]').forEach(el => el.onchange = () => {
    const k = el.dataset.j, val = el.type === 'checkbox' ? el.checked : el.type === 'number' ? +el.value : el.value;
    clearTimeout(saveT); saveT = setTimeout(async () => { try { await run(() => api.juegoAjustesGuardar({ [k]: val })); toast('Guardado', { ms: 900 }); } catch { club(v); } }, 300);
  });
}
async function validar(code) {
  const out = $('#vres'); if (!out || !code.trim()) return;
  out.innerHTML = '<p class="note">Buscando…</p>';
  let r; try { r = await run(() => api.clubValidar(code)); } catch { out.innerHTML = ''; return; }
  if (!r.tipo) { out.innerHTML = '<p class="err">No se encontró ese código o socio.</p>'; return; }
  const btn = (t, id, label) => `<button class="btn go" type="button" data-c="${t}" data-id="${id}" style="margin-top:8px">${label}</button>`;
  if (r.tipo === 'premio') out.innerHTML = `<div class="oc" style="--c:${r.valido ? '#43D98B' : '#8a817d'}"><div class="hd"><b>Premio ${esc(r.texto)}</b><span class="tg">${r.canjeado ? 'ya entregado' : r.valido ? 'válido' : 'vencido'}</span></div><div class="it">Ganó ${esc(r.apodo || 'Anónimo')} con ${r.puntaje} m el ${fdate(r.dia)}${r.vence ? ' · vence ' + new Date(r.vence).toLocaleString('es-EC') : ''}</div>${r.valido ? btn('premio', r.id, 'Entregar premio') : ''}</div>`;
  else out.innerHTML = `<div class="oc" style="--c:#FFB84D"><div class="hd"><b>⭐ ${esc(r.apodo || 'Socio')}</b><small>+${esc(r.telefono)}</small></div><div class="it">Nació el ${new Date(r.nacimiento + 'T12:00').toLocaleDateString('es-EC', { day: 'numeric', month: 'long', year: 'numeric' })}</div>
    ${r.regalo_disponible ? `<div class="it" style="color:var(--ok);font-weight:800">🎂 Cumpleaños: ${esc(r.regalo_texto)}</div>${btn('cumple', r.id, 'Entregar regalo de cumpleaños')}` : ''}
    ${r.premios.map(p => `<div class="it" style="margin-top:8px">🏆 ${esc(p.texto)} · ${esc(cd(p.codigo))} · vence ${fdate(p.vence)}</div>${btn('premio', p.id, 'Entregar este premio')}`).join('')}
    ${!r.regalo_disponible && !r.premios.length ? '<div class="it">Socio válido. Sin regalos ni premios pendientes: aplica sus descuentos de socio.</div>' : ''}</div>`;
  out.querySelectorAll('[data-c]').forEach(b => b.onclick = async () => { b.disabled = true; try { await run(() => api.clubCanjear(b.dataset.c, +b.dataset.id)); toast('Entregado ✔', { ms: 1800 }); validar(code); } catch { b.disabled = false; } });
}
async function scan() {
  const out = $('#vres'); if (scanStop) { scanStop(); return; }
  let stream; try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }); } catch { out.innerHTML = '<p class="err">No se pudo abrir la cámara. Escribe el código a mano.</p>'; return; }
  const vid = document.createElement('video'); vid.setAttribute('playsinline', ''); vid.muted = true; vid.srcObject = stream; vid.style.cssText = 'width:100%;border-radius:14px;margin-top:10px'; out.innerHTML = ''; out.appendChild(vid); await vid.play();
  const det = new BarcodeDetector({ formats: ['qr_code'] }); let on = true;
  scanStop = () => { on = false; stream.getTracks().forEach(t => t.stop()); vid.remove(); scanStop = null; };
  (async function loop() { while (on) { try { const f = await det.detect(vid); if (f.length) { const code = f[0].rawValue; scanStop(); $('#vcode').value = code; validar(code); return; } } catch { /* siguiente cuadro */ } await new Promise(r => setTimeout(r, 250)); } })();
}
