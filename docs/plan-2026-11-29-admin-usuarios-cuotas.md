---
fecha: 2026-11-29
objetivo: Panel interno para inscribir usuarios y registrar a mano sus cuotas mensuales (React + API serverless en Vercel + MongoDB Atlas)
cwd: d:\front\userAdmin
---

# Plan: Admin de usuarios con inscripción y control de cuotas mensuales

## 1. Entendimiento del objetivo

- **Qué:** un panel web interno con dos funciones en la fase 1:
  1. **Inscripción de usuarios:** el staff carga a la persona con un formulario.
  2. **Admin de cuotas mensuales:** el staff registra a mano quién pagó cada mes (efectivo o transferencia) y ve quién está al día y quién debe.
- **Fase 2 (no entra ahora):** login para los administradores.
- **Quién lo usa:** el equipo interno o staff.
- **Stack:** React 19, Vite 8 y Tailwind v4, que ya están instalados. El backend son funciones serverless en `/api` dentro del **mismo proyecto de Vercel**, con **MongoDB Atlas** (el connection string ya existe).
- **Diseño:** responsive equilibrado entre desktop y mobile. Los mockups salen de Stitch.

## 2. Información faltante y supuestos

- [Supuesto: el idioma de la UI es español, la moneda se muestra como `$ 1.500` y la zona horaria es America/Montevideo.]
- [Supuesto: cada usuario tiene su **propio monto de cuota**, editable. Al registrar un pago se precarga ese monto, pero se puede cambiar.]
- [Supuesto: **"moroso"** significa que el mes vigente sigue impago después del día 10, o que debe 2 o más meses. **"Pendiente"** significa que el mes vigente está impago y todavía no se considera moroso. Es una regla de negocio y conviene confirmarla.]
- [Supuesto: el **documento** es único y sirve para detectar inscripciones duplicadas.]
- [Supuesto: la baja es lógica (`estado: inactivo`), no se borra nada. Los inactivos no generan deuda.]
- [Supuesto: el connection string se guardará como `MONGODB_URI` en las variables de entorno de Vercel y en `.env.local`.]
- **Verificado:** el proyecto es un scaffold limpio. Tiene `src/App.jsx`, `main.jsx` e `index.css`, y no tiene router, carpeta `api/` ni repo git.

## 3. Plan de trabajo

**Modelo de datos (MongoDB)**

- `members`: `nombre`, `apellido`, `documento` (índice único), `email`, `telefono`, `fechaNacimiento`, `fechaAlta`, `cuotaMensual`, `estado` (activo/inactivo), `notas`, `createdAt` y `updatedAt`.
- `payments`: `memberId`, `periodo` ("YYYY-MM"), `monto`, `fechaPago`, `medio` (efectivo/transferencia/otro), `nota` y `createdAt`. Lleva un **índice único `(memberId, periodo)`** para que un mismo mes no se pueda pagar dos veces.

**API (Vercel Functions, `/api`)**

- `GET/POST /api/members` lista los usuarios (con búsqueda, filtros y paginación) y crea nuevos.
- `GET/PATCH /api/members/[id]` devuelve el detalle de un usuario, lo edita o lo da de baja.
- `GET /api/payments?periodo=YYYY-MM` y `GET /api/payments?memberId=...` consultan pagos.
- `POST /api/payments` registra un pago y `DELETE /api/payments/[id]` lo deshace.
- `GET /api/summary?periodo=YYYY-MM` devuelve los KPIs del mes y la lista de pendientes y morosos.

**Bloques (orden y dependencias)**

| Bloque | Contenido | Depende de |
|---|---|---|
| **A** | Sistema de diseño y layout (tokens, fuentes, sidebar, navegación responsive, Button, Badge, Input, Modal, Toast) y router (`react-router`) | Mockups de Stitch |
| **B** | Backend base: `/api`, conexión a Mongo cacheada, validación de inputs, índices, `vercel.json`, desarrollo local con `vercel dev`, `.env.local` | Nada (se puede adelantar) |
| **C** | Usuarios: formulario de inscripción, listado con búsqueda y filtros, detalle y edición | A + B |
| **D** | Cuotas: vista del mes, modal "Registrar pago", deshacer pago, historial de 12 meses en el detalle | A + B + C |
| **E** | Resumen (dashboard), deploy a Vercel y protección temporal del acceso | C + D |
| *Fase 2* | Login de administradores | E |

