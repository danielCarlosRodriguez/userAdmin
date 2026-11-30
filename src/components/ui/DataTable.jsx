import { cn } from "../../lib/cn.js";

/**
 * Tabla en escritorio, tarjetas apiladas en celular (sin scroll horizontal).
 *
 * columns: [{ key, header, render(row), className, align: "right" | undefined,
 *             mobile: "title" | "subtitle" | "aside" | "meta" | "action" | "hidden" }]
 * - title/subtitle: arriba a la izquierda de la tarjeta
 * - aside: arriba a la derecha, apilados uno debajo del otro (orden con `asideOrder`, menor primero)
 * - meta: pares etiqueta/valor debajo
 * - action: pie de la tarjeta
 * rowClassName(row): clase extra por fila (ej. fondo de morosos)
 * metaLeft: en celular, la tarjeta queda en dos columnas: izquierda = título, subtítulo y meta seguidos;
 *           derecha = asides. Sin metaLeft, los meta van en una grilla de 2 columnas debajo.
 */
export default function DataTable({ columns, rows, rowKey = (r) => r.id, rowClassName, onRowClick, caption, metaLeft = false }) {
  const by = (slot) => columns.filter((c) => c.mobile === slot);
  const value = (c, row) => (c.render ? c.render(row) : row[c.key]);

  return (
    <>
      {/* Escritorio / tablet */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full border-collapse text-sm">
          {caption && <caption className="sr-only">{caption}</caption>}
          <thead>
            <tr className="border-b border-line">
              {columns.map((c) => (
                <th
                  key={c.key}
                  scope="col"
                  className={cn(
                    "px-4 py-3 text-xs font-semibold uppercase tracking-wider text-muted whitespace-nowrap",
                    c.align === "right" ? "text-right" : "text-left",
                  )}
                >
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={rowKey(row)}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={cn(
                  "border-b border-line last:border-0",
                  onRowClick && "cursor-pointer hover:bg-hover",
                  rowClassName?.(row),
                )}
              >
                {columns.map((c) => (
                  <td key={c.key} className={cn("px-4 py-3 align-middle", c.align === "right" && "text-right", c.className)}>
                    {value(c, row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Celular */}
      <ul className="divide-y divide-line md:hidden">
        {rows.map((row) => (
          <li key={rowKey(row)} className={cn("flex flex-col gap-3 p-4", rowClassName?.(row))}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                {by("title").map((c) => (
                  <div key={c.key} className="font-semibold">
                    {value(c, row)}
                  </div>
                ))}
                {by("subtitle").map((c) => (
                  <div key={c.key} className="text-sm text-muted">
                    {value(c, row)}
                  </div>
                ))}
                {/* metaLeft: los datos siguen en la columna izquierda, sin separación extra */}
                {metaLeft && by("meta").length > 0 && (
                  <dl className="mt-2.5 flex flex-col gap-2.5 text-sm">
                    {by("meta").map((c) => (
                      <div key={c.key} className="min-w-0">
                        <dt className="text-xs text-muted">{c.header}</dt>
                        <dd className={c.className}>{value(c, row)}</dd>
                      </div>
                    ))}
                  </dl>
                )}
              </div>
              {by("aside").length > 0 && (
                <div className="flex shrink-0 flex-col items-end gap-2.5 text-right">
                  {by("aside")
                    .sort((a, b) => (a.asideOrder ?? 0) - (b.asideOrder ?? 0))
                    .map((c) => (
                      <div key={c.key}>{value(c, row)}</div>
                    ))}
                </div>
              )}
            </div>
            {!metaLeft && by("meta").length > 0 && (
              <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                {by("meta").map((c) => (
                  <div key={c.key} className="min-w-0">
                    <dt className="text-xs text-muted">{c.header}</dt>
                    <dd className={c.className}>{value(c, row)}</dd>
                  </div>
                ))}
              </dl>
            )}
            {by("action").map((c) => (
              <div key={c.key} className="flex gap-2 [&>*]:flex-1">
                {value(c, row)}
              </div>
            ))}
          </li>
        ))}
      </ul>
    </>
  );
}
