import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronRight,
  Layers,
  Paintbrush,
  Settings,
  X,
} from 'lucide-react';
import { CHARACTER_COLORS, deriveCubePalette, LEVELS } from '../data/gameData';
import type { SaveState } from '../types/game';
import { playLabInteract, playUiClick } from '../utils/audio';
import { CosmicPlanetBackdrop } from './CosmicPlanetBackdrop';
import { NaveCornerBadge } from './NaveLogo';

interface FlightHubScreenProps {
  save: SaveState;
  onBackHome: () => void;
  onOpenLevels: () => void;
  onOpenCustomizer: () => void;
  onOpenSettings: () => void;
}

type HubSectionId = 'levels' | 'customizer';

const HUB_SECTIONS: {
  id: HubSectionId;
  label: string;
  subtitle: string;
}[] = [
  {
    id: 'levels',
    label: 'Niveles',
    subtitle: 'Sectores orbitales y supervivencia',
  },
  {
    id: 'customizer',
    label: 'Personalizar personaje',
    subtitle: 'Vista 2D / 3D y colores de cubo',
  },
];

const CHAMFER_STYLE = {
  clipPath:
    'polygon(0 0, calc(100% - 12px) 0, 100% 12px, 100% 100%, 12px 100%, 0 calc(100% - 12px))',
};

