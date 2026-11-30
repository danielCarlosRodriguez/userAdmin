# userAdmin

Panel interno para inscribir usuarios y registrar sus cuotas mensuales.
Frontend: React 19, Vite y Tailwind v4. API: Vercel Functions (`/api`). Base de datos: MongoDB Atlas.

## Puesta en marcha local

1. `npm install`
2. Copiar `.env.example` a `.env` y completar `MONGODB_URI`, `ADMIN_PASSWORD` y `SESSION_SECRET`. En `MONGODB_URI`, el nombre de la base va en el path (`...mongodb.net/userAdmin?...`).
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
| POST | `/api/auth/login` | `{ password }`. Si es correcta, deja una cookie `ua_session` (httpOnly, Secure, SameSite=Strict) que dura 12 h |
| POST | `/api/auth/logout` | Borra la cookie |
| GET | `/api/auth/me` | `{ authenticated }` |

- Tras 5 intentos fallidos en 15 minutos desde la misma IP, el login responde **429**. Los intentos se guardan en `login_attempts` y Mongo los borra solos (índice TTL).
- Si cambiás `ADMIN_PASSWORD`, todas las sesiones abiertas dejan de valer.
- Si falta `ADMIN_PASSWORD` o `SESSION_SECRET`, la API responde 500: queda cerrada, nunca abierta.

## API

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/members?q=&estado=&cuota=&periodo=&page=&limit=` | Listado con búsqueda, filtros y estado de cuota |
| POST | `/api/members` | Inscripción |
| GET | `/api/members/:id` | Detalle, estado de cuota e historial de pagos |
| PATCH | `/api/members/:id` | Edición parcial. Para dar de baja se envía `{ "estado": "inactivo" }` |
| GET | `/api/payments?periodo=YYYY-MM` o `?memberId=` | Pagos |
| POST | `/api/payments` | Registrar pago: `{ memberId, periodo, monto?, fechaPago?, medio, nota? }` |
| DELETE | `/api/payments/:id` | Deshacer pago |
| GET | `/api/summary?periodo=YYYY-MM` | KPIs del mes y estado de cada usuario activo |
| GET | `/api/plans` | Planes con la cantidad de usuarios activos de cada uno |
| POST | `/api/plans` | Crear plan: `{ nombre, precio, descripcion?, color? }` |
| PATCH | `/api/plans/:id` | Editar. Si cambia el precio, se actualiza la cuota de sus usuarios. Archivar: `{ "activo": false }` |
| DELETE | `/api/plans/:id` | Eliminar (solo si nadie lo tiene; si no, archivar) |

Errores: `{ error, details? }` con 400 (request mal formado), 404, 409 (documento o mes duplicado) y 422 (validación, con `details` por campo).

### Planes

Cada usuario tiene un plan (`planId`) y su cuota mensual es el precio del plan. Si cambia el precio, cambia para todos los que lo tienen. Los pagos ya registrados conservan su monto. Un plan archivado no se puede asignar a nuevos usuarios, pero quienes ya lo tienen lo conservan.

`npm run migrar:planes` (simulación) y `npm run migrar:planes -- --aplicar` asignan plan a usuarios cargados antes de que existieran los planes. Agrupan por la cuota que pagaban y no cambian lo que paga nadie.

### Estados de cuota

- `al_dia`: no debe ningún mes desde su alta.
- `pendiente`: debe solo meses que todavía no vencieron.
- `moroso`: debe al menos un mes vencido. Cada mes vence el día `DIA_LIMITE_PAGO` (10 por defecto). El mes de alta vence como mínimo `DIA_LIMITE_PAGO` días después de la inscripción.

