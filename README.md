# userAdmin

Panel interno para inscribir usuarios y registrar sus cuotas mensuales.
Frontend: React 19, Vite y Tailwind v4. API: Vercel Functions (`/api`). Base de datos: MongoDB Atlas.

## Puesta en marcha local

1. `npm install`
2. Crear un archivo `.env` con estas variables (en Vercel, las mismas en Settings → Environment Variables). Nunca usar el prefijo `VITE_`: quedarían expuestas en el navegador.
   - `MONGODB_URI`: connection string de MongoDB Atlas. El nombre de la base va en el path (`...mongodb.net/userAdmin?...`).
   - `SESSION_SECRET`: clave para firmar la cookie de sesión, de al menos 32 caracteres. Se genera con `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`.
   - `GOOGLE_CLIENT_ID`: ver [Login con Google](#login-con-google).
   - `ADMIN_EMAIL`: tu cuenta de Google (el dueño).
   - Opcionales: `APP_TIMEZONE` (por defecto `America/Montevideo`) y `DIA_LIMITE_PAGO` (por defecto `10`).
3. `npm run dev` levanta todo junto y se entra por http://localhost:5173:
   - el front (Vite), que redirige `/api` a la API local;
   - la API local en http://localhost:3001, que se reinicia sola si cambia algo en `api/` y se apaga con Ctrl+C.

   `npm run dev:api` levanta solo la API (por ejemplo, para probarla con curl). Si ya está corriendo, `npm run dev` la reutiliza.

**Datos de ejemplo:** `npm run seed:demo` carga 30 socios ficticios con pagos y `npm run seed:demo:borrar` los quita. Usan la base de `MONGODB_URI`.

Alternativa: `npx vercel dev` (requiere `vercel login` y `vercel link`).

> En MongoDB Atlas → Network Access hay que permitir `0.0.0.0/0`, porque Vercel no usa IPs fijas.
> `api/_lib/db.js` fuerza el DNS 8.8.8.8 / 1.1.1.1 para resolver `mongodb+srv://` en routers GPON (igual que en Clara / escanerMan).

## Autenticación

Todos los endpoints exigen sesión, salvo los de `/api/auth/*`. Sin sesión responden **401**. Se controla en `handler()` ([api/_lib/http.js](api/_lib/http.js)), así que un endpoint nuevo nace protegido. Para abrir uno hay que pasar `{ public: true }` explícitamente.

| Método | Ruta | Descripción |
|---|---|---|
| POST | `/api/auth/google` | `{ credential }` (el ID token del botón de Google). Si la cuenta está en el equipo, deja una cookie `ua_session` (httpOnly, Secure, SameSite=Strict) que dura 12 h. Si no, **403** |
| POST | `/api/auth/logout` | Borra la cookie |
| GET | `/api/auth/me` | `{ authenticated, user, googleClientId }` |

- Se entra solo con Google. La API verifica la firma del token con las claves públicas de Google ([api/_lib/google.js](api/_lib/google.js)); el front no decide quién entra.
- Solo entran las personas del **equipo** (colección `staff`), y el dueño (`ADMIN_EMAIL`), que siempre entra como administrador, no se puede bloquear y no aparece en la lista de Equipo para el resto (solo lo ve él mismo).
- En cada request se lee el integrante de la base: si un administrador le cambia el rol o le quita el acceso, rige al instante.
- Si falta `SESSION_SECRET`, la API responde 500: queda cerrada, nunca abierta.

### Roles

| Rol | Puede |
|---|---|
| Administrador (`admin`) | Todo: usuarios, cuotas, planes y el equipo |
| Operador (`operador`) | Inscribir y editar usuarios, registrar y anular pagos. Ve los planes al inscribir, pero no los crea ni edita |

Un endpoint se limita con `handler(fn, { roles: ["admin"] })` (los demás reciben **403**). Nadie puede cambiarse su propio rol ni quitarse el acceso, y el dueño no se puede tocar: así siempre queda al menos un administrador.

### Login con Google

Es gratis. Una sola vez, en [Google Cloud Console](https://console.cloud.google.com/):

1. Crear un proyecto (o usar uno existente).
2. **APIs y servicios → Pantalla de consentimiento de OAuth**: tipo *Externo*, nombre de la app y email de soporte. Solo se usan los datos básicos (email, nombre y foto), así que no requiere verificación de Google. Publicar la app ("En producción"); si queda en *Prueba*, solo entran los usuarios de prueba que agregues ahí.
3. **Credenciales → Crear credenciales → ID de cliente de OAuth**, tipo *Aplicación web*. En **Orígenes autorizados de JavaScript** agregar `http://localhost`, `http://localhost:5173` y el dominio de producción (ej. `https://tu-app.vercel.app`). No hace falta URI de redireccionamiento ni el *client secret*.
4. Copiar el **ID de cliente** en `GOOGLE_CLIENT_ID` (en `.env` y en Vercel).

## API

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/members?q=&estado=&cuota=&periodo=&page=&limit=` | Listado con búsqueda, filtros y estado de cuota |
| POST | `/api/members` | Inscripción |
| GET | `/api/members/:id` | Detalle, estado de cuota e historial de pagos |
| PATCH | `/api/members/:id` | Edición parcial. Para dar de baja se envía `{ "estado": "inactivo" }` |
| GET | `/api/payments?periodo=YYYY-MM` o `?memberId=` | Pagos |
| POST | `/api/payments` | Registrar pago: `{ memberId, periodo, monto?, fechaPago?, medio, nota? }` |
| DELETE | `/api/payments?id=...` | Deshacer pago |
| GET | `/api/summary?periodo=YYYY-MM` | KPIs del mes y estado de cada usuario activo |
| GET | `/api/plans` | Planes con la cantidad de usuarios activos de cada uno |
| POST | `/api/plans` | Crear plan: `{ nombre, precio, descripcion?, color? }` |
| PATCH | `/api/plans/:id` | Editar. Si cambia el precio, se actualiza la cuota de sus usuarios. Archivar: `{ "activo": false }` |
| DELETE | `/api/plans/:id` | Eliminar (solo si nadie lo tiene; si no, archivar) |
| GET | `/api/staff` | Equipo: quiénes pueden entrar y con qué rol (solo admin) |
| POST | `/api/staff` | Agregar: `{ email, nombre?, rol }` (solo admin) |
| PATCH | `/api/staff/:id` | `{ nombre?, rol?, activo? }`. `{ "activo": false }` le quita el acceso y corta sus sesiones (solo admin) |
| DELETE | `/api/staff/:id` | Quitar del equipo (solo admin) |
| GET | `/api/inscripcion` | **Pública.** Planes activos para el formulario de inscripción |
| POST | `/api/inscripcion` | **Pública.** Deja una solicitud pendiente: `{ nombre, apellido, documento, telefono, email?, fechaNacimiento?, planId, comentario? }` |
| GET | `/api/solicitudes?estado=pendiente\|aprobada\|descartada` | Solicitudes del formulario. `?conteo=1` devuelve solo cuántas hay pendientes |
| PATCH | `/api/solicitudes/:id` | `{ accion: "aprobar", planId?, fechaAlta? }` crea el usuario; `{ accion: "descartar" }` |

Los `POST`/`PATCH`/`DELETE` de `/api/plans` son solo para administradores. Cada pago guarda `registradoPor` (quién lo cargó).

Errores: `{ error, details? }` con 400 (request mal formado), 403 (el rol no alcanza), 404, 409 (documento o mes duplicado) y 422 (validación, con `details` por campo).

### Inscripción desde el celular

`/inscripcion` es un formulario público (sin login), pensado primero para celular, para compartir por WhatsApp, redes o un QR. El cliente completa sus datos y elige un plan, y queda una **solicitud pendiente**: nunca se crea un usuario sin que alguien del equipo la apruebe en **Solicitudes** (el menú muestra cuántas hay pendientes).

- Al aprobar se crea el usuario igual que con el alta del panel (se puede cambiar el plan y elegir la fecha de alta). El comentario del cliente queda en las notas.
- Si ya existe un usuario con ese documento, la solicitud lo avisa y no se puede aprobar.
- Si la misma persona (documento) vuelve a enviar mientras tiene una pendiente, se actualiza la misma.
- Protecciones: hasta 5 solicitudes nuevas por hora desde la misma conexión (**429**) y un campo oculto que solo completan los robots. La respuesta no revela si la persona ya está inscripta.

### Planes

Cada usuario tiene un plan (`planId`) y su cuota mensual es el precio del plan. Si cambia el precio, cambia para todos los que lo tienen. Los pagos ya registrados conservan su monto. Un plan archivado no se puede asignar a nuevos usuarios, pero quienes ya lo tienen lo conservan.

#### Promos (planes con vencimiento)

Un plan puede tener **duración** (de 1 a 11 meses, 1 año o 2 años) y un plan al que **pasa al terminar**. Ejemplo: "Promo 50%", $600 durante 6 meses, después pasa a "Normal". Sin duración, el plan no vence.

- Al inscribir a alguien con una promo, la promo arranca en el mes de alta. Si se le cambia a una promo después, arranca ese mes.
- Al usuario se le guarda una copia de la promo (`promos`: precio, desde, hasta y plan siguiente). Cuando termina, pasa solo al plan siguiente la primera vez que se consulta la API (no hace falta un proceso programado).
- La cuota es **la de cada mes**: los meses de promo valen el precio de la promo, aunque ya haya pasado al plan siguiente. Así se calculan la deuda, el monto propuesto al registrar un pago y lo esperado en el resumen.
- Si se le cambia el plan a mano a mitad de la promo, la promo se corta en el mes anterior.
- Cambiar el precio de la promo cambia lo que pagan quienes la están usando. Cambiar la duración o el plan siguiente solo afecta a las próximas asignaciones.
- El plan siguiente tiene que ser uno sin vencimiento (no se encadenan promos), y no se puede eliminar mientras alguna promo o algún usuario vaya a pasar a él.

`npm run migrar:planes` (simulación) y `npm run migrar:planes -- --aplicar` asignan plan a usuarios cargados antes de que existieran los planes. Agrupan por la cuota que pagaban y no cambian lo que paga nadie.

### Estados de cuota

- `al_dia`: no debe ningún mes desde su alta.
- `pendiente`: debe solo meses que todavía no vencieron.
- `moroso`: debe al menos un mes vencido. Cada mes vence el día `DIA_LIMITE_PAGO` (10 por defecto). El mes de alta vence como mínimo `DIA_LIMITE_PAGO` días después de la inscripción.

