import { Badge } from './Badge';

export function PageHeader({
  title,
  description,
  icon: Icon,
  badgeText,
  badgeVariant = 'purple',
}) {
  return (
    <header className="mb-6 border-b border-border-soft pb-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3.5">
          {Icon && (
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-brand-purple-200 bg-brand-purple-50 text-brand-purple-700">
              <Icon className="h-5 w-5" strokeWidth={1.9} />
            </div>
          )}
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-xl font-bold tracking-tight text-graphite-900 sm:text-2xl">
                {title}
              </h1>
              {badgeText && (
                <Badge variant={badgeVariant}>{badgeText}</Badge>
              )}
            </div>
            {description && (
              <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-graphite-600">
                {description}
              </p>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
