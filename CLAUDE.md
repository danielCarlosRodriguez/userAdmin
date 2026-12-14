# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Proyecto

Panel interno (interfaz en español, Uruguay) para inscribir usuarios y registrar sus cuotas mensuales. Front con React 19 + Vite + Tailwind v4, API con Vercel Functions en `api/`, base en MongoDB Atlas. El código, los comentarios, los textos de la interfaz y los mensajes de commit van en español.

## Comandos

- `npm run dev`: Vite en http://localhost:5173. Un plugin de `vite.config.js` levanta también la API local (`scripts/dev-api.js`, puerto 3001) y redirige `/api` hacia ella. Si la API ya está corriendo, la reutiliza.
- `npm run dev:api`: solo la API local (se reinicia sola si cambia algo en `api/`).
- `npm run build` / `npm run preview`
- `npm run lint`: oxlint (`.oxlintrc.json`, plugins react y oxc).
- `npm run seed:demo` / `npm run seed:demo:borrar`: cargan / quitan 30 usuarios ficticios (marcados con `demo`) en la base de `MONGODB_URI`.
- `npm run migrar:planes` (simulación) / `npm run migrar:planes -- --aplicar`: asignan plan a los usuarios cargados antes de que existieran los planes.

No hay tests.

Variables de entorno (`.env`, no hay archivo de ejemplo: la lista está en el README): `MONGODB_URI` (el nombre de la base va en el path), `SESSION_SECRET` (mínimo 32 caracteres), `GOOGLE_CLIENT_ID` y `ADMIN_EMAIL` (el dueño, siempre administrador). Opcionales: `APP_TIMEZONE` (por defecto America/Montevideo) y `DIA_LIMITE_PAGO` (por defecto 10). Nunca usar el prefijo `VITE_` para estas variables.

## Arquitectura

### API (`api/`)
- **Límite de 12 funciones** (plan gratuito de Vercel): cada archivo de ruta en `api/` es una función y hoy hay 12. Antes de agregar un endpoint, sumarlo a un archivo existente (un método más, un parámetro `?id=` o una acción en `api/auth/[accion].js`) en lugar de crear un archivo nuevo, o el deploy falla.
- Ruteo por archivos, como en Vercel: cada archivo exporta funciones `GET`/`POST`/`PATCH`/`DELETE` que reciben un `Request` web y devuelven un `Response`. `[id].js` es un segmento dinámico; los archivos y carpetas que empiezan con `_` no son rutas. `scripts/dev-api.js` reproduce este ruteo en local (las rutas estáticas tienen prioridad sobre las dinámicas).
- Todo endpoint se envuelve en `handler()` de `api/_lib/http.js`: exige sesión por defecto (para abrir uno hay que pasar `{ public: true }`; solo lo hacen los de `/api/auth/*` y `/api/inscripcion`), limita por rol con `{ roles: ["admin"] }` (403), le pasa al handler `(request, { staff })` con el integrante logueado, y traduce `HttpError(status, message, details)` y los errores de clave duplicada de Mongo (11000 → 409) a JSON `{ error, details? }`. Los errores de validación son 422 con `details` por campo.
- Autenticación: solo con Google. El botón (Google Identity Services) devuelve un ID token que `POST /api/auth/google` (`api/auth/[accion].js`) verifica con las claves públicas de Google (`api/_lib/google.js`, sin librerías). Solo entran las personas de la colección `staff` (el equipo) y el dueño `ADMIN_EMAIL`. La cookie firmada `ua_session` (12 h) guarda `sid` (id del integrante) y `sv` (versión de sesión); `sessionStaff()` en `api/_lib/auth.js` lee el integrante de la base en cada request, así que un cambio de rol o una baja rige al instante (al desactivar, `sv` sube y corta sus sesiones). Los emails se comparan con `emailKey()` (en Gmail no cuentan los puntos ni el `+algo`).
- Roles (`api/_lib/staff.js` → `ROLES`, replicado en `src/lib/roles.js`): `admin` (todo) y `operador` (usuarios y cuotas; ve los planes pero no los modifica, no ve el equipo). Nadie puede cambiar su propio rol ni quitarse el acceso, y el dueño no se puede modificar y queda oculto en `GET /api/staff` para todos menos él mismo.
- `api/_lib/db.js`: cliente de Mongo cacheado en `globalThis`, DNS público forzado (8.8.8.8 / 1.1.1.1) para `mongodb+srv` en routers GPON, e índices idempotentes creados una vez por cold start. Usar `getCollections()` → `{ members, payments, plans, staff, solicitudes }`.
- Inscripción pública: `api/inscripcion.js` (público, con límite por IP y campo trampa `sitio`) guarda en `solicitudes` con estado `pendiente`; nunca crea usuarios. `api/solicitudes/[id].js` las aprueba (crea el usuario con `crearMiembro()` de `api/_lib/miembros.js`, la misma función que usa `POST /api/members`) o descarta.
- Las fechas son strings en la zona horaria del negocio: períodos `"YYYY-MM"` y fechas `"YYYY-MM-DD"` (`api/_lib/periodo.js`). No usar fechas en UTC del servidor.
- El estado de cuota se calcula, no se guarda: `estadoCuota()` en `api/_lib/cuotas.js` deriva `al_dia` / `pendiente` / `moroso` (además de `inactivo` y `no_aplica`) a partir de la `fechaAlta` del usuario y sus pagos hasta un período. Un mes impago vence pasado el día `DIA_LIMITE_PAGO` (el mes de alta, como mínimo `DIA_LIMITE_PAGO` días después de la inscripción). Los pagos son únicos por `(memberId, periodo)`.
- Planes: cada usuario tiene `planId`, y `cuotaMensual` es una copia del precio del plan. Si cambia el precio de un plan (`api/plans/[id].js`), se actualiza la `cuotaMensual` de sus usuarios; los pagos ya registrados conservan su `monto`. Un plan archivado (`activo: false`) no se puede asignar a usuarios nuevos, pero quienes ya lo tienen lo conservan (`planAsignable()`).
- Promos (`api/_lib/promos.js`): un plan con `duracionMeses` y `planSiguienteId` vence (`esPromo()`). Al asignarlo, el usuario recibe una copia en `member.promos` (`{ precio, desde, hasta, planSiguienteId, aplicada }`). `aplicarVencimientos()` se llama al principio de los endpoints que muestran cuotas y pasa al plan siguiente a quienes ya terminaron (no hay cron). La cuota depende del mes: usar `cuotaDelMes()` (`api/_lib/cuotas.js`, replicada en `src/lib/cuotas.js`), nunca `cuotaMensual` directo para calcular deuda o montos.
- `toMember` / `toPayment` / `toPlan` convierten los documentos de Mongo al formato de la API (`_id` → `id`, ObjectId → string).