## 4. Casos límite y riesgos

- **⚠️ Sin login, la API queda pública en internet.** Cualquiera con la URL podría leer datos personales. Como mitigación en la fase 1 propongo activar la **Deployment Protection** de Vercel (protección por password), o usar una API key compartida en un header. Se decide en el Bloque E.
- **Conexiones a Mongo en serverless:** hay que cachear el cliente a nivel de módulo para no agotar las conexiones del cluster M0. En Atlas, Network Access tiene que permitir `0.0.0.0/0`, porque Vercel no tiene IPs fijas.
- **Pago duplicado:** el índice único y la respuesta 409 lo frenan, y la UI muestra "Este mes ya está registrado".
- **Fechas y zona horaria:** el `periodo` se guarda como string "YYYY-MM" y no se deriva de un `Date` en UTC. Así se evita que el día 1 a la madrugada caiga en el mes anterior.
- **Meses anteriores a la fecha de alta:** no cuentan como deuda.
- **Cambios de monto de cuota:** los pagos guardan su propio `monto`, así que el historial no cambia.
- **Documento duplicado:** devuelve 409 y el formulario muestra el error junto al campo.
- **Validación:** se valida en el cliente y también en el servidor, porque nunca hay que confiar solo en el front. Además se sanitiza la búsqueda (regex escapado) para evitar inyección NoSQL.
- **Exportación de Stitch:** el código puede venir con Tailwind v3 o con HTML suelto. Lo voy a adaptar a componentes y a Tailwind v4 en lugar de pegarlo tal cual.

## 5. Criterios de calidad

- Se puede inscribir a un usuario, verlo en el listado y encontrarlo por nombre o documento.
- Se puede registrar un pago del mes, y después verlo en el detalle y en el resumen. Deshacer el pago lo revierte.
- No se puede registrar dos veces el mismo mes ni inscribir dos veces el mismo documento.
- Los KPIs del resumen coinciden con los datos reales de Mongo.
- Funciona igual de bien en 390px y en 1280px. En mobile no hay scroll horizontal y la tabla se convierte en cards.
- Cumple WCAG AA: hay labels, foco visible, contraste suficiente y los badges usan texto además de color.
- No hay secretos en el bundle del front: `MONGODB_URI` solo existe en el servidor, sin prefijo `VITE_`.
- Hay estados de carga, de vacío y de error en cada vista.
- Queda **incompleto** si falta alguno de estos puntos, si los pagos dependen solo del estado del front o si el deploy en Vercel no funciona.

## 6. Plan de arranque

**Bloque A en pausa** hasta tener los mockups de Stitch. El prompt está en `docs/stitch-prompt-2026-11-29-admin-usuarios-cuotas.md`.

**Mientras tanto se puede adelantar el Bloque B (backend)**, que no depende del diseño:

1. Instalar `mongodb` y crear `api/_lib/db.js` con el cliente cacheado.
2. Crear `api/_lib/validate.js` con la validación de `member` y `payment`, sin librerías extra.
3. Crear los endpoints `members`, `members/[id]`, `payments`, `payments/[id]` y `summary`.
4. Crear el script `scripts/create-indexes.js`, que arma los índices únicos.
5. Agregar `vercel.json` (SPA fallback, para que `/api` no choque con el router), `.env.example` y `.env.local` en `.gitignore`.
6. Dejar documentado el desarrollo local con `npx vercel dev`.
7. Probar con `curl` el alta de un usuario, el pago, el pago duplicado (409) y el summary.

**Antes de arrancar necesito:**

- Confirmación para adelantar el Bloque B.
- Confirmación de la regla de "moroso" (ver supuestos).
- Que pegues el `MONGODB_URI` vos mismo en `.env.local` (no lo compartas en el chat).

## 7. Revisión del plan

