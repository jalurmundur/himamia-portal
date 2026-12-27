import type { ReactNode } from 'react';
import { MoleculePattern } from '../brand/MoleculePattern';

interface PageHeaderProps {
  eyebrow: string;
  title: string;
  description: string;
  children?: ReactNode;
  goldAccent?: boolean;
}

export function PageHeader({
  eyebrow,
  title,
  description,
  children,
  goldAccent = false,
}: PageHeaderProps) {
  return (
    <section className="relative overflow-hidden bg-navy text-white">
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(8,127,140,0.30),transparent_52%),radial-gradient(circle_at_bottom_left,rgba(101,83,198,0.20),transparent_48%)]"
      />
      <MoleculePattern className="absolute -right-12 -top-4 h-72 w-auto opacity-80" />
      <div className="container-page relative py-14 sm:py-16">
        <span
          className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold tracking-wide ${
            goldAccent
              ? 'border-goldaccent/40 bg-goldaccent/15 text-goldaccent-soft'
              : 'border-white/20 bg-white/10 text-tealbrand-soft'
          }`}
        >
          {eyebrow}
        </span>
        <h1 className="mt-4 max-w-3xl text-3xl font-extrabold tracking-tight sm:text-4xl">
          {title}
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-200 sm:text-base">
          {description}
        </p>
        {children && <div className="mt-6">{children}</div>}
      </div>
    </section>
  );
}
