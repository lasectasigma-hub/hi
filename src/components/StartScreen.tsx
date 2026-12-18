import { useEffect, useRef, useState } from 'react';
import { GitBranch, Play, Settings } from 'lucide-react';
import type { MenuTheme } from '../types/game';
import { playUiClick } from '../utils/audio';
import { NaveCornerBadge, NaveHeroLogo } from './NaveLogo';
import { SpaceDetails } from './SpaceDetails';

interface StartScreenProps {
  menuTheme: MenuTheme;
  disableTransitions: boolean;
  onStart: () => void;
  onOpenSkills: () => void;
  onOpenSettings: () => void;
}

export function StartScreen({
  menuTheme,
  disableTransitions,
  onStart,
  onOpenSkills,
  onOpenSettings,
}: StartScreenProps) {
  const isLight = menuTheme === 'light';
  const [gearSpinning, setGearSpinning] = useState(false);
  const spinTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (spinTimerRef.current !== null) window.clearTimeout(spinTimerRef.current);
    };
  }, []);

  const handleOpenSettingsClick = () => {
    playUiClick();
    if (disableTransitions) {
      onOpenSettings();
      return;
    }
    setGearSpinning(true);
    if (spinTimerRef.current !== null) window.clearTimeout(spinTimerRef.current);
    spinTimerRef.current = window.setTimeout(() => {
      setGearSpinning(false);
      onOpenSettings();
    }, 200);
  };

  return (
    <div
      className={`relative flex h-full w-full flex-col overflow-hidden transition-colors duration-300 ${
        isLight ? 'bg-[#eef2f6] text-slate-900' : 'bg-[#02050c] text-slate-100'
      }`}
    >
      {!isLight && (
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 44%, rgba(14, 34, 58, 0.45) 0%, rgba(5, 12, 24, 0.9) 54%, #010308 100%)',
          }}
        />
      )}

      <SpaceDetails
        light={isLight}
        withGrid={isLight}
        disableAnimations={disableTransitions}
      />

      {/* Minimal Top Bar with staggered entrance */}
      <header
        style={{ animationDelay: '70ms' }}
        className="nx-anim-up relative z-10 flex items-center justify-between px-5 pt-6 sm:px-8 sm:pt-7"
      >
        <div className="flex items-center gap-3.5">
          <NaveCornerBadge size={34} light={isLight} />
          <div className="leading-tight">
            <div
              className={`font-display text-[15px] font-medium tracking-[0.2em] ${
                isLight ? 'text-slate-900' : 'text-slate-100'
              }`}
            >
              NAVE X
            </div>
            <div
              className={`font-mono-tech mt-0.5 text-[9.5px] font-normal uppercase tracking-[0.26em] ${
                isLight ? 'text-slate-600' : 'text-slate-400'
              }`}
            >
              Sistema de vuelo orbital
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              playUiClick();
              onOpenSkills();
            }}
            aria-label="Abrir árbol de habilidades"
            title="Habilidades"
            className={`flex h-10 items-center gap-1.5 border px-2.5 font-mono-tech text-[10px] uppercase tracking-[0.14em] transition ${
              isLight
                ? 'border-slate-800/80 bg-white/85 text-slate-900 hover:border-orange-500 hover:text-orange-600'
                : 'border-slate-800/80 bg-[#071122]/80 text-orange-400 hover:border-orange-500/60 hover:text-orange-300'
            }`}
          >
            <GitBranch strokeWidth={1.4} className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Habilidades</span>
          </button>

          <button
            type="button"
            onClick={handleOpenSettingsClick}
            aria-label="Abrir configuración"
            className={`flex h-10 w-10 items-center justify-center transition ${
              isLight
                ? 'border border-slate-800/80 bg-white/85 text-slate-900 hover:border-orange-500 hover:text-orange-600'
                : 'text-sky-400/90 hover:bg-sky-500/10 hover:text-sky-300'
            }`}
          >
            <Settings
              strokeWidth={1.4}
              className={`h-[20px] w-[20px] ${gearSpinning ? 'nx-anim-gear-spin' : ''}`}
            />
          </button>
        </div>
      </header>

      {/* Center Hero with fluid staggered reveal + continuous floating title */}
      <main className="relative z-10 flex flex-1 flex-col items-center justify-center px-6 pb-12">
        <div style={{ animationDelay: '130ms' }} className="nx-anim-up">
          <div className="nx-anim-title-float">
            <NaveHeroLogo light={isLight} />
          </div>
        </div>

        <div
          style={{ animationDelay: '210ms' }}
          className="nx-anim-line mt-5 mb-8 h-px w-60 bg-gradient-to-r from-transparent via-orange-500/80 to-transparent sm:w-76"
        />

        <button
          type="button"
          onClick={() => {
            playUiClick();
            onStart();
          }}
          style={{
            animationDelay: '270ms',
            clipPath:
              'polygon(0 0, calc(100% - 10px) 0, 100% 10px, 100% 100%, 10px 100%, 0 calc(100% - 10px))',
          }}
          className="nx-anim-up flex min-w-[208px] flex-col items-start justify-center bg-[#f97316] px-8 py-3 text-[#070b12] transition hover:bg-[#fb923c] active:scale-[0.985]"
        >
          <Play strokeWidth={1.4} className="mb-1 h-3 w-3 fill-current text-[#070b12]" />
          <span className="font-mono-tech text-[11px] font-medium uppercase tracking-[0.22em] text-[#070b12]">
            Iniciar vuelo
          </span>
        </button>
      </main>
    </div>
  );
}