### Front (`src/`)
- `src/lib/api.js`: `api(path, { method, body, signal })` hace fetch a `/api${path}`, lanza `ApiError(status, message, details)` y, ante un 401 fuera de `/auth`, dispara el evento `ua:unauthorized` en `window`, que `AuthContext` usa para volver al login.
- `AuthContext` expone `{ status, user, googleClientId, loginGoogle, logout }`; `user.rol` decide qué se muestra (`esAdmin()` de `src/lib/roles.js`).
- `src/lib/useApi.js`: hook para GET que devuelve `{ data, error, loading, reload }` y conserva los datos anteriores mientras recarga.
- Rutas en `src/App.jsx` (react-router v8): `/login` e `/inscripcion` (formulario para el cliente, mobile first) son públicas; el resto pasa por `RequireAuth` dentro de `AppLayout`, y `/planes` y `/equipo` además por `SoloAdmin`. El menú filtra sus ítems por `roles`. Ocultar en el front es solo comodidad: el permiso real lo controla la API. `/estilo` es una muestra de componentes que solo existe en desarrollo (no entra en el build de producción).
- La validación del cliente en `src/lib/validarUsuario.js` replica `api/_lib/validate.js`, y los colores de plan de `src/lib/planes.js` replican `COLORES_PLAN` de la API: mantenerlos sincronizados.
- Los tokens de diseño están en el `@theme` de `src/index.css` (por ejemplo `bg-accent`, `text-muted`, `bg-ok-bg`, `text-bad`); usarlos en lugar de colores sueltos. Los componentes base compartidos están en `src/components/ui/`. Los listados tienen una tabla para escritorio y tarjetas para mobile.

### Despliegue
Vercel: `vercel.json` redirige todo lo que no sea `/api/` a `index.html` (SPA). En MongoDB Atlas, Network Access tiene que permitir `0.0.0.0/0`.

## Convenciones

Mensajes de commit: `tipo [Ámbito] | descripción en español` (por ejemplo `feat [Planes] | ...`, `fix [Usuarios] | ...`, `style [Usuarios] | ...`).