export function FlightHubScreen({
  save,
  onBackHome,
  onOpenLevels,
  onOpenCustomizer,
  onOpenSettings,
}: FlightHubScreenProps) {
  const isLight = save.settings.menuTheme === 'light';
  const [selectedId, setSelectedId] = useState<HubSectionId | null>(null);
  const [selectionPulse, setSelectionPulse] = useState(0);
  const [dragDelta, setDragDelta] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [gearSpinning, setGearSpinning] = useState(false);

  const dragRef = useRef<{
    startX: number;
    startY: number;
    moved: boolean;
  } | null>(null);
  const wheelLockRef = useRef(0);
  const spinTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (spinTimerRef.current !== null) window.clearTimeout(spinTimerRef.current);
    };
  }, []);

  const selectSection = useCallback((id: HubSectionId) => {
    setSelectedId((prev) => {
      if (prev !== id) {
        playLabInteract();
      } else {
        playUiClick();
      }
      return id;
    });
    setSelectionPulse((c) => c + 1);
  }, []);

  const stepSelection = useCallback(
    (direction: 1 | -1) => {
      setSelectedId((prev) => {
        playLabInteract();
        if (prev === null) {
          return direction > 0 ? 'levels' : 'customizer';
        }
        return prev === 'levels' ? 'customizer' : 'levels';
      });
      setSelectionPulse((c) => c + 1);
    },
    [],
  );

  const enterSection = useCallback(
    (id: HubSectionId) => {
      playUiClick();
      if (id === 'levels') {
        onOpenLevels();
      } else {
        onOpenCustomizer();
      }
    },
    [onOpenLevels, onOpenCustomizer],
  );

  // Keyboard navigation (arrows to slide, Enter to enter, Esc to close summary)
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
        e.preventDefault();
        stepSelection(1);
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
        e.preventDefault();
        stepSelection(-1);
      } else if (e.key === 'Enter' && selectedId) {
        e.preventDefault();
        enterSection(selectedId);
      } else if (e.key === 'Escape' && selectedId) {
        e.preventDefault();
        setSelectedId(null);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [selectedId, stepSelection, enterSection]);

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

  const completedCount = LEVELS.filter((lvl) => (save.wins[lvl.id] || 0) > 0).length;
  const highestUnlocked =
    LEVELS.slice()
      .reverse()
      .find((lvl) => save.unlockedIds.includes(lvl.id)) || LEVELS[0];

  const charPalette = deriveCubePalette(save.characterColor);
  const selectedColorOption =
    CHARACTER_COLORS.find((c) => c.hex.toLowerCase() === save.characterColor.toLowerCase()) ||
    CHARACTER_COLORS[0];

  const parallaxOffset =
    (selectedId === 'levels' ? -24 : selectedId === 'customizer' ? 24 : 0) +
    dragDelta.x * 0.25;

  return (
    <div
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest('button')) return;
        dragRef.current = {
          startX: e.clientX,
          startY: e.clientY,
          moved: false,
        };
        setIsDragging(true);
      }}
      onPointerMove={(e) => {
        if (!dragRef.current) return;
        const dx = e.clientX - dragRef.current.startX;
        const dy = e.clientY - dragRef.current.startY;
        if (Math.hypot(dx, dy) > 8) {
          dragRef.current.moved = true;
        }
        setDragDelta({
          x: Math.max(-70, Math.min(70, dx * 0.45)),
          y: Math.max(-55, Math.min(55, dy * 0.45)),
        });
      }}
      onPointerUp={(e) => {
        if (!dragRef.current) return;
        const dx = e.clientX - dragRef.current.startX;
        const dy = e.clientY - dragRef.current.startY;
        const absX = Math.abs(dx);
        const absY = Math.abs(dy);

        if (absY >= 26 || absX >= 32) {
          const dominant = absY >= absX ? dy : dx;
          stepSelection(dominant > 0 ? -1 : 1);
        } else if (!dragRef.current.moved && selectedId !== null) {
          if (!(e.target as HTMLElement).closest('[data-perspective-panel="true"]')) {
            setSelectedId(null);
          }
        }
        dragRef.current = null;
        setIsDragging(false);
        setDragDelta({ x: 0, y: 0 });
      }}
      onPointerCancel={() => {
        dragRef.current = null;
        setIsDragging(false);
        setDragDelta({ x: 0, y: 0 });
      }}
      onWheel={(e) => {
        const now = performance.now();
        if (now - wheelLockRef.current < 240) return;
        if (Math.abs(e.deltaY) > 12 || Math.abs(e.deltaX) > 12) {
          wheelLockRef.current = now;
          const delta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
          stepSelection(delta > 0 ? 1 : -1);
        }
      }}
      className={`relative flex h-full w-full flex-col overflow-hidden select-none touch-pan-y transition-colors duration-300 ${
        isLight ? 'bg-[#e6edf5] text-slate-900' : 'bg-[#02050c] text-slate-100'
      }`}
    >
      {/* Cosmic Space, Rotating Planet & Shooting Stars */}
      <CosmicPlanetBackdrop
        light={isLight}
        disableAnimations={save.settings.disableTransitions}
        parallaxOffset={parallaxOffset}
      />

      {/* Ambient Depth Vignette */}
      {!isLight && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 48% 44%, transparent 25%, rgba(2, 5, 12, 0.72) 78%, rgba(1, 3, 8, 0.94) 100%)',
          }}
        />
      )}

      {/* Top Bar */}
      <header
        style={{ animationDelay: '40ms' }}
        className="nx-anim-up relative z-20 flex items-center justify-between px-4 py-4 sm:px-7"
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
                ? 'border-slate-800/80 bg-white/90 text-slate-900 hover:bg-slate-100'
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
              Centro de vuelo
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={handleOpenSettingsClick}
          aria-label="Abrir configuración"
          className={`flex h-9 w-9 items-center justify-center transition ${
            isLight
              ? 'border border-slate-800/80 bg-white/90 text-slate-900 hover:border-orange-500 hover:text-orange-600'
              : 'text-sky-400/90 hover:bg-sky-500/10 hover:text-sky-300'
          }`}
        >
          <Settings
            strokeWidth={1.4}
            className={`h-[19px] w-[19px] ${gearSpinning ? 'nx-anim-gear-spin' : ''}`}
          />
        </button>
      </header>

      {/* Main Payback-Inspired 3D Perspective Stage */}
      <main className="relative z-10 flex flex-1 flex-col items-center justify-center px-5 pb-12 sm:px-10">
        <div
          className="mx-auto flex w-full max-w-5xl flex-col items-center justify-center gap-7 md:flex-row md:items-center md:justify-between md:gap-10"
          style={{ perspective: '1150px' }}
        >
          {/* LEFT / CENTER COLUMN: Tilted 3D Perspective Menu Items */}
          <div
            className="flex w-full max-w-md flex-col items-start gap-6 transition-transform duration-300 ease-out md:w-[46%]"
            style={{
              transformStyle: 'preserve-3d',
              transform: isDragging
                ? `rotateY(${14 + dragDelta.x * 0.14}deg) rotateX(${2 - dragDelta.y * 0.08}deg) translate3d(${dragDelta.x * 0.3}px, ${dragDelta.y * 0.45}px, 0px)`
                : 'rotateY(14deg) rotateX(2.5deg)',
            }}
          >
            <div className="mb-1 flex items-center gap-2 font-mono-tech text-[10px] uppercase tracking-[0.22em] text-sky-400/85">
              <span>{isLight ? 'Desliza o elige una sección' : 'Desliza o selecciona'}</span>
            </div>

            <nav aria-label="Menú principal de vuelo" className="flex w-full flex-col gap-5">
              {HUB_SECTIONS.map((sec) => {
                const isSelected = selectedId === sec.id;
                const isDimmed = selectedId !== null && !isSelected;

                return (
                  <button
                    key={isSelected ? `${sec.id}-zoom-${selectionPulse}` : sec.id}
                    type="button"
                    onClick={() => {
                      if (isSelected) {
                        enterSection(sec.id);
                      } else {
                        selectSection(sec.id);
                      }
                    }}
                    style={{
                      transformStyle: 'preserve-3d',
                      transform: isSelected
                        ? 'translate3d(14px, 0, 38px) scale(1.07)'
                        : isDimmed
                          ? 'translate3d(-6px, 0, -24px) scale(0.93)'
                          : 'translate3d(0, 0, 0) scale(1)',
                    }}
                    className={`group relative flex w-full flex-col items-start text-left transition-all duration-300 ease-out focus-visible:outline-none ${
                      isSelected ? 'nx-anim-perspective-zoom z-20' : ''
                    } ${
                      isDimmed
                        ? isLight
                          ? 'opacity-45 hover:opacity-80'
                          : 'opacity-45 hover:opacity-85'
                        : 'opacity-100'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span
                          className={`flex h-9 w-9 shrink-0 items-center justify-center border transition-colors ${
                            isSelected
                              ? 'border-[#f97316] bg-[#f97316] text-[#070b12]'
                              : isLight
                                ? 'border-slate-700/50 bg-white/80 text-slate-800 group-hover:border-orange-500'
                                : 'border-slate-700/70 bg-[#071122]/75 text-sky-300 group-hover:border-orange-500/70 group-hover:text-orange-300'
                          }`}
                        >
                          {sec.id === 'levels' ? (
                            <Layers strokeWidth={1.6} className="h-4.5 w-4.5" />
                          ) : (
                            <Paintbrush strokeWidth={1.6} className="h-4.5 w-4.5" />
                          )}
                        </span>

                        <span
                          className={`font-display text-3xl leading-none font-semibold uppercase tracking-[0.06em] transition-colors sm:text-4xl ${
                            isSelected
                              ? isLight
                                ? 'text-orange-600'
                                : 'text-white drop-shadow-[0_0_18px_rgba(249,115,22,0.45)]'
                              : isLight
                                ? 'text-slate-900 group-hover:text-orange-600'
                                : 'text-slate-100/90 group-hover:text-white'
                          }`}
                        >
                          {sec.label}
                        </span>
                      </div>

                      <ChevronRight
                        strokeWidth={2}
                        className={`h-6 w-6 shrink-0 transition-transform duration-200 ${
                          isSelected
                            ? 'translate-x-1 text-[#f97316]'
                            : isLight
                              ? 'text-slate-600 group-hover:translate-x-1 group-hover:text-orange-600'
                              : 'text-slate-400 group-hover:translate-x-1 group-hover:text-orange-400'
                        }`}
                      />
                    </div>

                    {/* Payback-style floating subtitle & luminous underline */}
                    <div
                      className={`font-mono-tech mt-1.5 pl-12 text-[10.5px] tracking-[0.14em] uppercase ${
                        isSelected
                          ? isLight
                            ? 'text-slate-800'
                            : 'text-orange-300/95'
                          : isLight
                            ? 'text-slate-600'
                            : 'text-slate-400'
                      }`}
                    >
                      {sec.subtitle}
                    </div>

                    <div
                      className={`mt-2.5 h-px w-full transition-all duration-300 ${
                        isSelected
                          ? 'bg-gradient-to-r from-[#f97316] via-sky-400/70 to-transparent'
                          : isLight
                            ? 'bg-gradient-to-r from-slate-700/45 via-slate-400/30 to-transparent'
                            : 'bg-gradient-to-r from-sky-400/40 via-slate-600/25 to-transparent'
                      }`}
                    />
                  </button>
                );
              })}
            </nav>
          </div>

          {/* RIGHT COLUMN: Perspective Summary Window (appears when a section is selected/swiped) */}
          <div className="flex w-full max-w-md items-center justify-center md:w-[48%] md:justify-end">
            {selectedId && (
              <section
                key={`summary-${selectedId}-${selectionPulse}`}
                data-perspective-panel="true"
                style={{
                  ...CHAMFER_STYLE,
                  transform: 'perspective(1100px) rotateY(-12deg) rotateX(2.5deg)',
                }}
                className={`nx-anim-perspective-window relative w-full border p-5 sm:p-6 ${
                  isLight
                    ? 'border-slate-800/80 bg-white/95 text-slate-900 shadow-[0_24px_60px_rgba(15,23,42,0.22)]'
                    : 'border-sky-400/30 bg-[#050d1c]/92 text-slate-100 shadow-[0_24px_64px_rgba(0,0,0,0.75)]'
                }`}
              >
                {/* Top accent bar + close */}
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div
                      className={`font-mono-tech text-[10px] uppercase tracking-[0.2em] ${
                        isLight ? 'text-orange-600' : 'text-[#f97316]'
                      }`}
                    >
                      {selectedId === 'levels' ? 'Resumen de misión' : 'Resumen de hangar'}
                    </div>
                    <h2 className="font-display mt-1 text-2xl font-semibold uppercase tracking-[0.06em] sm:text-3xl">
                      {selectedId === 'levels' ? 'Niveles' : 'Personalizar personaje'}
                    </h2>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      playUiClick();
                      setSelectedId(null);
                    }}
                    aria-label="Cerrar resumen"
                    className={`flex h-8 w-8 items-center justify-center border transition ${
                      isLight
                        ? 'border-slate-300 text-slate-600 hover:border-slate-700 hover:text-slate-900'
                        : 'border-slate-700/80 text-slate-400 hover:border-slate-500 hover:text-white'
                    }`}
                  >
                    <X strokeWidth={1.6} className="h-4 w-4" />
                  </button>
                </div>

                <div className="my-3.5 h-px w-full bg-gradient-to-r from-[#f97316]/85 via-sky-400/40 to-transparent" />

                {selectedId === 'levels' ? (
                  <>
                    <p
                      className={`text-xs leading-relaxed sm:text-sm ${
                        isLight ? 'text-slate-700' : 'text-slate-300'
                      }`}
                    >
                      Recorre los {LEVELS.length} sectores orbitales, esquiva a los deleters
                      en tiempo real y desbloquea velocidades extremas hasta alcanzar el
                      sector Letal.
                    </p>

                    <div
                      className={`mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono-tech text-[11px] uppercase tracking-[0.14em] ${
                        isLight ? 'text-slate-600' : 'text-slate-400'
                      }`}
                    >
                      <span>
                        {completedCount} / {LEVELS.length} superados
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className={isLight ? 'text-slate-800' : 'text-sky-300'}>
                        Actual: {highestUnlocked.name}
                      </span>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex items-center gap-4">
                      {/* Live Lift Umbra Color Preview */}
                      <div
                        className={`flex h-16 w-16 shrink-0 items-center justify-center border ${
                          isLight
                            ? 'border-slate-300 bg-slate-100'
                            : 'border-slate-800 bg-[#030812]'
                        }`}
                      >
                        <div
                          className="flex h-10 w-10 items-start justify-center gap-[5px] pt-[10px]"
                          style={{
                            backgroundColor: charPalette.front,
                            border: `2px solid ${charPalette.innerStroke}`,
                            boxShadow: '0 0 0 1px rgba(255,255,255,0.4)',
                          }}
                        >
                          <span
                            className="h-[7px] w-[5px]"
                            style={{ backgroundColor: charPalette.eyeColor }}
                          />
                          <span
                            className="h-[7px] w-[5px]"
                            style={{ backgroundColor: charPalette.eyeColor }}
                          />
                        </div>
                      </div>

                      <p
                        className={`text-xs leading-relaxed sm:text-sm ${
                          isLight ? 'text-slate-700' : 'text-slate-300'
                        }`}
                      >
                        Inspecciona a tu personaje en vista 2D o rótalo en 3D y elige el
                        color de tu nave entre {CHARACTER_COLORS.length} tonos antes de volar.
                      </p>
                    </div>

                    <div
                      className={`mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono-tech text-[11px] uppercase tracking-[0.14em] ${
                        isLight ? 'text-slate-600' : 'text-slate-400'
                      }`}
                    >
                      <span>Tono activo: {selectedColorOption.name}</span>
                      <span aria-hidden="true">·</span>
                      <span className={isLight ? 'text-slate-800' : 'text-sky-300'}>
                        2D / 3D
                      </span>
                    </div>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => enterSection(selectedId)}
                  style={CHAMFER_STYLE}
                  className="mt-5 flex w-full items-center justify-between bg-[#f97316] px-5 py-3 font-mono-tech text-xs font-medium uppercase tracking-[0.18em] text-[#070b12] transition hover:bg-[#fb923c] active:scale-[0.985]"
                >
                  <span>
                    {selectedId === 'levels'
                      ? 'Entrar a Niveles'
                      : 'Entrar a Personalizar'}
                  </span>
                  <ChevronRight strokeWidth={2} className="h-4 w-4" />
                </button>
              </section>
            )}
          </div>
        </div>
      </main>

      {/* Quiet Bottom Gesture Hint */}
      <footer className="relative z-10 flex items-center justify-center px-4 pb-5">
        <div
          className={`font-mono-tech text-center text-[10px] uppercase tracking-[0.18em] ${
            isLight ? 'text-slate-600' : 'text-slate-400/80'
          }`}
        >
          {selectedId
            ? 'Desliza para cambiar de sección · Pulsa Entrar para continuar'
            : 'Desliza arriba/abajo o toca una opción para inspeccionarla'}
        </div>
      </footer>
    </div>
  );
}
