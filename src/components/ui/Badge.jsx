const VARIANT_CLASSES = {
  purple: 'bg-brand-purple-100 text-brand-purple-800 border-brand-purple-200',
  purpleSoft: 'bg-brand-purple-50 text-brand-purple-700 border-brand-purple-200',
  lime: 'bg-brand-lime-50 text-brand-lime-800 border-brand-lime-200',
  neutral: 'bg-surface-muted text-graphite-700 border-border-soft',
  dark: 'bg-brand-purple-900 text-white border-brand-purple-700',
};

export function Badge({ children, variant = 'neutral', className = '' }) {
  const styles = VARIANT_CLASSES[variant] || VARIANT_CLASSES.neutral;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${styles} ${className}`}
    >
      {children}
    </span>
  );
}
