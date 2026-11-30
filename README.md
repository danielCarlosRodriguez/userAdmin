# userAdmin

Panel interno para inscribir usuarios y registrar sus cuotas mensuales.
Frontend: React 19, Vite y Tailwind v4. API: Vercel Functions (`/api`). Base de datos: MongoDB Atlas.

## Puesta en marcha local

1. `npm install`
2. Copiar `.env.example` a `.env` y completar `MONGODB_URI`, con el nombre de la base en el path (`...mongodb.net/userAdmin?...`).
3. Abrir dos terminales:
   - `npm run dev:api` levanta la API en http://localhost:3001 y se reinicia sola si cambia `api/`.
   - `npm run dev` levanta el front. Vite redirige `/api` a la API local.

Alternativa: `npx vercel dev` (requiere `vercel login` y `vercel link`).

> En MongoDB Atlas → Network Access hay que permitir `0.0.0.0/0`, porque Vercel no usa IPs fijas.
> `api/_lib/db.js` fuerza el DNS 8.8.8.8 / 1.1.1.1 para resolver `mongodb+srv://` en routers GPON (igual que en Clara / escanerMan).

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

Errores: `{ error, details? }` con 400 (request mal formado), 404, 409 (documento o mes duplicado) y 422 (validación, con `details` por campo).

### Estados de cuota

- `al_dia`: no debe ningún mes desde su alta.
- `pendiente`: debe solo meses que todavía no vencieron.
- `moroso`: debe al menos un mes vencido. Cada mes vence el día `DIA_LIMITE_PAGO` (10 por defecto). El mes de alta vence como mínimo `DIA_LIMITE_PAGO` días después de la inscripción.

> ⚠️ Mientras no exista login (fase 2), la API es pública. Antes de cargar datos reales, activar Vercel → Settings → Deployment Protection.