- **Contra los requisitos:** cubre la inscripción (Bloque C) y la admin manual de cuotas (Bloque D). React y el backend viven en el mismo proyecto de Vercel con Mongo. El login queda explícitamente para la fase 2, sin adelantarlo.
- **Lo que no se agregó:** cobro online, roles, emails y exportaciones. Ninguno se pidió.
- **Punto débil a conocer:** la exposición pública de la API mientras no haya login. Por eso la mitigación queda incluida en el Bloque E.
- **Riesgo de re-trabajo:** el esquema de `payments` (con `periodo` como string más el índice único) es la decisión más difícil de cambiar después. Conviene validarlo ahora.
- **Para la fase 2:** la API ya queda centralizada, así que sumar el login (por ejemplo con JWT en cookie httpOnly y un middleware en `/api`) no obliga a reestructurar nada.

---

## Avance

### 2026-11-29 — Bloque B (backend) ✅
- API completa en `api/` (members, payments, summary) y servidor local en `scripts/dev-api.js` (`npm run dev:api`). Vite hace proxy de `/api`.
- Los índices únicos se crean solos en la primera conexión, así que no hace falta correr un script aparte.
- **Regla de moroso ajustada:** cada mes vence el día 10. El mes de alta vence como mínimo 10 días después de la inscripción, para que quien se inscribe después del día 10 no quede moroso al instante.
- Se probaron 38 casos contra una MongoDB en memoria (altas, duplicados, validación, inyección, estados, KPIs, filtros, paginación, deshacer pago, baja) y pasaron todos. Lint y build también pasan, y el bundle no contiene referencias a Mongo.
- 2026-11-30: conexión alineada con los otros proyectos (una sola `MONGODB_URI` en `.env` con la base en el path, DNS forzado, `getCollections()`, timeout de 5 s). Pendiente del usuario: `MONGODB_URI` en `.env`. Después, mockups de Stitch → Bloque A.

### 2026-11-30 — Deploy y login simple (adelantado de la fase 2)
- Vercel publica desde GitHub (`danielCarlosRodriguez/userAdmin`) en `user-admin-lemon.vercel.app`. `MONGODB_URI` está cargada y la API conecta a Atlas.
- Login con una contraseña compartida (`ADMIN_PASSWORD`) y una cookie firmada con HMAC (`SESSION_SECRET`), httpOnly, Secure, SameSite=Strict, de 12 h. Todos los endpoints quedan cerrados por defecto en `handler()`. Hay un freno de 5 intentos cada 15 min por IP (colección `login_attempts` con TTL).
- 52 pruebas OK (14 de autenticación y 38 de negocio). La pantalla de login se hace en el Bloque A.

### 2026-11-30 — Bloque A (sistema de diseño + layout + login) ✅
- El diseño de Stitch se usó solo como referencia visual. Paleta "Índigo sereno" (inspirada en Linear) y Hanken Grotesk, definidas como tokens en `src/index.css` (`@theme` de Tailwind v4).
- Componentes en `src/components/ui/`: Button, EstadoBadge, Field/Input/Select/Textarea, Card/StatCard, DataTable (tabla en escritorio y tarjetas en celular), Modal (hoja inferior en celular), Toast, EmptyState, PageHeader, Spinner.
- Layout: barra lateral en escritorio (≥1024 px). En celular, barra superior con menú desplegable y botón flotante "Inscribir".
- Login conectado a `/api/auth`, rutas privadas con `RequireAuth`, y cualquier 401 devuelve al login.
- `/estilo` muestra los componentes con datos de ejemplo. Solo existe en desarrollo y no entra en el build.
- QA con navegador en 1280 y 390 px: login (contraseña incorrecta y correcta, vuelve a la ruta pedida), menú móvil, modal con Escape, cerrar sesión. Sin desborde horizontal, lint limpio.

