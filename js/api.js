// Conexión a Supabase. Proyecto compartido: todo El Pretexto vive en el schema "pretexto".
// La llave "anon" es pública por diseño; la seguridad real está en RLS + funciones SECURITY DEFINER (ver supabase/pretexto.sql).
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm';

export const SUPABASE_URL = 'https://jukpaqtriemqvxormrgb.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imp1a3BhcXRyaWVtcXZ4b3JtcmdiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTAzODY1ODQsImV4cCI6MjEwNTk2MjU4NH0.4PPIVK2HvvgwrGEtNVn7CozqDCldvlFWnK2rpgrOmHE';

export const sb = createClient(SUPABASE_URL, SUPABASE_KEY, {
  db: { schema: 'pretexto' },
  auth: { persistSession: true, autoRefreshToken: true, storageKey: 'pz-auth' }
});

// Error de negocio (la función rechazó el pedido: cerrado, sin stock, mínimo…) vs. error de red.
async function call(fn, args = {}, ms = 12000) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms);
  try {
    const { data, error } = await sb.rpc(fn, args).abortSignal(ctl.signal);
    if (error) { const e = new Error(error.message || 'Error'); e.biz = error.code === 'P0001'; e.auth = /JWT|permission denied|not authorized/i.test(error.message || ''); throw e; }
    return data;
  } catch (e) {
    if (e.biz !== undefined) throw e;
    const n = new Error('Sin conexión'); n.biz = false; throw n;
  } finally { clearTimeout(t); }
}

export const api = {
  catalogo: () => call('catalogo', {}, 6000),
  evento: (sesion, nombre) => call('evento_registrar', { p_sesion: sesion, p_nombre: nombre }, 5000),
  pedidoCrear: o => call('pedido_crear', {
    p_nombre: o.name, p_telefono: o.phone, p_modo: o.mode, p_zona: o.zone || null, p_direccion: o.address || null,
    p_geo: o.geo || null, p_pago: o.pay, p_efectivo: o.cashWith || null, p_lineas: o.lines
  }, 15000),
  yo: () => call('yo'),
  pedidosLista: (h = 72) => call('pedidos_lista', { p_horas: h }),
  pedidoEstado: (id, estado) => call('pedido_estado', { p_id: id, p_estado: estado }),
  productosAdmin: () => call('productos_admin'),
  productoStock: (id, stock, agotado) => call('producto_stock', { p_id: id, p_stock: stock, p_agotado: agotado }),
  productoGuardar: d => call('producto_guardar', { p_d: d }),
  productoBorrar: id => call('producto_borrar', { p_id: id }),
  configGuardar: d => call('config_guardar', { p_data: d }),
  equipoLista: () => call('equipo_lista'),
  equipoGuardar: (correo, nombre, rol, activo) => call('equipo_guardar', { p_correo: correo, p_nombre: nombre, p_rol: rol, p_activo: activo }),
  resultados: () => call('resultados', {}, 20000),
  // Club y juegos
  juegoEstado: (disp, token) => call('juego_estado', { p_dispositivo: disp, p_token: token || null }, 8000),
  juegoIniciar: (disp, token, apodo) => call('juego_iniciar', { p_dispositivo: disp, p_token: token || null, p_apodo: apodo }, 10000),
  juegoTerminar: (id, disp, puntaje) => call('juego_terminar', { p_id: id, p_dispositivo: disp, p_puntaje: puntaje }, 10000),
  socioRegistrar: (tel, nac, apodo, acepto) => call('socio_registrar', { p_telefono: tel, p_nacimiento: nac, p_apodo: apodo || null, p_acepto: acepto }, 10000),
  socioTarjeta: token => call('socio_tarjeta', { p_token: token }, 8000),
  premioRevelar: (disp, token) => call('premio_revelar', { p_dispositivo: disp, p_token: token || null }, 8000),
  clubPanel: () => call('club_panel'),
  clubValidar: codigo => call('club_validar', { p_codigo: codigo }),
  relampagoCrear: (t, d, m) => call('relampago_crear', { p_titulo: t, p_detalle: d || null, p_minutos: m }),
  relampagoTerminar: id => call('relampago_terminar', { p_id: id }),
  clubCanjear: (tipo, id) => call('club_canjear', { p_tipo: tipo, p_id: id }),
  juegoAjustesGuardar: d => call('juego_ajustes_guardar', { p_d: d })
};
