# Base de datos de El Pretexto (Supabase)

Proyecto Supabase compartido (`corestudio`). Todo vive en el schema **`pretexto`**; no se toca nada de otros negocios.

## Seguridad
- Todas las tablas tienen RLS activo **sin políticas** y sin permisos para `anon`/`authenticated`.
- El acceso es solo por funciones `SECURITY DEFINER` del schema `pretexto`.
- La llave `anon` en `js/api.js` es pública por diseño; no hay secretos en este repo.
- El personal se define en `pretexto.staff` (roles `dueno` / `despachador`). Un usuario de otro negocio con login válido no ve nada aquí.

## Tablas
`staff`, `categorias`, `productos`, `ajustes`, `pedidos`, `pedido_lineas`, `eventos`.

## Funciones
- Públicas: `catalogo()`, `estado_tienda()`, `evento_registrar()`, `pedido_crear()` (valida horario, ley seca, stock, mínimo, precios, regla de cigarrillos y límite de 4 pedidos/hora por teléfono).
- Personal: `yo`, `pedidos_lista`, `pedido_estado`, `productos_admin`, `producto_stock`.
- Solo dueño: `producto_guardar`, `producto_borrar`, `config_guardar`, `equipo_lista`, `equipo_guardar`, `resultados`.

Migraciones aplicadas: `pretexto_01` … `pretexto_05` (ver historial de migraciones del proyecto).

## Primer dueño
1. Supabase → Authentication → Users → crear usuario (correo + contraseña).
2. SQL Editor:
```sql
insert into pretexto.staff (user_id, nombre, rol)
select id, 'Nombre', 'dueno' from auth.users where email = 'correo@ejemplo.com';
```
3. Dueño agrega después al personal desde Panel → Equipo.

## Requisito
Settings → API → **Exposed schemas**: agregar `pretexto` (sin quitar los demás).
