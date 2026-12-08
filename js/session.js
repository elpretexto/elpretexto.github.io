// Mantiene al socio del Club identificado en este dispositivo (también en la app instalada).
const get = k => { try { return localStorage.getItem(k); } catch { return null; } };
const set = (k, v) => { try { localStorage.setItem(k, v); } catch { /* sin almacenamiento */ } };
export const clubToken = () => { const t = get('pz_club'); return t && /^[0-9a-f]{32}$/.test(t) ? t : null; };
// Mayoría de edad: 30 días; 180 si ya es socio del Club (antes pedía confirmar cada día).
export const ageTtl = () => (clubToken() ? 180 : 30) * 864e5;

export function initSession(base = './') {
  // Token que llega en el enlace (#t=…) al abrir la app instalada o desde WhatsApp.
  try {
    const t = new URLSearchParams(location.hash.slice(1)).get('t');
    if (t && /^[0-9a-f]{32}$/.test(t)) { set('pz_club', t); history.replaceState(null, '', location.pathname + location.search); }
  } catch { /* nada */ }
  try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch { /* nada */ }
  // Si es socio, la app que instale abrirá ya identificada: el manifiesto lleva su token en start_url.
  const t = clubToken(); if (!t) return;
  try {
    const link = document.querySelector('link[rel="manifest"]'); if (!link) return;
    const root = new URL(base, location.href).href;
    fetch(link.href).then(r => r.json()).then(m => {
      m.start_url = root + '#t=' + t; m.scope = root; m.id = root;
      m.icons = (m.icons || []).map(i => ({ ...i, src: new URL(i.src, root).href }));
      link.href = URL.createObjectURL(new Blob([JSON.stringify(m)], { type: 'application/manifest+json' }));
    }).catch(() => {});
  } catch { /* nada */ }
}
