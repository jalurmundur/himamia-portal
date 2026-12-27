import type { ReactNode } from 'react';

interface SectionHeadingProps {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
  align?: 'left' | 'center';
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  action,
  align = 'left',
}: SectionHeadingProps) {
  if (align === 'center') {
    return (
      <div className="mx-auto max-w-2xl text-center">
        {eyebrow && (
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-tealbrand">
            {eyebrow}
          </p>
        )}
        <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-navy sm:text-3xl">
          {title}
        </h2>
        {description && (
          <p className="mt-2.5 text-sm leading-relaxed text-slate-600 sm:text-base">
            {description}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-2xl">
        {eyebrow && (
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-tealbrand">
            {eyebrow}
          </p>
        )}
        <h2 className="mt-1.5 text-2xl font-extrabold tracking-tight text-navy sm:text-3xl">
          {title}
        </h2>
        {description && (
          <p className="mt-2 text-sm leading-relaxed text-slate-600 sm:text-base">
            {description}
          </p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
