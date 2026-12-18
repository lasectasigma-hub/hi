import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, GitBranch, Settings } from 'lucide-react';
import { LEVELS } from '../data/gameData';
import type { LevelConfig, SaveState } from '../types/game';
import { playUiClick } from '../utils/audio';
import { NaveCornerBadge } from './NaveLogo';
import { SpaceDetails } from './SpaceDetails';

interface LevelMenuProps {
  save: SaveState;
  onBackHome: () => void;
  onOpenSettings: () => void;
  onOpenSkills: () => void;
  onSelectLevel: (level: LevelConfig) => void;
}

export function LevelMenu({
  save,
  onBackHome,
  onOpenSettings,
  onOpenSkills,
  onSelectLevel,
}: LevelMenuProps) {
  const isLight = save.settings.menuTheme === 'light';
  const [gearSpinning, setGearSpinning] = useState(false);
  const spinTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (spinTimerRef.current !== null) window.clearTimeout(spinTimerRef.current);
    };
  }, []);

  const handleOpenSettingsClick = () => {
    playUiClick();
    if (save.settings.disableTransitions) {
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
        isLight ? 'bg-[#eef2f6] text-slate-900' : 'bg-[#030812] text-slate-100'
      }`}
    >
      {!isLight && (
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 18%, rgba(14, 34, 64, 0.36) 0%, rgba(4, 10, 20, 0.94) 58%, #02050b 100%)',
          }}
        />
      )}

      <SpaceDetails
        light={isLight}
        withGrid={isLight}
        disableAnimations={save.settings.disableTransitions}
      />

      {/* Minimal Top Bar matching screenshot 1 */}
      <header
        style={{ animationDelay: '40ms' }}
        className="nx-anim-up relative z-10 flex items-center justify-between px-4 py-4 sm:px-7"
      >
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              playUiClick();
              onBackHome();
            }}
            aria-label="Volver al inicio"
            className={`flex h-9 w-9 items-center justify-center border transition ${
              isLight
                ? 'border-slate-800/80 bg-white text-slate-900 hover:bg-slate-100'
                : 'border-slate-800/90 bg-[#071121]/85 text-slate-300 hover:border-slate-600 hover:text-white'
            }`}
          >
            <ArrowLeft strokeWidth={1.4} className="h-4 w-4" />
          </button>

          <NaveCornerBadge size={32} light={isLight} />

          <div className="leading-tight">
            <div
              className={`font-display text-sm font-medium tracking-[0.2em] ${
                isLight ? 'text-slate-900' : 'text-slate-100'
              }`}
            >
              NAVE X
            </div>
            <div
              className={`font-mono-tech mt-0.5 text-[8.5px] uppercase tracking-[0.24em] ${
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
            className={`flex h-9 items-center gap-1.5 border px-2.5 font-mono-tech text-[10px] uppercase tracking-[0.14em] transition ${
              isLight
                ? 'border-slate-800/80 bg-white text-slate-900 hover:border-orange-500 hover:text-orange-600'
                : 'border-slate-800/90 bg-[#071121]/85 text-orange-400 hover:border-orange-500/60 hover:text-orange-300'
            }`}
          >
            <GitBranch strokeWidth={1.4} className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Habilidades</span>
          </button>

          <button
            type="button"
            onClick={handleOpenSettingsClick}
            aria-label="Abrir configuración"
            className={`flex h-9 w-9 items-center justify-center transition ${
              isLight
                ? 'border border-slate-800/80 bg-white text-slate-900 hover:border-orange-500 hover:text-orange-600'
                : 'text-sky-400/90 hover:bg-sky-500/10 hover:text-sky-300'
            }`}
          >
            <Settings
              strokeWidth={1.4}
              className={`h-[19px] w-[19px] ${gearSpinning ? 'nx-anim-gear-spin' : ''}`}
            />
          </button>
        </div>
      </header>

      {/* 2-Column Clean Technical Cards matching screenshot 1 */}
      <main className="nx-scroll relative z-10 flex-1 overflow-y-auto px-3.5 pt-2 pb-7 sm:px-7">
        <div className="mx-auto grid max-w-4xl grid-cols-2 gap-3 sm:gap-4">
          {LEVELS.map((lvl, idx) => {
            const unlocked = save.unlockedIds.includes(lvl.id);
            const isHiddenMystery = lvl.id === 6 && !unlocked;

            return (
              <button
                key={lvl.id}
                type="button"
                disabled={!unlocked}
                onClick={() => {
                  playUiClick();
                  onSelectLevel(lvl);
                }}
                style={{ animationDelay: `${80 + Math.min(idx, 12) * 24}ms` }}
                className={`nx-anim-up group flex min-h-[168px] flex-col justify-between border p-4 text-left transition sm:min-h-[184px] sm:p-5 ${
                  !unlocked
                    ? isLight
                      ? 'cursor-not-allowed border-slate-300 bg-white/55 opacity-60'
                      : lvl.isDemon
                        ? 'cursor-not-allowed border-[#7c2d12]/45 bg-[#120b0e]/75 opacity-65'
                        : 'cursor-not-allowed border-slate-800/60 bg-[#07101f]/60 opacity-55'
                    : isLight
                      ? 'border-slate-800/85 bg-white hover:-translate-y-0.5 hover:border-[#c25e1e] active:scale-[0.985]'
                      : lvl.isDemon
                        ? 'border-[#9a3412]/70 bg-[#120b0e]/90 hover:-translate-y-0.5 hover:border-orange-500 active:scale-[0.985]'
                        : 'border-slate-800/85 bg-[#071122]/85 hover:-translate-y-0.5 hover:border-orange-500/75 active:scale-[0.985]'
                }`}
              >
                {/* Top code / Locked indicator */}
                <div className="w-full">
                  {unlocked ? (
                    <div
                      className={`font-mono-tech text-[10px] tracking-[0.16em] ${
                        isLight ? 'text-slate-500' : 'text-slate-400'
                      }`}
                    >
                      {lvl.code}
                    </div>
                  ) : (
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-mono-tech text-[8.5px] leading-tight uppercase tracking-[0.14em] text-slate-400 sm:text-[9px]">
                        Bloqueado / Supera el anterior
                      </span>
                      <span className="font-mono-tech shrink-0 text-[9.5px] tracking-[0.12em] text-slate-500">
                        {lvl.code}
                      </span>
                    </div>
                  )}
                </div>

                {/* Middle Title + Thin Orange Divider */}
                <div className="my-3 w-full">
                  <h2
                    className={`font-display truncate text-xl font-semibold uppercase tracking-[0.04em] sm:text-2xl ${
                      !unlocked
                        ? isLight
                          ? 'text-slate-400'
                          : 'text-slate-400'
                        : isLight
                          ? 'text-slate-900'
                          : 'text-slate-50'
                    }`}
                  >
                    {isHiddenMystery ? '???' : lvl.name}
                  </h2>

                  <div
                    className={`mt-2 h-px w-full ${
                      !unlocked
                        ? 'bg-gradient-to-r from-orange-500/35 via-orange-500/15 to-transparent'
                        : 'bg-gradient-to-r from-orange-500/90 via-orange-500/45 to-transparent'
                    }`}
                  />
                </div>

                {/* Bottom Specs Stack matching screenshot 1 */}
                <div className="w-full space-y-1 font-mono-tech text-[9.5px] uppercase tracking-[0.12em] sm:text-[10px]">
                  <div className={isLight ? 'text-slate-700' : 'text-slate-300'}>
                    {lvl.cubes} cubos
                  </div>
                  <div className={isLight ? 'text-slate-600' : 'text-slate-400'}>
                    {lvl.time}s tiempo
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-x-2 pt-0.5">
                    <span className={isLight ? 'text-slate-600' : 'text-slate-400'}>
                      1 vida · vel {lvl.speed}x
                    </span>
                    <span className="font-medium text-orange-500">Supervivencia</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </main>
    </div>
  );
}