### 2026-11-30 — Bloque C (usuarios) ✅
- `/usuarios`: búsqueda con espera de 300 ms, filtros (Activos / Dados de baja / Todos y estado de cuota) y paginación de a 20. Todo queda en la URL. Filas de morosos resaltadas. En celular la tabla pasa a tarjetas.
- `/usuarios/nuevo` y `/usuarios/:id/editar`: un mismo formulario con validación en el cliente igual a la del servidor. Los errores del servidor (422 por campo, 409 por documento repetido) se marcan en el campo y el foco va al primero. "1.500" se interpreta como 1500.
- `/usuarios/:id`: datos, cuota del mes (estado, meses adeudados, deuda estimada), grilla de 12 meses por año, pagos registrados, y dar de baja (con confirmación) o reactivar.
- QA con navegador sobre una base en memoria: alta, validación, duplicado, búsqueda, filtros, paginación, edición, baja y reactivación, y un ID inexistente. Sin desborde en 1280 ni en 390 px.

### 2026-11-30 — Datos de ejemplo en Atlas
- `npm run seed:demo` carga 30 socios ficticios (cédulas con dígito verificador válido, teléfonos 09X, emails @ejemplo.com.uy) y su historial de pagos: 17 al día, 4 pendientes, 7 morosos y 2 dados de baja. Quedan marcados con `demo: true`.
- `npm run seed:demo:borrar` quita solo los de ejemplo y sus pagos. Ya están cargados en Atlas (base `userAdmin`): 30 socios y 170 pagos.

### 2026-11-30 — Bloque D (cuotas) ✅
- `/cuotas?periodo=&ver=`: selector de mes (no pasa del actual), barra "pagaron X de Y" y total recaudado, pestañas Sin pagar / Pagados / Todos con contadores, búsqueda local. Los que más deben aparecen primero.
- Ventana "Registrar pago" (mes, monto con aviso si difiere de la cuota, fecha, medio y nota) y "Anular pago" con confirmación.
- En el detalle del usuario: "Registrar pago de <mes>" propone el mes impago más viejo, y cada pago registrado se puede anular.
- QA con navegador: registrar, verificar contadores y recaudado, anular, navegar meses, pago duplicado (409 con mensaje en la ventana). Sin desborde en 1280 ni en 390 px.

### 2026-11-30 — Bloque E (resumen) ✅
- `/` (Resumen), con selector de mes:
  - Indicadores: activos y cuántos ya pagaron, al día, pendientes, y morosos con su deuda total (solo la de morosos).
  - "Para cobrar": morosos y pendientes ordenados por meses adeudados, con teléfono y botón de registrar pago.
  - Recaudado contra lo esperado, con desglose por medio de pago (para cuadrar la caja).
  - Últimos pagos del mes.
- Se borró la página temporal "En construcción": todas las pantallas del plan están hechas.
- QA con navegador: registrar desde el resumen actualiza el recaudado y los últimos pagos. Navegación de meses. Sin desborde en 1280 ni en 390 px.

**Pendiente a futuro (fase 2):** un usuario por persona del staff en lugar de la contraseña compartida. Cuando estén los socios reales, borrar los de ejemplo con `npm run seed:demo:borrar`.

### 2026-11-30 — Planes (Normal, Promo, VIP…) ✅
- Decisiones del usuario: el plan fija la cuota, todo usuario tiene plan, y cada plan tiene nombre, precio, descripción y color.
- API: `/api/plans` (listar con conteo, crear, editar, archivar, eliminar solo si no está en uso). Los usuarios llevan `planId`, y alta y edición copian el precio del plan a `cuotaMensual`. Un plan archivado no se asigna a nuevos usuarios, salvo que el usuario ya lo tenga.
- Pantalla `/planes` (tarjetas con precio, descripción y usuarios activos, editar con aviso de a cuántos afecta un cambio de precio, archivar, eliminar). Selector de plan en el formulario de usuario. Columna, filtro y etiqueta de plan en la lista y el detalle.
- Migración `npm run migrar:planes`: creó Promo $1.200, Normal $1.500, Familiar $1.800 y VIP $2.000 y asignó los 30 socios de Atlas según lo que ya pagaban. Ninguna cuota cambió.
- QA: 18 pruebas nuevas de API (todas OK, junto con las anteriores) y recorrido completo en navegador en 1280 y 390 px.
