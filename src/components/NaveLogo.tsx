interface NaveBadgeProps {
  size?: number;
  light?: boolean;
}

export function NaveCornerBadge({ size = 34, light = false }: NaveBadgeProps) {
  return (
    <div
      style={{ width: size, height: size }}
      className="relative flex shrink-0 items-center justify-center"
      aria-hidden="true"
    >
      {/* Thin outer rotated diamond */}
      <div
        className={`h-[72%] w-[72%] rotate-45 border transition-colors duration-200 ${
          light
            ? 'border-slate-800 bg-white'
            : 'border-slate-400/65 bg-[#071222]/85'
        }`}
      />
      {/* Thin inner orange diamond */}
      <div className="absolute h-[34%] w-[34%] rotate-45 border border-orange-500/95" />
    </div>
  );
}

interface NaveLogoProps {
  compact?: boolean;
  light?: boolean;
}

export function NaveHeroLogo({ compact = false, light = false }: NaveLogoProps) {
  return (
    <div className="inline-flex items-center gap-0.5 select-none">
      <span
        className={`font-display font-semibold tracking-[0.02em] leading-none transition-colors duration-200 ${
          light ? 'text-slate-900' : 'text-slate-50'
        } ${compact ? 'text-[1.65rem]' : 'text-[3.1rem] sm:text-[3.65rem]'}`}
      >
        NAVE
      </span>
      <svg
        viewBox="0 0 86 90"
        className={
          compact
            ? 'h-[1.55rem] w-[1.55rem]'
            : 'h-[2.95rem] w-[2.95rem] sm:h-[3.45rem] sm:w-[3.45rem]'
        }
        aria-label="X"
      >
        {/* Ultra-clean thin hollow outlined X */}
        <path
          d="M14 14 H27 L43 37 L59 14 H72 L49 45 L73 76 H60 L43 53 L26 76 H13 L37 45 Z"
          fill="transparent"
          stroke={light ? '#0f172a' : '#cbd5e1'}
          strokeWidth="1.6"
          strokeLinejoin="miter"
        />
      </svg>
    </div>
  );
}
