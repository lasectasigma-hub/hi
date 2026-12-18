import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Box,
  Clock,
  Eye,
  EyeOff,
  Film,
  Moon,
  Move,
  Pause,
  Play,
  RotateCcw,
  Square,
  Sun,
  Timer,
  X,
  Zap,
} from 'lucide-react';
import { DEFAULT_CHARACTER_COLOR, DEFAULT_HUD_SETTINGS, deriveCubePalette } from '../data/gameData';
import type {
  AtmosphereMode,
  GameSettings,
  GridContrast,
  HudSettings,
  MenuTheme,
  RenderMode,
} from '../types/game';
import { playUiClick } from '../utils/audio';

type HudElementKey = keyof HudSettings;

interface SettingsModalProps {
  settings: GameSettings;
  characterColor?: string;
  onUpdate: (patch: Partial<GameSettings>) => void;
  onReplayIntro?: () => void;
  onReplayTutorial?: () => void;
  onClose: () => void;
}

export function SettingsModal({
  settings,
  characterColor = DEFAULT_CHARACTER_COLOR,
  onUpdate,
  onReplayIntro,
  onReplayTutorial,
  onClose,
}: SettingsModalProps) {
  const [closing, setClosing] = useState(false);
  const [editingHud, setEditingHud] = useState(false);
  const [selectedHudKey, setSelectedHudKey] = useState<HudElementKey>('cronosButton');
  const draggingKeyRef = useRef<HudElementKey | null>(null);
  const previewBoxRef = useRef<HTMLDivElement>(null);

  const isLightMenu = settings.menuTheme === 'light';
  const is3d = settings.renderMode === '3d';
  const charPalette = deriveCubePalette(characterColor);
  const isDayGrid = settings.atmosphere === 'day';

  const handleClose = useCallback(() => {
    playUiClick();
    if (settings.disableTransitions) {
      onClose();
      return;
    }
    setClosing(true);
    window.setTimeout(() => {
      onClose();
    }, 180);
  }, [onClose, settings.disableTransitions]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleClose]);

  const selectAtmosphere = (atmosphere: AtmosphereMode) => {
    playUiClick();
    onUpdate({ atmosphere });
  };

  const selectMenuTheme = (menuTheme: MenuTheme) => {
    playUiClick();
    onUpdate({ menuTheme });
  };

  const selectRenderMode = (renderMode: RenderMode) => {
    playUiClick();
    onUpdate({ renderMode });
  };

  const selectGrid = (gridContrast: GridContrast) => {
    playUiClick();
    onUpdate({ gridContrast });
  };

  const updateHudElement = (
    key: HudElementKey,
    patch: Partial<{ xPct: number; yPct: number; scale: number }>
  ) => {
    onUpdate({
      hud: {
        ...settings.hud,
        [key]: {
          ...settings.hud[key],
          ...patch,
        },
      },
    });
  };

  const handleHudPointerMove = (clientX: number, clientY: number) => {
    const activeKey = draggingKeyRef.current;
    const box = previewBoxRef.current;
    if (!activeKey || !box) return;
    const rect = box.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const rawX = ((clientX - rect.left) / rect.width) * 100;
    const rawY = ((clientY - rect.top) / rect.height) * 100;
    const xPct = Math.round(Math.max(8, Math.min(92, rawX)) * 10) / 10;
    const yPct = Math.round(Math.max(8, Math.min(92, rawY)) * 10) / 10;
    updateHudElement(activeKey, { xPct, yPct });
  };

  const resetHud = () => {
    playUiClick();
    onUpdate({
      hud: {
        pauseButton: { ...DEFAULT_HUD_SETTINGS.pauseButton },
        cronosButton: { ...DEFAULT_HUD_SETTINGS.cronosButton },
        topStats: { ...DEFAULT_HUD_SETTINGS.topStats },
      },
    });
  };

  const activeHudLayout = settings.hud[selectedHudKey];

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
      className={`fixed inset-0 z-40 flex items-center justify-center p-3 backdrop-blur-[2px] transition-opacity duration-200 sm:p-6 ${
        isLightMenu ? 'bg-slate-950/45' : 'bg-black/80'
      } ${closing ? 'opacity-0' : 'nx-anim-fade opacity-100'}`}
    >
      <div
        className={`flex max-h-[94vh] w-full flex-col overflow-hidden border transition-all duration-200 ${
          editingHud ? 'max-w-[700px]' : 'max-w-[520px]'
        } ${
          isLightMenu
            ? 'border-slate-900 bg-white text-slate-900 shadow-2xl'
            : 'border-[#c25e1e]/55 bg-[#060f1d]/96 text-slate-100'
        } ${closing ? 'nx-anim-modal-out' : 'nx-anim-modal-in'}`}
      >
        {/* Header */}
        <div
          className={`flex items-start justify-between border-b px-6 py-4 transition-colors duration-200 ${
            isLightMenu
              ? 'border-slate-300 bg-[#f4f7fb]'
              : 'border-slate-800/80 bg-[#050d1a]'
          }`}
        >
          <div className="flex items-center gap-3">
            {editingHud && (
              <button
                type="button"
                onClick={() => {
                  playUiClick();
                  setEditingHud(false);
                }}
                aria-label="Volver a configuración"
                className={`flex h-9 w-9 items-center justify-center border transition ${
                  isLightMenu
                    ? 'border-slate-800 bg-white text-slate-800 hover:bg-slate-100'
                    : 'border-slate-800 bg-[#081326] text-slate-300 hover:border-slate-600 hover:text-white'
                }`}
              >
                <ArrowLeft strokeWidth={1.4} className="h-4 w-4" />
              </button>
            )}
            <div>
              <div className="font-mono-tech text-[10px] uppercase tracking-[0.24em] text-orange-500">
                {editingHud ? 'Personalización en vuelo' : 'Sistema Orbital'}
              </div>
              <h2
                className={`font-display mt-0.5 text-2xl font-normal tracking-[0.04em] ${
                  isLightMenu ? 'text-slate-900' : 'text-slate-50'
                }`}
              >
                {editingHud ? 'Editor de HUD' : 'Configuración'}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Cerrar configuración"
            className={`flex h-9 w-9 items-center justify-center border transition ${
              isLightMenu
                ? 'border-slate-800 bg-white text-slate-800 hover:bg-slate-100'
                : 'border-slate-800 bg-[#081326] text-slate-300 hover:border-slate-600 hover:text-white'
            }`}
          >
            <X strokeWidth={1.4} className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        {editingHud ? (
          <div className="nx-scroll nx-anim-fade flex-1 space-y-4 overflow-y-auto px-5 py-4 sm:px-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-slate-400">
                Arrastra los botones sobre el grid y ajusta su tamaño abajo.
              </p>
              <button
                type="button"
                onClick={resetHud}
                className={`font-mono-tech flex items-center gap-1.5 border px-2.5 py-1 text-[10px] uppercase tracking-[0.14em] transition ${
                  isLightMenu
                    ? 'border-slate-400 bg-white text-slate-700 hover:border-slate-800'
                    : 'border-slate-700 bg-[#081326] text-slate-300 hover:border-orange-500/70 hover:text-white'
                }`}
              >
                <RotateCcw strokeWidth={1.4} className="h-3 w-3" />
                Restablecer HUD
              </button>
            </div>

            {/* Interactive Grid Preview */}
            <div
              ref={previewBoxRef}
              onPointerMove={(e) => handleHudPointerMove(e.clientX, e.clientY)}
              onPointerUp={() => {
                draggingKeyRef.current = null;
              }}
              onPointerCancel={() => {
                draggingKeyRef.current = null;
              }}
              className={`relative h-[260px] w-full overflow-hidden border touch-none select-none sm:h-[310px] ${
                isDayGrid
                  ? 'border-slate-400 bg-[#eef2f6]'
                  : 'border-slate-700/80 bg-[#040c18]'
              }`}
              style={{
                backgroundImage: isDayGrid
                  ? 'linear-gradient(to right, rgba(15, 23, 42, 0.09) 1px, transparent 1px), linear-gradient(to bottom, rgba(15, 23, 42, 0.09) 1px, transparent 1px)'
                  : 'linear-gradient(to right, rgba(148, 185, 225, 0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(148, 185, 225, 0.12) 1px, transparent 1px)',
                backgroundSize: '28px 28px',
              }}
            >
              {/* Subtle orange framing corners matching gameplay */}
              <span className="pointer-events-none absolute top-2 left-2 h-4 w-4 border-t border-l border-orange-500/35" />
              <span className="pointer-events-none absolute right-2 bottom-2 h-4 w-4 border-r border-b border-orange-500/35" />

              {/* Top-left Brand reference */}
              <div className="pointer-events-none absolute top-2.5 left-3">
                <div
                  className={`font-display text-xs font-medium tracking-[0.18em] ${
                    isDayGrid ? 'text-slate-800' : 'text-slate-100'
                  }`}
                >
                  NAVE X
                </div>
                <div className="font-mono-tech text-[8px] uppercase tracking-[0.14em] text-orange-500">
                  Vista previa
                </div>
              </div>

              {/* Sample Arena Cubes (Lift Umbra & Deleter) */}
              <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
                <div
                  className={`flex h-6 w-6 items-start justify-center gap-1 pt-1.5 ${
                    isDayGrid
                      ? 'border border-white bg-[#0f172a]'
                      : 'border-2 border-white bg-[#183354]'
                  }`}
                >
                  <span className="h-1.5 w-1 bg-white" />
                  <span className="h-1.5 w-1 bg-white" />
                </div>
              </div>
              <div className="pointer-events-none absolute top-[34%] left-[27%] h-5 w-5 bg-[#f97316]" />
              <div className="pointer-events-none absolute top-[62%] left-[68%] h-5 w-5 bg-[#f97316]" />

              {/* Draggable: Top Stats */}
              <div
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  draggingKeyRef.current = 'topStats';
                  setSelectedHudKey('topStats');
                }}
                style={{
                  left: `${settings.hud.topStats.xPct}%`,
                  top: `${settings.hud.topStats.yPct}%`,
                  transform: `translate(-50%, -50%) scale(${settings.hud.topStats.scale})`,
                }}
                className={`absolute z-10 flex cursor-grab items-center gap-2 border px-2 py-1 active:cursor-grabbing ${
                  selectedHudKey === 'topStats'
                    ? 'border-orange-500 bg-orange-500/10 ring-1 ring-orange-500/50'
                    : 'border-dashed border-slate-500/55 bg-black/20'
                }`}
              >
                <div className="bg-black/90 px-2 py-0.5 text-center">
                  <div className="font-mono-tech text-[7px] uppercase text-slate-400">Pts</div>
                  <div className="font-mono-tech text-[10px] text-white">120</div>
                </div>
                <div
                  className={`font-mono-tech text-[10px] ${
                    isDayGrid ? 'text-slate-900' : 'text-slate-100'
                  }`}
                >
                  45.0s
                </div>
                <div className="font-mono-tech text-[10px] text-orange-400">01</div>
              </div>

              {/* Draggable: Pause Button */}
              <div
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  draggingKeyRef.current = 'pauseButton';
                  setSelectedHudKey('pauseButton');
                }}
                style={{
                  left: `${settings.hud.pauseButton.xPct}%`,
                  top: `${settings.hud.pauseButton.yPct}%`,
                  transform: `translate(-50%, -50%) scale(${settings.hud.pauseButton.scale})`,
                }}
                className={`absolute z-10 flex h-9 w-9 cursor-grab items-center justify-center border active:cursor-grabbing ${
                  selectedHudKey === 'pauseButton'
                    ? 'border-orange-500 ring-2 ring-orange-500/60'
                    : 'border-orange-500/50'
                } ${isDayGrid ? 'bg-white/90 text-orange-600' : 'bg-[#081222]/90 text-orange-400'}`}
              >
                <Pause strokeWidth={1.5} className="h-3.5 w-3.5" />
              </div>

              {/* Draggable: Cronos Ability Button */}
              <div
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  draggingKeyRef.current = 'cronosButton';
                  setSelectedHudKey('cronosButton');
                }}
                style={{
                  left: `${settings.hud.cronosButton.xPct}%`,
                  top: `${settings.hud.cronosButton.yPct}%`,
                  transform: `translate(-50%, -50%) scale(${settings.hud.cronosButton.scale})`,
                }}
                className={`absolute z-10 flex h-12 w-12 cursor-grab flex-col items-center justify-center border active:cursor-grabbing ${
                  selectedHudKey === 'cronosButton'
                    ? 'border-orange-500 ring-2 ring-orange-500/65'
                    : 'border-orange-500/60'
                } ${isDayGrid ? 'bg-white/95 text-orange-600' : 'bg-[#081426]/95 text-orange-400'}`}
              >
                <Clock strokeWidth={1.5} className="h-5 w-5" />
              </div>
            </div>

            {/* Element Selector Tabs + Size Slider */}
            <div
              className={`border p-3.5 ${
                isLightMenu
                  ? 'border-slate-300 bg-[#f8fafc]'
                  : 'border-slate-800 bg-[#050d1a]'
              }`}
            >
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'cronosButton', label: 'Cronos' },
                    { id: 'pauseButton', label: 'Pausa' },
                    { id: 'topStats', label: 'Indicadores' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      playUiClick();
                      setSelectedHudKey(item.id);
                    }}
                    className={`font-mono-tech border px-2 py-2 text-[10px] uppercase tracking-[0.14em] transition ${
                      selectedHudKey === item.id
                        ? 'border-orange-500 bg-orange-500/15 text-orange-500'
                        : isLightMenu
                          ? 'border-slate-300 bg-white text-slate-700 hover:border-slate-500'
                          : 'border-slate-800 bg-[#081326] text-slate-400 hover:border-slate-600 hover:text-slate-200'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="mt-3.5 flex items-center justify-between gap-3">
                <span
                  className={`font-mono-tech text-[10px] uppercase tracking-[0.18em] ${
                    isLightMenu ? 'text-slate-700' : 'text-slate-300'
                  }`}
                >
                  Tamaño
                </span>
                <span className="font-mono-tech text-xs font-medium text-orange-500">
                  {Math.round(activeHudLayout.scale * 100)}%
                </span>
              </div>

              <div className="mt-2 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() =>
                    updateHudElement(selectedHudKey, {
                      scale: Math.max(0.65, Math.round((activeHudLayout.scale - 0.1) * 100) / 100),
                    })
                  }
                  className={`font-mono-tech flex h-8 w-8 items-center justify-center border text-sm transition ${
                    isLightMenu
                      ? 'border-slate-400 bg-white text-slate-900 hover:border-slate-800'
                      : 'border-slate-700 bg-[#081326] text-slate-200 hover:border-orange-500'
                  }`}
                >
                  -
                </button>
                <input
                  type="range"
                  min={0.65}
                  max={1.65}
                  step={0.05}
                  value={activeHudLayout.scale}
                  onChange={(e) =>
                    updateHudElement(selectedHudKey, {
                      scale: parseFloat(e.target.value),
                    })
                  }
                  className="h-1.5 flex-1 cursor-pointer accent-orange-500"
                />
                <button
                  type="button"
                  onClick={() =>
                    updateHudElement(selectedHudKey, {
                      scale: Math.min(1.65, Math.round((activeHudLayout.scale + 0.1) * 100) / 100),
                    })
                  }
                  className={`font-mono-tech flex h-8 w-8 items-center justify-center border text-sm transition ${
                    isLightMenu
                      ? 'border-slate-400 bg-white text-slate-900 hover:border-slate-800'
                      : 'border-slate-700 bg-[#081326] text-slate-200 hover:border-orange-500'
                  }`}
                >
                  +
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="nx-scroll flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {/* 1. MODO OSCURO / CLARO (Nivel / Grid) */}
          <section>
            <div className="mb-2 flex items-baseline justify-between gap-2">
              <p
                className={`font-mono-tech text-[10px] uppercase tracking-[0.2em] ${
                  isLightMenu ? 'text-slate-700' : 'text-slate-400'
                }`}
              >
                Modo Oscuro / Claro
              </p>
              <span
                className={`text-[11px] ${
                  isLightMenu ? 'text-slate-500' : 'text-slate-500'
                }`}
              >
                Grid dentro de niveles
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => selectAtmosphere('night')}
                className={`flex flex-col items-start border px-3.5 py-2.5 text-left transition ${
                  settings.atmosphere === 'night'
                    ? isLightMenu
                      ? 'border-orange-500 bg-orange-50/70 text-slate-900'
                      : 'border-orange-500/80 bg-[#091528] text-white'
                    : isLightMenu
                      ? 'border-slate-300 bg-white text-slate-700 hover:border-slate-500'
                      : 'border-slate-800 bg-[#060f1d] text-slate-300 hover:border-slate-600'
                }`}
              >
                <span className="flex items-center gap-2 font-display text-sm font-medium tracking-[0.05em]">
                  <Moon strokeWidth={1.4} className="h-3.5 w-3.5 text-sky-500" />
                  Modo Oscuro
                </span>
                <span className="font-mono-tech mt-0.5 text-[9.5px] uppercase tracking-[0.14em] text-slate-400">
                  Predeterminado
                </span>
              </button>

              <button
                type="button"
                onClick={() => selectAtmosphere('day')}
                className={`flex flex-col items-start border px-3.5 py-2.5 text-left transition ${
                  settings.atmosphere === 'day'
                    ? isLightMenu
                      ? 'border-orange-500 bg-orange-50/70 text-slate-900'
                      : 'border-orange-500/80 bg-[#091528] text-white'
                    : isLightMenu
                      ? 'border-slate-300 bg-white text-slate-700 hover:border-slate-500'
                      : 'border-slate-800 bg-[#060f1d] text-slate-300 hover:border-slate-600'
                }`}
              >
                <span className="flex items-center gap-2 font-display text-sm font-medium tracking-[0.05em]">
                  <Sun strokeWidth={1.4} className="h-3.5 w-3.5 text-amber-500" />
                  Modo Claro
                </span>
                <span className="font-mono-tech mt-0.5 text-[9.5px] uppercase tracking-[0.14em] text-slate-400">
                  Grid luminoso
                </span>
              </button>
            </div>
          </section>

          {/* 2. MENÚ OSCURO / CLARO */}
          <section>
            <div className="mb-2 flex items-baseline justify-between gap-2">
              <p
                className={`font-mono-tech text-[10px] uppercase tracking-[0.2em] ${
                  isLightMenu ? 'text-slate-700' : 'text-slate-400'
                }`}
              >
                Menú Oscuro / Claro
              </p>
              <span className="text-[11px] text-slate-500">Inicio y niveles</span>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => selectMenuTheme('dark')}
                className={`flex flex-col items-start border px-3.5 py-2.5 text-left transition ${
                  settings.menuTheme === 'dark'
                    ? isLightMenu
                      ? 'border-orange-500 bg-orange-50/70 text-slate-900'
                      : 'border-orange-500/80 bg-[#091528] text-white'
                    : isLightMenu
                      ? 'border-slate-300 bg-white text-slate-700 hover:border-slate-500'
                      : 'border-slate-800 bg-[#060f1d] text-slate-300 hover:border-slate-600'
                }`}
              >
                <span className="flex items-center gap-2 font-display text-sm font-medium tracking-[0.05em]">
                  <Moon strokeWidth={1.4} className="h-3.5 w-3.5 text-sky-500" />
                  Menú Oscuro
                </span>
                <span className="font-mono-tech mt-0.5 text-[9.5px] uppercase tracking-[0.14em] text-slate-400">
                  Predeterminado
                </span>
              </button>

              <button
                type="button"
                onClick={() => selectMenuTheme('light')}
                className={`flex flex-col items-start border px-3.5 py-2.5 text-left transition ${
                  settings.menuTheme === 'light'
                    ? isLightMenu
                      ? 'border-orange-500 bg-orange-50/70 text-slate-900'
                      : 'border-orange-500/80 bg-[#091528] text-white'
                    : isLightMenu
                      ? 'border-slate-300 bg-white text-slate-700 hover:border-slate-500'
                      : 'border-slate-800 bg-[#060f1d] text-slate-300 hover:border-slate-600'
                }`}
              >
                <span className="flex items-center gap-2 font-display text-sm font-medium tracking-[0.05em]">
                  <Sun strokeWidth={1.4} className="h-3.5 w-3.5 text-amber-500" />
                  Menú Claro
                </span>
                <span className="font-mono-tech mt-0.5 text-[9.5px] uppercase tracking-[0.14em] text-slate-400">
                  Blanco técnico
                </span>
              </button>
            </div>
          </section>

          {/* 3. MODO 3D / 2D + VISTA PREVIA ANIMADA */}
          <section>
            <div className="mb-2 flex items-baseline justify-between gap-2">
              <p
                className={`font-mono-tech text-[10px] uppercase tracking-[0.2em] ${
                  isLightMenu ? 'text-slate-700' : 'text-slate-400'
                }`}
              >
                Modo 3D / 2D
              </p>
              <span className="text-[11px] text-slate-500">Profundidad de cubos</span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => selectRenderMode('3d')}
                className={`flex flex-col items-start border px-3.5 py-2.5 text-left transition ${
                  is3d
                    ? isLightMenu
                      ? 'border-orange-500 bg-orange-50/70 text-slate-900'
                      : 'border-orange-500/80 bg-[#091528] text-white'
                    : isLightMenu
                      ? 'border-slate-300 bg-white text-slate-700 hover:border-slate-500'
                      : 'border-slate-800 bg-[#060f1d] text-slate-300 hover:border-slate-600'
                }`}
              >
                <span className="flex items-center gap-2 font-display text-sm font-medium tracking-[0.05em]">
                  <Box strokeWidth={1.4} className="h-3.5 w-3.5 text-orange-500" />
                  Modo 3D
                </span>
                <span className="font-mono-tech mt-0.5 text-[9.5px] uppercase tracking-[0.14em] text-slate-400">
                  Con relieve
                </span>
              </button>

              <button
                type="button"
                onClick={() => selectRenderMode('2d')}
                className={`flex flex-col items-start border px-3.5 py-2.5 text-left transition ${
                  !is3d
                    ? isLightMenu
                      ? 'border-orange-500 bg-orange-50/70 text-slate-900'
                      : 'border-orange-500/80 bg-[#091528] text-white'
                    : isLightMenu
                      ? 'border-slate-300 bg-white text-slate-700 hover:border-slate-500'
                      : 'border-slate-800 bg-[#060f1d] text-slate-300 hover:border-slate-600'
                }`}
              >
                <span className="flex items-center gap-2 font-display text-sm font-medium tracking-[0.05em]">
                  <Square strokeWidth={1.4} className="h-3.5 w-3.5 text-sky-500" />
                  Modo 2D
                </span>
                <span className="font-mono-tech mt-0.5 text-[9.5px] uppercase tracking-[0.14em] text-slate-400">
                  Plano limpio
                </span>
              </button>
            </div>

            {/* Animated 3D <-> 2D Cube Depth Preview */}
            <div
              className={`mt-2.5 flex items-center justify-between border px-4 py-3 transition-colors duration-300 ${
                isDayGrid
                  ? 'border-slate-300 bg-[#eef2f6]'
                  : 'border-slate-800 bg-[#040c18]'
              }`}
              style={{
                backgroundImage: isDayGrid
                  ? 'linear-gradient(to right, rgba(15, 23, 42, 0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(15, 23, 42, 0.08) 1px, transparent 1px)'
                  : 'linear-gradient(to right, rgba(148, 185, 225, 0.1) 1px, transparent 1px), linear-gradient(to bottom, rgba(148, 185, 225, 0.1) 1px, transparent 1px)',
                backgroundSize: '20px 20px',
              }}
            >
              <div>
                <div
                  className={`font-mono-tech text-[9.5px] uppercase tracking-[0.16em] ${
                    isDayGrid ? 'text-slate-600' : 'text-slate-400'
                  }`}
                >
                  Vista previa
                </div>
                <div
                  className={`font-display mt-0.5 text-sm font-medium tracking-[0.06em] ${
                    isDayGrid ? 'text-slate-900' : 'text-slate-100'
                  }`}
                >
                  {is3d ? 'Volumen 3D activo' : 'Geometría 2D plana'}
                </div>
              </div>

              <div className="flex items-center gap-6 pr-1">
                {/* Animated Lift Umbra Cube */}
                <div
                  className="relative h-8 w-8 transition-transform duration-300 ease-out"
                  style={{
                    transform: is3d ? 'translate(-2px, 2px) scale(1)' : 'translate(0px, 0px) scale(0.96)',
                  }}
                >
                  {/* Drop shadow */}
                  <div
                    className={`absolute inset-0 transition-all duration-300 ${
                      is3d ? 'translate-x-1 translate-y-1 opacity-100' : 'translate-x-0.5 translate-y-0.5 opacity-60'
                    }`}
                    style={{ background: isDayGrid ? 'rgba(15,23,42,0.16)' : 'rgba(0,0,0,0.42)' }}
                  />
                  {/* Top 3D cap strip */}
                  <div
                    className="absolute left-[1.5px] right-[1.5px] -top-[5px] h-[5px] origin-bottom transition-all duration-300 ease-out"
                    style={{
                      background: charPalette.top,
                      opacity: is3d ? 1 : 0,
                      transform: is3d ? 'scaleY(1) translateY(0)' : 'scaleY(0) translateY(4px)',
                    }}
                  />
                  {/* Right 3D extrusion side */}
                  <div
                    className="absolute -right-[5px] -top-[2px] bottom-[2px] w-[5px] origin-left transition-all duration-300 ease-out"
                    style={{
                      background: charPalette.right,
                      opacity: is3d ? 1 : 0,
                      transform: is3d ? 'scaleX(1) translateX(0)' : 'scaleX(0) translateX(-4px)',
                    }}
                  />
                  {/* Front cube face */}
                  <div
                    className="relative flex h-8 w-8 items-start justify-center gap-[5px] pt-[8px] transition-colors duration-300"
                    style={{
                      backgroundColor: charPalette.front,
                      border: `2px solid ${charPalette.innerStroke}`,
                    }}
                  >
                    <span
                      className="h-[6.5px] w-[5px]"
                      style={{ backgroundColor: charPalette.eyeColor }}
                    />
                    <span
                      className="h-[6.5px] w-[5px]"
                      style={{ backgroundColor: charPalette.eyeColor }}
                    />
                  </div>
                </div>

                {/* Animated Deleter Cube */}
                <div
                  className="relative h-7 w-7 transition-transform duration-300 ease-out"
                  style={{
                    transform: is3d ? 'translate(-2px, 2px) scale(1)' : 'translate(0px, 0px) scale(0.96)',
                  }}
                >
                  {/* Top peach extrusion */}
                  <div
                    className="absolute inset-x-0 -top-[5px] h-[5px] origin-bottom transition-all duration-300 ease-out"
                    style={{
                      background: '#fb923c',
                      clipPath: 'polygon(0 100%, 5px 0, 100% 0, calc(100% - 5px) 100%)',
                      width: 'calc(100% + 5px)',
                      opacity: is3d ? 1 : 0,
                      transform: is3d ? 'scaleY(1) translateY(0)' : 'scaleY(0) translateY(4px)',
                    }}
                  />
                  {/* Right dark orange extrusion */}
                  <div
                    className="absolute -right-[5px] -top-[5px] bottom-0 w-[5px] origin-left transition-all duration-300 ease-out"
                    style={{
                      background: '#9a3412',
                      clipPath: 'polygon(0 5px, 100% 0, 100% calc(100% - 5px), 0 100%)',
                      height: 'calc(100% + 5px)',
                      opacity: is3d ? 1 : 0,
                      transform: is3d ? 'scaleX(1) translateX(0)' : 'scaleX(0) translateX(-4px)',
                    }}
                  />
                  {/* Front face */}
                  <div
                    className={`relative h-7 w-7 bg-[#f97316] transition-all duration-300 ${
                      isDayGrid ? 'border border-[#c2410c]' : ''
                    }`}
                  >
                    <div className="ml-[3px] mt-[3px] h-[6px] w-[9px] bg-orange-200/30" />
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* 4. CUADRÍCULA */}
          <section>
            <p
              className={`font-mono-tech mb-2 text-[10px] uppercase tracking-[0.2em] ${
                isLightMenu ? 'text-slate-700' : 'text-slate-400'
              }`}
            >
              Contraste de cuadrícula
            </p>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'subtle', label: 'Sutil' },
                  { id: 'standard', label: 'Estándar' },
                  { id: 'high', label: 'Alto' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => selectGrid(opt.id)}
                  className={`border px-3 py-2 text-center font-display text-sm font-medium tracking-[0.06em] transition ${
                    settings.gridContrast === opt.id
                      ? isLightMenu
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-cyan-400/75 bg-cyan-950/35 text-cyan-200'
                      : isLightMenu
                        ? 'border-slate-300 bg-white text-slate-700 hover:border-slate-500'
                        : 'border-slate-800 bg-[#060f1d] text-slate-400 hover:border-slate-600 hover:text-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </section>

          {/* 5. DEPURACIÓN Y OPTIMIZACIÓN */}
          <section className="space-y-2">
            <p
              className={`font-mono-tech text-[10px] uppercase tracking-[0.2em] ${
                isLightMenu ? 'text-slate-700' : 'text-slate-400'
              }`}
            >
              Depuración y optimización
            </p>

            <button
              type="button"
              onClick={() => {
                playUiClick();
                onUpdate({ showHitboxes: !settings.showHitboxes });
              }}
              className={`flex w-full items-center justify-between border px-3.5 py-2.5 text-left transition ${
                isLightMenu
                  ? 'border-slate-300 bg-white hover:border-slate-600'
                  : 'border-slate-800 bg-[#060f1d] hover:border-slate-600'
              }`}
            >
              <div className="pr-3">
                <div
                  className={`flex items-center gap-2 font-display text-sm font-medium tracking-[0.04em] ${
                    isLightMenu ? 'text-slate-900' : 'text-slate-100'
                  }`}
                >
                  {settings.showHitboxes ? (
                    <Eye strokeWidth={1.4} className="h-3.5 w-3.5 text-cyan-500" />
                  ) : (
                    <EyeOff strokeWidth={1.4} className="h-3.5 w-3.5 text-slate-500" />
                  )}
                  Mostrar hitboxes
                </div>
                <p className="mt-0.5 text-xs text-slate-500">
                  Nave en cian y obstáculos en morado.
                </p>
              </div>
              <span
                className={`flex h-5 w-9 shrink-0 items-center rounded-full border p-0.5 transition ${
                  settings.showHitboxes
                    ? 'justify-end border-cyan-500 bg-cyan-500/20'
                    : isLightMenu
                      ? 'justify-start border-slate-400 bg-slate-200'
                      : 'justify-start border-slate-700 bg-slate-900'
                }`}
              >
                <span
                  className={`h-3 w-3 rounded-full transition-transform ${
                    settings.showHitboxes ? 'bg-cyan-500' : 'bg-slate-500'
                  }`}
                />
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                playUiClick();
                onUpdate({ disableTransitions: !settings.disableTransitions });
              }}
              className={`flex w-full items-center justify-between border px-3.5 py-2.5 text-left transition ${
                isLightMenu
                  ? 'border-slate-300 bg-white hover:border-slate-600'
                  : 'border-slate-800 bg-[#060f1d] hover:border-slate-600'
              }`}
            >
              <div className="pr-3">
                <div
                  className={`flex items-center gap-2 font-display text-sm font-medium tracking-[0.04em] ${
                    isLightMenu ? 'text-slate-900' : 'text-slate-100'
                  }`}
                >
                  <Zap
                    strokeWidth={1.4}
                    className={`h-3.5 w-3.5 ${
                      settings.disableTransitions ? 'text-orange-500' : 'text-slate-500'
                    }`}
                  />
                  Eliminar transiciones
                </div>
                <p className="mt-0.5 text-xs text-slate-500">
                  Desactiva animaciones y cambios animados de pantalla.
                </p>
              </div>
              <span
                className={`flex h-5 w-9 shrink-0 items-center rounded-full border p-0.5 transition ${
                  settings.disableTransitions
                    ? 'justify-end border-orange-500 bg-orange-500/25'
                    : isLightMenu
                      ? 'justify-start border-slate-400 bg-slate-200'
                      : 'justify-start border-slate-700 bg-slate-900'
                }`}
              >
                <span
                  className={`h-3 w-3 rounded-full transition-transform ${
                    settings.disableTransitions ? 'bg-orange-500' : 'bg-slate-500'
                  }`}
                />
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                playUiClick();
                onUpdate({ countdownEnabled: !settings.countdownEnabled });
              }}
              className={`flex w-full items-center justify-between border px-3.5 py-2.5 text-left transition ${
                isLightMenu
                  ? 'border-slate-300 bg-white hover:border-slate-600'
                  : 'border-slate-800 bg-[#060f1d] hover:border-slate-600'
              }`}
            >
              <div className="pr-3">
                <div
                  className={`flex items-center gap-2 font-display text-sm font-medium tracking-[0.04em] ${
                    isLightMenu ? 'text-slate-900' : 'text-slate-100'
                  }`}
                >
                  <Timer
                    strokeWidth={1.4}
                    className={`h-3.5 w-3.5 ${
                      settings.countdownEnabled ? 'text-orange-500' : 'text-slate-500'
                    }`}
                  />
                  Cuenta regresiva (3s)
                </div>
                <p className="mt-0.5 text-xs text-slate-500">
                  Muestra un conteo de 3 segundos al iniciar o reanudar vuelo.
                </p>
              </div>
              <span
                className={`flex h-5 w-9 shrink-0 items-center rounded-full border p-0.5 transition ${
                  settings.countdownEnabled
                    ? 'justify-end border-orange-500 bg-orange-500/25'
                    : isLightMenu
                      ? 'justify-start border-slate-400 bg-slate-200'
                      : 'justify-start border-slate-700 bg-slate-900'
                }`}
              >
                <span
                  className={`h-3 w-3 rounded-full transition-transform ${
                    settings.countdownEnabled ? 'bg-orange-500' : 'bg-slate-500'
                  }`}
                />
              </span>
            </button>
          </section>

          {/* 6. HUD EN PARTIDA */}
          <section>
            <div className="mb-2 flex items-baseline justify-between gap-2">
              <p
                className={`font-mono-tech text-[10px] uppercase tracking-[0.2em] ${
                  isLightMenu ? 'text-slate-700' : 'text-slate-400'
                }`}
              >
                HUD
              </p>
              <span className="text-[11px] text-slate-500">Botones y tamaño</span>
            </div>
            <button
              type="button"
              onClick={() => {
                playUiClick();
                setEditingHud(true);
              }}
              className={`flex w-full items-center justify-between border px-3.5 py-3 text-left transition ${
                isLightMenu
                  ? 'border-slate-800/80 bg-white hover:border-orange-500'
                  : 'border-orange-500/45 bg-[#071122] hover:border-orange-500'
              }`}
            >
              <div>
                <div
                  className={`flex items-center gap-2 font-display text-sm font-medium tracking-[0.04em] ${
                    isLightMenu ? 'text-slate-900' : 'text-slate-100'
                  }`}
                >
                  <Move strokeWidth={1.4} className="h-3.5 w-3.5 text-orange-500" />
                  Personalizar HUD
                </div>
                <p className="mt-0.5 text-xs text-slate-500">
                  Mueve y ajusta el tamaño de Cronos, Pausa e indicadores sobre el grid.
                </p>
              </div>
              <span className="font-mono-tech shrink-0 border border-orange-500/50 px-2.5 py-1 text-[9.5px] uppercase tracking-[0.16em] text-orange-500">
                Editar
              </span>
            </button>
          </section>

          {/* 7. HISTORIA Y TUTORIAL */}
          {(onReplayIntro || onReplayTutorial) && (
            <section>
              <div className="mb-2 flex items-baseline justify-between gap-2">
                <p
                  className={`font-mono-tech text-[10px] uppercase tracking-[0.2em] ${
                    isLightMenu ? 'text-slate-700' : 'text-slate-400'
                  }`}
                >
                  Historia y Tutorial
                </p>
                <span className="text-[11px] text-slate-500">Repetir secuencias</span>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {onReplayIntro && (
                  <button
                    type="button"
                    onClick={() => {
                      playUiClick();
                      onReplayIntro();
                    }}
                    className={`flex flex-col items-start border px-3.5 py-2.5 text-left transition ${
                      isLightMenu
                        ? 'border-slate-300 bg-white text-slate-800 hover:border-orange-500'
                        : 'border-slate-800 bg-[#060f1d] text-slate-200 hover:border-orange-500/75 hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-2 font-display text-sm font-medium tracking-[0.05em]">
                      <Film strokeWidth={1.4} className="h-3.5 w-3.5 text-sky-400" />
                      Ver introducción
                    </span>
                    <span className="font-mono-tech mt-0.5 text-[9.5px] uppercase tracking-[0.14em] text-slate-400">
                      Cinemática + Lab
                    </span>
                  </button>
                )}

                {onReplayTutorial && (
                  <button
                    type="button"
                    onClick={() => {
                      playUiClick();
                      onReplayTutorial();
                    }}
                    className={`flex flex-col items-start border px-3.5 py-2.5 text-left transition ${
                      isLightMenu
                        ? 'border-slate-300 bg-white text-slate-800 hover:border-orange-500'
                        : 'border-slate-800 bg-[#060f1d] text-slate-200 hover:border-orange-500/75 hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-2 font-display text-sm font-medium tracking-[0.05em]">
                      <Play strokeWidth={1.4} className="h-3.5 w-3.5 text-orange-500" />
                      Ver tutorial
                    </span>
                    <span className="font-mono-tech mt-0.5 text-[9.5px] uppercase tracking-[0.14em] text-slate-400">
                      Práctica en grid
                    </span>
                  </button>
                )}
              </div>
            </section>
          )}
        </div>
        )}

        {/* Footer CTA */}
        <div
          className={`border-t px-6 py-4 transition-colors duration-200 ${
            isLightMenu
              ? 'border-slate-300 bg-[#f4f7fb]'
              : 'border-slate-800/80 bg-[#050d1a]'
          }`}
        >
          <button
            type="button"
            onClick={() => {
              if (editingHud) {
                playUiClick();
                setEditingHud(false);
              } else {
                handleClose();
              }
            }}
            className={`font-mono-tech w-full border bg-transparent py-2.5 text-[11px] font-normal uppercase tracking-[0.2em] transition ${
              isLightMenu
                ? 'border-slate-800 text-slate-900 hover:bg-slate-200/70'
                : 'border-slate-700/80 text-slate-200 hover:border-slate-500 hover:text-white'
            }`}
          >
            {editingHud ? 'Guardar HUD y volver' : 'Volver al rango'}
          </button>
        </div>
      </div>
    </div>
  );
}
