export function EmptyState({
  icon: Icon,
  title,
  description,
  hint,
  action,
  tone = 'purple',
}) {
  const iconBoxClasses =
    tone === 'lime'
      ? 'border-brand-lime-200 bg-brand-lime-50 text-brand-lime-700'
      : 'border-brand-purple-200 bg-brand-purple-50 text-brand-purple-700';

  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-brand-purple-200 bg-surface-canvas/85 px-6 py-10 text-center">
      {Icon && (
        <div
          className={`mb-3.5 flex h-12 w-12 items-center justify-center rounded-2xl border ${iconBoxClasses}`}
        >
          <Icon className="h-6 w-6" strokeWidth={1.8} />
        </div>
      )}
      <h3 className="text-sm font-semibold text-graphite-900 sm:text-base">
        {title}
      </h3>
      {description && (
        <p className="mt-1.5 max-w-md text-sm leading-relaxed text-graphite-600">
          {description}
        </p>
      )}
      {hint && (
        <p className="mt-3 inline-flex items-center gap-2 rounded-full border border-border-soft bg-white px-3 py-1 text-xs font-medium text-graphite-700">
          <span
            aria-hidden="true"
            className="h-2 w-2 rounded-full bg-brand-lime-500"
          />
          {hint}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
