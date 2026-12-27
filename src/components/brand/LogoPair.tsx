import { APP_IDENTITY } from '../../config/constants';

interface LogoPairProps {
  variant?: 'light' | 'dark';
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
}

const SIZE_CLASSES = {
  sm: { img: 'h-9 w-9', title: 'text-sm', sub: 'text-[11px]', gap: 'gap-2' },
  md: { img: 'h-11 w-11', title: 'text-base', sub: 'text-xs', gap: 'gap-2.5' },
  lg: { img: 'h-14 w-14', title: 'text-lg', sub: 'text-xs', gap: 'gap-3' },
} as const;

export function LogoPair({
  variant = 'light',
  size = 'sm',
  showText = true,
}: LogoPairProps) {
  const s = SIZE_CLASSES[size];
  const titleColor = variant === 'dark' ? 'text-white' : 'text-navy';
  const subColor = variant === 'dark' ? 'text-slate-300' : 'text-slate-500';
  const dividerColor = variant === 'dark' ? 'bg-white/25' : 'bg-slate-200';

  return (
    <div className={`inline-flex items-center ${s.gap}`}>
      <div className="flex shrink-0 items-center gap-1.5">
        <img
          src={APP_IDENTITY.logos.himamia}
          alt="Logo HIMAMIA UMC"
          className={`${s.img} object-contain`}
        />
        <span className={`h-6 w-px ${dividerColor}`} aria-hidden="true" />
        <img
          src={APP_IDENTITY.logos.umc}
          alt="Logo Universitas Muhammadiyah Cirebon"
          className={`${s.img} object-contain`}
        />
      </div>
      {showText && (
        <div className="leading-tight">
          <p className={`font-bold tracking-tight ${s.title} ${titleColor}`}>
            {APP_IDENTITY.orgShortName}
          </p>
          <p className={`${s.sub} ${subColor} hidden sm:block`}>
            {APP_IDENTITY.orgFullName}
          </p>
        </div>
      )}
    </div>
  );
}
