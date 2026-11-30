---
fecha: 2026-11-29
proyecto: Panel interno de administración de usuarios — inscripción y registro manual de cuotas mensuales
destino: Stitch (https://stitch.withgoogle.com/)
cwd: d:\front\userAdmin
---

# Prompt para Stitch — Admin de usuarios y cuotas mensuales

## Cómo usar este archivo

1. Abrir https://stitch.withgoogle.com/ (login con cuenta Google).
2. Copiar el contenido del bloque de abajo (todo lo que está entre las líneas).
3. Pegarlo como prompt inicial en Stitch.
4. Iterar con Stitch hasta que el mockup convenza.
5. Exportar el código React + Tailwind.
6. Volver a Claude y pegar el código exportado (o guardarlo en `d:\front\userAdmin\mockups\`).

## Prompt para copiar

────────────────────────────────────────

App: Internal web admin panel (UI in Spanish) to enroll members and track their monthly fee payments, recorded by hand. Payments are made in cash or by bank transfer, and staff mark each month as paid.

Audience: A small internal staff team (2–5 people) at a club, gym, academy or similar membership organization. They use it every day at the front desk on a laptop, and sometimes on a phone. They are not technical. Speed matters most: find a member, see if this month is paid, record a payment in under 10 seconds.

Visual vibe:
- Calm, trustworthy and efficient, like a well-kept ledger. Not a flashy SaaS dashboard. Light theme by default.
- Palette: warm off-white background #F7F5F0, surfaces #FFFFFF, ink text #1C1F26, muted text #6B6F76, borders #E4E1D8.
  Primary accent deep teal #0F5C5A (hover #0B4745).
  Status colors: paid/"Al día" green #2F7D4F on #E6F2EA; pending/"Pendiente" amber #A86A00 on #FBF1DC; overdue/"Moroso" brick red #B3412E on #F8E5E1.
- Typography: headings in "Bricolage Grotesque" (600–700), body and UI in "Instrument Sans" (400–600), all amounts and dates in "JetBrains Mono" with tabular numerals. Do NOT use Inter or Roboto.
- Generous whitespace, 8px spacing grid, 10px border radius, soft 1px borders instead of heavy shadows. Status shown as pill badges with icon + text (never color alone).
- Left sidebar navigation on desktop (logo "userAdmin", items: Resumen, Usuarios, Cuotas, Nueva inscripción). On mobile it collapses into a top bar with a hamburger menu, plus a floating "+ Inscribir" button.

Screens to generate:
1. Resumen (dashboard): month selector at the top (e.g. "Noviembre 2026"). 4 KPI cards: Usuarios activos, Pagaron este mes, Pendientes, Recaudado del mes ($). Below them, a "Pendientes de pago" list with name, monthly fee, months owed and a quick "Registrar pago" button.
2. Usuarios (list): search bar (name, ID number or email), filters (Estado: Activo/Inactivo; Cuota del mes: Al día/Pendiente/Moroso), and a table with columns Nombre, Documento, Teléfono, Cuota mensual, Estado del mes (badge) and Acciones. On mobile the table turns into stacked cards. Include an empty state ("Todavía no hay usuarios inscritos" + button to enroll) and a pagination footer.
3. Nueva inscripción (form): sections "Datos personales" (Nombre, Apellido, Documento, Fecha de nacimiento) and "Contacto" (Email, Teléfono), then "Membresía" (Fecha de alta, Cuota mensual $, Notas). Show inline validation (required fields, invalid email, duplicate ID number error), plus "Guardar inscripción" (primary) and "Cancelar" buttons. Include a success toast.
4. Detalle de usuario: header with name, status and monthly fee, plus an "Editar" button. A "Historial de cuotas" section with a 12-month year grid (each month a small tile: paid green with the date, pending amber, before enrollment greyed out) and a year selector. Below it, a payment history table (Período, Fecha de pago, Monto, Medio, Nota). Include a "Dar de baja" action that asks for confirmation.
5. Cuotas del mes: month selector, summary bar (paid X / Y, total collected), and a list of all active members, each with a status badge and a "Registrar pago" button (or "Pagado ✓ 12/11" with an undo option). Filter tabs: Todos / Pendientes / Pagados.
6. Modal "Registrar pago": member name, period (month/year, prefilled), amount (prefilled with the member's fee, editable), payment date (default today), method (Efectivo / Transferencia / Otro) and an optional note, with Confirmar and Cancelar buttons. Also show its error state ("Este mes ya está registrado").

Constraints:
- Responsive and balanced: design both desktop (1280px) and mobile (390px) versions of every screen. Neither is secondary.
- Exportable to React + Tailwind CSS v4 (utility classes, no external UI kit). Lucide icons.
- Accessibility WCAG 2.2 AA: text contrast ≥ 4.5:1, visible focus rings, labels on every input, touch targets ≥ 44px on mobile, status never conveyed by color alone.
- Currency format "$ 1.500" and dates in "29/11/2026" format (Spanish locale).

────────────────────────────────────────
