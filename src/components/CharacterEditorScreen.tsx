import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, Paintbrush, RotateCcw, Settings } from 'lucide-react';
import { CHARACTER_COLORS, deriveCubePalette } from '../data/gameData';
import type { SaveState } from '../types/game';
import { playLabInteract, playUiClick } from '../utils/audio';
import { NaveCornerBadge } from './NaveLogo';
import { SpaceDetails } from './SpaceDetails';

interface CharacterEditorScreenProps {
  save: SaveState;
  onBack: () => void;
  onOpenSettings: () => void;
  onChangeColor: (hex: string) => void;
}

const DEFAULT_ROT_X = -18;
const DEFAULT_ROT_Y = 28;

export function CharacterEditorScreen({
  save,
  onBack,
  onOpenSettings,
  onChangeColor,
}: CharacterEditorScreenProps) {
  const isLight = save.settings.menuTheme === 'light';
  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');
  const [rot, setRot] = useState({ x: DEFAULT_ROT_X, y: DEFAULT_ROT_Y });
  const [dragging, setDragging] = useState(false);
  const [gearSpinning, setGearSpinning] = useState(false);

  const dragStartRef = useRef<{ x: number; y: number; rx: number; ry: number } | null>(null);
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

  const palette = deriveCubePalette(save.characterColor);
  const selectedColorOption =
    CHARACTER_COLORS.find((c) => c.hex.toLowerCase() === save.characterColor.toLowerCase()) ||
    CHARACTER_COLORS[0];

  const cubeSize = 112;
  const half = cubeSize / 2;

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
              'radial-gradient(circle at 50% 20%, rgba(14, 34, 64, 0.36) 0%, rgba(4, 10, 20, 0.94) 58%, #02050b 100%)',
          }}
        />
      )}

      <SpaceDetails
        light={isLight}
        withGrid={isLight}
        disableAnimations={save.settings.disableTransitions}
      />

      {/* Top Header */}
      <header
        style={{ animationDelay: '40ms' }}
        className={`nx-anim-up relative z-10 flex items-center justify-between border-b px-4 py-3.5 sm:px-7 ${
          isLight ? 'border-slate-300' : 'border-slate-800/50'
        }`}
      >
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              playUiClick();
              onBack();
            }}
            aria-label="Volver al menú de vuelo"
            className={`flex h-9 w-9 items-center justify-center border transition ${
              isLight
                ? 'border-slate-800/80 bg-white text-slate-900 hover:bg-slate-100'
                : 'border-slate-800/90 bg-[#071121]/85 text-slate-300 hover:border-slate-600 hover:text-white'
            }`}
          >
            <ArrowLeft strokeWidth={1.4} className="h-4 w-4" />
          </button>

          <NaveCornerBadge size={30} light={isLight} />

          <div className="leading-tight">
            <h1
              className={`font-display text-base font-semibold tracking-[0.12em] uppercase sm:text-lg ${
                isLight ? 'text-slate-900' : 'text-slate-100'
              }`}
            >
              Personalizar personaje
            </h1>
            <div
              className={`font-mono-tech mt-0.5 text-[8.5px] uppercase tracking-[0.22em] ${
                isLight ? 'text-slate-600' : 'text-slate-400'
              }`}
            >
              Lift Umbra · Editor
            </div>
          </div>
        </div>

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
      </header>

      {/* Main Split Editor Layout (Roblox-inspired: Left 2D/3D Preview, Right single "Colores" section) */}
      <main className="nx-scroll relative z-10 flex-1 overflow-y-auto px-4 py-5 sm:px-7 sm:py-6">
        <div className="mx-auto grid max-w-5xl grid-cols-1 gap-5 md:grid-cols-[340px_1fr] lg:grid-cols-[380px_1fr]">
          {/* LEFT PANEL: Character Preview Stage */}
          <section className="nx-anim-up flex flex-col">
            <div
              className={`relative flex h-[310px] w-full items-center justify-center overflow-hidden border select-none sm:h-[360px] ${
                viewMode === '3d' ? 'cursor-grab active:cursor-grabbing touch-none' : ''
              } ${
                isLight
                  ? 'border-slate-300 bg-[#e2e8f0]'
                  : 'border-slate-800/90 bg-[#040c18]'
              }`}
              style={{
                backgroundImage: isLight
                  ? 'radial-gradient(circle at 50% 45%, rgba(255,255,255,0.65) 0%, transparent 65%), linear-gradient(to right, rgba(15, 23, 42, 0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(15, 23, 42, 0.08) 1px, transparent 1px)'
                  : 'radial-gradient(circle at 50% 45%, rgba(30, 58, 138, 0.22) 0%, transparent 68%), linear-gradient(to right, rgba(148, 185, 225, 0.1) 1px, transparent 1px), linear-gradient(to bottom, rgba(148, 185, 225, 0.1) 1px, transparent 1px)',
                backgroundSize: '100% 100%, 28px 28px, 28px 28px',
                perspective: '720px',
              }}
              onPointerDown={(e) => {
                if (viewMode !== '3d') return;
                if ((e.target as HTMLElement).closest('button')) return;
                (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                setDragging(true);
                dragStartRef.current = {
                  x: e.clientX,
                  y: e.clientY,
                  rx: rot.x,
                  ry: rot.y,
                };
              }}
              onPointerMove={(e) => {
                if (!dragging || !dragStartRef.current || viewMode !== '3d') return;
                const dx = e.clientX - dragStartRef.current.x;
                const dy = e.clientY - dragStartRef.current.y;
                setRot({
                  x: Math.max(-75, Math.min(75, dragStartRef.current.rx - dy * 0.55)),
                  y: dragStartRef.current.ry + dx * 0.65,
                });
              }}
              onPointerUp={(e) => {
                if (dragging) {
                  try {
                    (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
                  } catch {
                    // Ignore
                  }
                }
                setDragging(false);
                dragStartRef.current = null;
              }}
              onPointerCancel={() => {
                setDragging(false);
                dragStartRef.current = null;
              }}
            >
              {/* Soft Floor Ground Shadow */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute bottom-12 h-6 w-32 rounded-full blur-md"
                style={{
                  background: isLight ? 'rgba(15, 23, 42, 0.2)' : 'rgba(0, 0, 0, 0.65)',
                }}
              />

              {viewMode === '2d' ? (
                /* 2D Front Preview */
                <div
                  className="relative flex items-start justify-center transition-colors duration-200"
                  style={{
                    width: `${cubeSize}px`,
                    height: `${cubeSize}px`,
                    backgroundColor: palette.front,
                    border: `4px solid ${palette.innerStroke}`,
                    boxShadow: isLight
                      ? '0 0 0 2px rgba(255,255,255,0.85), 0 18px 34px rgba(15,23,42,0.22)'
                      : '0 0 0 2px rgba(255,255,255,0.55), 0 18px 36px rgba(0,0,0,0.6)',
                  }}
                >
                  {/* Eyes */}
                  <div className="mt-[28px] flex gap-[20px]">
                    <span
                      className="block h-[24px] w-[18px]"
                      style={{ backgroundColor: palette.eyeColor }}
                    />
                    <span
                      className="block h-[24px] w-[18px]"
                      style={{ backgroundColor: palette.eyeColor }}
                    />
                  </div>
                </div>
              ) : (
                /* Interactive Rotatable 3D Cube */
                <div
                  style={{
                    width: `${cubeSize}px`,
                    height: `${cubeSize}px`,
                    transformStyle: 'preserve-3d',
                    transform: `rotateX(${rot.x}deg) rotateY(${rot.y}deg)`,
                    transition: dragging ? 'none' : 'transform 260ms cubic-bezier(0.16, 1, 0.3, 1)',
                  }}
                  className="relative"
                >
                  {/* FRONT FACE */}
                  <div
                    style={{
                      width: `${cubeSize}px`,
                      height: `${cubeSize}px`,
                      transform: `translateZ(${half}px)`,
                      backgroundColor: palette.front,
                      border: `4px solid ${palette.innerStroke}`,
                      boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.25)',
                    }}
                    className="absolute inset-0 flex items-start justify-center"
                  >
                    <div className="mt-[28px] flex gap-[20px]">
                      <span
                        className="block h-[24px] w-[18px]"
                        style={{ backgroundColor: palette.eyeColor }}
                      />
                      <span
                        className="block h-[24px] w-[18px]"
                        style={{ backgroundColor: palette.eyeColor }}
                      />
                    </div>
                  </div>

                  {/* BACK FACE */}
                  <div
                    style={{
                      width: `${cubeSize}px`,
                      height: `${cubeSize}px`,
                      transform: `rotateY(180deg) translateZ(${half}px)`,
                      backgroundColor: palette.back,
                      border: `2px solid ${palette.innerStroke}`,
                    }}
                    className="absolute inset-0 flex items-center justify-center"
                  >
                    <div
                      className="h-8 w-8 rotate-45 border-2 opacity-40"
                      style={{ borderColor: palette.innerStroke }}
                    />
                  </div>

                  {/* RIGHT FACE */}
                  <div
                    style={{
                      width: `${cubeSize}px`,
                      height: `${cubeSize}px`,
                      transform: `rotateY(90deg) translateZ(${half}px)`,
                      backgroundColor: palette.right,
                      border: '1px solid rgba(255,255,255,0.22)',
                    }}
                    className="absolute inset-0"
                  />

                  {/* LEFT FACE */}
                  <div
                    style={{
                      width: `${cubeSize}px`,
                      height: `${cubeSize}px`,
                      transform: `rotateY(-90deg) translateZ(${half}px)`,
                      backgroundColor: palette.left,
                      border: '1px solid rgba(255,255,255,0.22)',
                    }}
                    className="absolute inset-0"
                  />

                  {/* TOP FACE */}
                  <div
                    style={{
                      width: `${cubeSize}px`,
                      height: `${cubeSize}px`,
                      transform: `rotateX(90deg) translateZ(${half}px)`,
                      backgroundColor: palette.top,
                      border: '1px solid rgba(255,255,255,0.32)',
                    }}
                    className="absolute inset-0"
                  />

                  {/* BOTTOM FACE (with subtle thruster core plate) */}
                  <div
                    style={{
                      width: `${cubeSize}px`,
                      height: `${cubeSize}px`,
                      transform: `rotateX(-90deg) translateZ(${half}px)`,
                      backgroundColor: palette.bottom,
                      border: '1px solid rgba(255,255,255,0.16)',
                    }}
                    className="absolute inset-0 flex items-center justify-center"
                  >
                    <div className="h-7 w-7 rounded-full border border-amber-400/60 bg-amber-400/20" />
                  </div>
                </div>
              )}

              {/* Bottom-Left Reset Angle Button in 3D mode */}
              {viewMode === '3d' && (
                <button
                  type="button"
                  onClick={() => {
                    playUiClick();
                    setRot({ x: DEFAULT_ROT_X, y: DEFAULT_ROT_Y });
                  }}
                  aria-label="Restaurar ángulo 3D"
                  className={`absolute bottom-3 left-3 z-10 flex h-8 items-center gap-1.5 border px-2.5 font-mono-tech text-[10px] uppercase tracking-[0.12em] transition ${
                    isLight
                      ? 'border-slate-400 bg-white/90 text-slate-700 hover:border-slate-700 hover:text-slate-900'
                      : 'border-slate-700 bg-[#081222]/90 text-slate-300 hover:border-slate-500 hover:text-white'
                  }`}
                >
                  <RotateCcw strokeWidth={1.5} className="h-3 w-3" />
                  <span>Centrar</span>
                </button>
              )}

              {/* Bottom-Right 2D / 3D Switcher (matching Roblox Avatar Editor placement) */}
              <div
                className={`absolute right-3 bottom-3 z-10 flex border p-0.5 ${
                  isLight
                    ? 'border-slate-400 bg-white/95'
                    : 'border-slate-700 bg-[#081222]/95'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    playUiClick();
                    setViewMode('2d');
                  }}
                  className={`px-3 py-1 font-mono-tech text-[11px] font-medium uppercase tracking-[0.1em] transition ${
                    viewMode === '2d'
                      ? 'bg-[#f97316] text-[#070b12]'
                      : isLight
                        ? 'text-slate-600 hover:text-slate-900'
                        : 'text-slate-400 hover:text-white'
                  }`}
                >
                  2D
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playUiClick();
                    setViewMode('3d');
                  }}
                  className={`px-3 py-1 font-mono-tech text-[11px] font-medium uppercase tracking-[0.1em] transition ${
                    viewMode === '3d'
                      ? 'bg-[#f97316] text-[#070b12]'
                      : isLight
                        ? 'text-slate-600 hover:text-slate-900'
                        : 'text-slate-400 hover:text-white'
                  }`}
                >
                  3D
                </button>
              </div>
            </div>

            {/* Active Color & Hint Row below Preview */}
            <div
              className={`mt-2.5 flex items-center justify-between border px-3.5 py-2.5 ${
                isLight
                  ? 'border-slate-300 bg-white text-slate-800'
                  : 'border-slate-800/80 bg-[#071122]/85 text-slate-200'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <span
                  className="h-4 w-4 shrink-0 border border-white/40"
                  style={{ backgroundColor: palette.front }}
                />
                <span className="font-display text-sm font-medium tracking-[0.04em]">
                  {selectedColorOption.name}
                </span>
              </div>
              <span
                className={`font-mono-tech text-[10px] uppercase tracking-[0.12em] ${
                  isLight ? 'text-slate-500' : 'text-slate-400'
                }`}
              >
                {viewMode === '3d' ? 'Arrastra para rotar' : 'Vista 2D'}
              </span>
            </div>
          </section>

          {/* RIGHT PANEL: Single Section ("Colores" + Minimalist Brush Icon, Roblox Avatar Editor Grid) */}
          <section
            style={{ animationDelay: '90ms' }}
            className={`nx-anim-up flex flex-col border ${
              isLight
                ? 'border-slate-300 bg-white/95'
                : 'border-slate-800/90 bg-[#071122]/88'
            }`}
          >
            {/* Single Section Header: Minimalist Brush Icon + "Colores" */}
            <div
              className={`flex items-center justify-between border-b px-5 py-4 ${
                isLight ? 'border-slate-200' : 'border-slate-800/80'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Paintbrush
                  strokeWidth={1.6}
                  className="h-4.5 w-4.5 text-[#f97316]"
                />
                <h2
                  className={`font-display text-lg font-semibold tracking-[0.06em] uppercase ${
                    isLight ? 'text-slate-900' : 'text-slate-100'
                  }`}
                >
                  Colores
                </h2>
              </div>

              <span
                className={`font-mono-tech text-[10px] uppercase tracking-[0.16em] ${
                  isLight ? 'text-slate-500' : 'text-slate-400'
                }`}
              >
                {CHARACTER_COLORS.length} tonos
              </span>
            </div>

            {/* Roblox-style Grid of Color Cards */}
            <div className="grid grid-cols-3 gap-3 p-4 sm:grid-cols-4 sm:p-5 lg:grid-cols-5">
              {CHARACTER_COLORS.map((colorOpt) => {
                const isSelected =
                  colorOpt.hex.toLowerCase() === save.characterColor.toLowerCase();
                const preview = deriveCubePalette(colorOpt.hex);

                return (
                  <button
                    key={colorOpt.id}
                    type="button"
                    onClick={() => {
                      playLabInteract();
                      onChangeColor(colorOpt.hex);
                    }}
                    className={`group relative flex flex-col overflow-hidden border text-left transition active:scale-[0.97] ${
                      isSelected
                        ? 'border-emerald-500 ring-1 ring-emerald-500/70'
                        : isLight
                          ? 'border-slate-200 bg-slate-50 hover:border-slate-400'
                          : 'border-slate-800 bg-[#050c19] hover:border-slate-600'
                    }`}
                  >
                    {/* Roblox-style top-right selected corner triangle */}
                    {isSelected && (
                      <div
                        aria-hidden="true"
                        className="absolute top-0 right-0 z-10 flex h-6 w-6 items-start justify-end bg-emerald-500 p-0.5 text-white"
                        style={{ clipPath: 'polygon(0 0, 100% 0, 100% 100%)' }}
                      >
                        <Check strokeWidth={2.6} className="h-3 w-3 text-[#04140d]" />
                      </div>
                    )}

                    {/* Square Swatch Stage */}
                    <div
                      className={`flex aspect-square w-full items-center justify-center p-3 ${
                        isLight ? 'bg-slate-100/80' : 'bg-[#030812]'
                      }`}
                    >
                      <div
                        className="relative flex h-12 w-12 items-start justify-center pt-3 transition-transform duration-150 group-hover:scale-105"
                        style={{
                          backgroundColor: preview.front,
                          border: `2px solid ${preview.innerStroke}`,
                          boxShadow: '0 0 0 1px rgba(255,255,255,0.28)',
                        }}
                      >
                        <div className="flex gap-1.5">
                          <span
                            className="block h-2 w-1.5"
                            style={{ backgroundColor: preview.eyeColor }}
                          />
                          <span
                            className="block h-2 w-1.5"
                            style={{ backgroundColor: preview.eyeColor }}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Color Name Footer */}
                    <div
                      className={`w-full border-t px-2.5 py-2 ${
                        isLight
                          ? 'border-slate-200 bg-white'
                          : 'border-slate-800/75 bg-[#081222]'
                      }`}
                    >
                      <div
                        className={`truncate text-[11px] font-medium ${
                          isSelected
                            ? isLight
                              ? 'text-emerald-700'
                              : 'text-emerald-400'
                            : isLight
                              ? 'text-slate-800'
                              : 'text-slate-200'
                        }`}
                      >
                        {colorOpt.name}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
