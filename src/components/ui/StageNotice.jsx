import { Info, CheckCircle2 } from 'lucide-react';

export function StageNotice({ title, description, tone = 'purple' }) {
  const isLime = tone === 'lime';

  const containerClasses = isLime
    ? 'border-brand-lime-200 bg-brand-lime-50/75 text-brand-lime-900'
    : 'border-brand-purple-200 bg-brand-purple-50/85 text-brand-purple-900';

  const Icon = isLime ? CheckCircle2 : Info;
  const iconClasses = isLime ? 'text-brand-lime-700' : 'text-brand-purple-700';

  return (
    <div
      role="status"
      className={`mb-6 flex items-start gap-3 rounded-2xl border px-4 py-3.5 ${containerClasses}`}
    >
      <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${iconClasses}`} strokeWidth={1.9} />
      <div className="text-sm leading-relaxed">
        <p className="font-semibold">{title}</p>
        <p className="mt-0.5 opacity-90">{description}</p>
      </div>
    </div>
  );
}
