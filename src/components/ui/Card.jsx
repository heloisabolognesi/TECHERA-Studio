export function Card({
  children,
  className = '',
  padding = 'md',
  as: Component = 'div',
}) {
  const paddingClasses = {
    none: '',
    sm: 'p-4',
    md: 'p-5 sm:p-6',
    lg: 'p-6 sm:p-7',
  };

  return (
    <Component
      className={`rounded-2xl border border-border-soft bg-surface-card shadow-[0_2px_10px_rgba(44,30,74,0.04)] ${paddingClasses[padding] || paddingClasses.md} ${className}`}
    >
      {children}
    </Component>
  );
}

export function CardHeader({ title, subtitle, action, icon: Icon }) {
  return (
    <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
      <div className="flex items-start gap-3">
        {Icon && (
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-brand-purple-100 bg-brand-purple-50 text-brand-purple-700">
            <Icon className="h-4.5 w-4.5" strokeWidth={1.9} />
          </div>
        )}
        <div>
          <h2 className="text-base font-semibold text-graphite-900">{title}</h2>
          {subtitle && (
            <p className="mt-0.5 text-sm text-graphite-600">{subtitle}</p>
          )}
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
