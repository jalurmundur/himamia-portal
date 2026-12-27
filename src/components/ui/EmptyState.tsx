import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
  accent?: 'teal' | 'gold' | 'indigo';
}

const ACCENT_MAP = {
  teal: 'bg-tealbrand-soft text-tealbrand',
  gold: 'bg-goldaccent-soft text-goldaccent-dark',
  indigo: 'bg-indigoaccent-soft text-indigoaccent',
} as const;

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  accent = 'teal',
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300/90 bg-white/80 px-6 py-12 text-center">
      <div
        className={`mb-4 flex h-12 w-12 items-center justify-center rounded-2xl ${ACCENT_MAP[accent]}`}
      >
        <Icon className="h-6 w-6" aria-hidden="true" />
      </div>
      <h3 className="text-base font-semibold text-navy">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm leading-relaxed text-slate-600">
        {description}
      </p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
