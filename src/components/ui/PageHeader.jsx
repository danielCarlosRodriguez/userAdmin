/** Título de página + descripción + acciones. En celular las acciones bajan debajo del título. */
export default function PageHeader({ title, description, eyebrow, actions, actionsClassName }) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow && <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted">{eyebrow}</p>}
        <h1 className="text-2xl font-bold tracking-tight text-balance sm:text-[1.75rem]">{title}</h1>
        {description && <p className="mt-1 max-w-[65ch] text-muted">{description}</p>}
      </div>
      {actions && <div className={actionsClassName ?? "flex flex-wrap gap-2 sm:shrink-0"}>{actions}</div>}
    </div>
  );
}
