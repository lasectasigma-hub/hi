import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  Clock,
  CornerDownLeft,
  Feather,
  Ghost,
  Heart,
  Lock,
  MoveHorizontal,
  Settings,
  Shield,
  Square,
  Target,
  Zap,
} from 'lucide-react';
import { CRONOS_SKILL_COST, DASH_SKILL_COST } from '../data/gameData';
import type { SaveState } from '../types/game';
import { playUiClick, playWinChime } from '../utils/audio';
import { NaveCornerBadge } from './NaveLogo';
import { SpaceDetails } from './SpaceDetails';

interface SkillTreeScreenProps {
  save: SaveState;
  onBack: () => void;
  onOpenSettings: () => void;
  onBuyDash: () => void;
  onToggleEquipDash: () => void;
  onBuyCronos: () => void;
  onToggleEquipCronos: () => void;
}

interface DecoNode {
  id: string;
  x: number; // in 1000x760 viewBox
  y: number;
  size: 'md' | 'sm';
  icon:
    | 'speed'
    | 'shield'
    | 'momentum'
    | 'airbrake'
    | 'rebound'
    | 'chronos'
    | 'dodge'
    | 'heart'
    | 'feather'
    | 'target';
}

const HEX_POINTS = '50,3 93,26 93,74 50,97 7,74 7,26';

// Spacious curved SVG paths in 1000x760 viewBox with Dash anchored at top center (500, 86)
const TREE_CONNECTIONS: Array<{ d: string; fromDash?: boolean; toCronos?: boolean }> = [
  // Three primary branches sweeping down from Dash (500, 86)
  { d: 'M 500 86 C 500 155, 500 175, 500 235', fromDash: true, toCronos: true },
  { d: 'M 500 86 C 390 120, 315 165, 245 225', fromDash: true },
  { d: 'M 500 86 C 610 120, 685 165, 755 225', fromDash: true },

  // Center spine
  { d: 'M 500 235 C 435 288, 415 325, 415 380' },
  { d: 'M 500 235 C 565 288, 585 325, 585 380' },
  { d: 'M 415 380 C 415 445, 455 480, 500 525' },
  { d: 'M 585 380 C 585 445, 545 480, 500 525' },
  { d: 'M 500 525 C 500 590, 500 620, 500 675' },

  // Left wing
  { d: 'M 245 225 C 185 275, 150 320, 135 385' },
  { d: 'M 245 225 C 258 300, 272 355, 275 425' },
  { d: 'M 135 385 C 110 460, 95 510, 85 575' },
  { d: 'M 275 425 C 248 500, 230 555, 215 620' },
  { d: 'M 135 385 C 195 405, 230 415, 275 425' },

  // Right wing
  { d: 'M 755 225 C 815 275, 850 320, 865 385' },
  { d: 'M 755 225 C 742 300, 728 355, 725 425' },
  { d: 'M 865 385 C 890 460, 905 510, 915 575' },
  { d: 'M 725 425 C 752 500, 770 555, 785 620' },
  { d: 'M 865 385 C 805 405, 770 415, 725 425' },
];

const DECO_NODES: DecoNode[] = [
  // Center spine (c1 at 500,235 replaced by real Cronos skill!)
  { id: 'c2', x: 415, y: 380, size: 'sm', icon: 'shield' },
  { id: 'c3', x: 585, y: 380, size: 'sm', icon: 'momentum' },
  { id: 'c4', x: 500, y: 525, size: 'md', icon: 'chronos' },
  { id: 'c5', x: 500, y: 675, size: 'sm', icon: 'target' },

  // Left wing
  { id: 'l1', x: 245, y: 225, size: 'md', icon: 'airbrake' },
  { id: 'l2', x: 135, y: 385, size: 'md', icon: 'rebound' },
  { id: 'l3', x: 275, y: 425, size: 'sm', icon: 'feather' },
  { id: 'l4', x: 85, y: 575, size: 'md', icon: 'dodge' },
  { id: 'l5', x: 215, y: 620, size: 'sm', icon: 'heart' },

  // Right wing
  { id: 'r1', x: 755, y: 225, size: 'md', icon: 'shield' },
  { id: 'r2', x: 865, y: 385, size: 'md', icon: 'momentum' },
  { id: 'r3', x: 725, y: 425, size: 'sm', icon: 'speed' },
  { id: 'r4', x: 915, y: 575, size: 'md', icon: 'heart' },
  { id: 'r5', x: 785, y: 620, size: 'sm', icon: 'chronos' },
];

function renderDecoIcon(icon: DecoNode['icon'], className: string) {
  switch (icon) {
    case 'speed':
      return <Zap strokeWidth={1.4} className={className} />;
    case 'shield':
      return <Shield strokeWidth={1.4} className={className} />;
    case 'momentum':
      return <Activity strokeWidth={1.4} className={className} />;
    case 'airbrake':
      return <Square strokeWidth={1.4} className={className} />;
    case 'rebound':
      return <CornerDownLeft strokeWidth={1.4} className={className} />;
    case 'chronos':
      return <Clock strokeWidth={1.4} className={className} />;
    case 'dodge':
      return <Ghost strokeWidth={1.4} className={className} />;
    case 'heart':
      return <Heart strokeWidth={1.4} className={className} />;
    case 'feather':
      return <Feather strokeWidth={1.4} className={className} />;
    case 'target':
      return <Target strokeWidth={1.4} className={className} />;
  }
}

export function SkillTreeScreen({
  save,
  onBack,
  onOpenSettings,
  onBuyDash,
  onToggleEquipDash,
  onBuyCronos,
  onToggleEquipCronos,
}: SkillTreeScreenProps) {
  const isLight = save.settings.menuTheme === 'light';
  const hasDash = save.skills.includes('dash');
  const dashEquipped = save.equippedSkills.includes('dash');
  const canAffordDash = save.points >= DASH_SKILL_COST;

  const hasCronos = save.skills.includes('cronos');
  const cronosEquipped = save.equippedSkills.includes('cronos');
  const canAffordCronos = save.points >= CRONOS_SKILL_COST;

  const [focusedSkill, setFocusedSkill] = useState<'dash' | 'cronos' | null>(null);
  const [lockedNoticeOpen, setLockedNoticeOpen] = useState(false);
  const [unlockTiltCycle, setUnlockTiltCycle] = useState(0);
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

  const handlePurchaseSkill = (skill: 'dash' | 'cronos') => {
    if (skill === 'dash') {
      if (!canAffordDash || hasDash) return;
      playWinChime();
      onBuyDash();
    } else {
      if (!canAffordCronos || hasCronos) return;
      playWinChime();
      onBuyCronos();
    }
    setFocusedSkill(null);
    setUnlockTiltCycle((c) => c + 1);
  };

  return (
    <div
      className={`relative flex h-full w-full flex-col overflow-hidden transition-colors duration-300 ${
        isLight ? 'bg-[#eef2f6] text-slate-900' : 'bg-[#02060e] text-slate-100'
      }`}
    >
      {!isLight && (
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 24%, rgba(12, 32, 62, 0.42) 0%, rgba(4, 10, 20, 0.96) 58%, #010308 100%)',
          }}
        />
      )}

      <SpaceDetails
        light={isLight}
        withGrid={isLight}
        disableAnimations={save.settings.disableTransitions}
      />

      {/* Header */}
      <header
        style={{ animationDelay: '40ms' }}
        className={`nx-anim-up relative z-20 flex items-center justify-between border-b px-4 py-3.5 sm:px-7 ${
          isLight
            ? 'border-slate-800/35 bg-white/90'
            : 'border-slate-800/80 bg-[#040a16]/90'
        }`}
      >
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              playUiClick();
              if (focusedSkill) {
                setFocusedSkill(null);
              } else {
                onBack();
              }
            }}
            aria-label={focusedSkill ? 'Alejar vista del árbol' : 'Volver'}
            className={`flex h-9 w-9 items-center justify-center border transition ${
              isLight
                ? 'border-slate-800 bg-white text-slate-900 hover:bg-slate-100'
                : 'border-slate-800 bg-[#071122] text-slate-300 hover:border-slate-600 hover:text-white'
            }`}
          >
            <ArrowLeft strokeWidth={1.4} className="h-4 w-4" />
          </button>

          <NaveCornerBadge size={30} light={isLight} />

          <div className="leading-tight">
            <div
              className={`font-display text-sm font-medium tracking-[0.2em] ${
                isLight ? 'text-slate-900' : 'text-slate-100'
              }`}
            >
              ÁRBOL DE HABILIDADES
            </div>
            <div
              className={`font-mono-tech text-[8.5px] uppercase tracking-[0.2em] ${
                isLight ? 'text-slate-600' : 'text-slate-400'
              }`}
            >
              Mejoras de vuelo
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div
            className={`flex items-baseline gap-2 border-r pr-3 ${
              isLight ? 'border-slate-300' : 'border-slate-800'
            }`}
          >
            <span
              className={`font-mono-tech text-[9.5px] uppercase tracking-[0.16em] ${
                isLight ? 'text-slate-600' : 'text-slate-400'
              }`}
            >
              Puntos
            </span>
            <span className="font-mono-tech text-sm font-medium text-orange-500">
              {save.points}
            </span>
          </div>

          <button
            type="button"
            onClick={handleOpenSettingsClick}
            aria-label="Abrir configuración"
            className={`flex h-9 w-9 items-center justify-center border transition ${
              isLight
                ? 'border-slate-800 bg-white text-slate-900 hover:border-orange-500 hover:text-orange-600'
                : 'border-slate-800 bg-[#071122] text-sky-400 hover:border-slate-600 hover:text-sky-300'
            }`}
          >
            <Settings
              strokeWidth={1.4}
              className={`h-4 w-4 ${gearSpinning ? 'nx-anim-gear-spin' : ''}`}
            />
          </button>
        </div>
      </header>

      {/* Spacious Interactive Branching Skill Tree Stage */}
      <main
        onClick={() => {
          if (focusedSkill) setFocusedSkill(null);
        }}
        className="nx-scroll relative z-10 flex flex-1 items-center justify-center overflow-auto p-4 sm:p-8"
      >
        {/* Zoomable & Tiltable Tree Container */}
        <div
          key={`tree-unlock-${unlockTiltCycle}`}
          style={{
            transform: focusedSkill ? 'scale(1.34)' : 'scale(1)',
            transition: save.settings.disableTransitions
              ? 'none'
              : 'transform 380ms cubic-bezier(0.16, 1, 0.3, 1), opacity 300ms ease, filter 300ms ease',
          }}
          className={`relative aspect-[1000/760] w-full min-w-[540px] max-w-[920px] origin-center ${
            focusedSkill ? 'pointer-events-none opacity-20 blur-[2px]' : 'opacity-100'
          } ${unlockTiltCycle > 0 && !save.settings.disableTransitions ? 'nx-anim-skill-unlock' : ''}`}
        >
          {/* Curved Connecting Paths */}
          <svg
            viewBox="0 0 1000 760"
            className="pointer-events-none absolute inset-0 h-full w-full"
            preserveAspectRatio="none"
          >
            {TREE_CONNECTIONS.map((conn, idx) => {
              const lit = Boolean((conn.fromDash && hasDash) || (conn.toCronos && hasCronos));
              return (
                <path
                  key={idx}
                  d={conn.d}
                  fill="none"
                  stroke={
                    lit
                      ? '#f97316'
                      : isLight
                        ? 'rgba(15, 23, 42, 0.22)'
                        : 'rgba(148, 163, 184, 0.22)'
                  }
                  strokeWidth={lit ? 2.2 : 1.5}
                  className="transition-colors duration-300"
                />
              );
            })}
          </svg>

          {/* TOP CENTER NODE — DASH LATERAL (Hexagon with opposing arrows) */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              playUiClick();
              setLockedNoticeOpen(false);
              setFocusedSkill('dash');
            }}
            style={{ left: '50%', top: '11.3%' }}
            aria-label="Habilidad Dash Lateral"
            className="group absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer focus:outline-none"
          >
            <div className="relative flex h-16 w-16 items-center justify-center transition-transform duration-200 group-hover:scale-105 sm:h-[74px] sm:w-[74px]">
              <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full">
                <polygon
                  points={HEX_POINTS}
                  fill={
                    hasDash
                      ? isLight
                        ? '#fff7ed'
                        : '#16110e'
                      : isLight
                        ? '#e2e8f0'
                        : '#08101e'
                  }
                  stroke={
                    hasDash
                      ? '#f97316'
                      : isLight
                        ? '#475569'
                        : 'rgba(148, 163, 184, 0.38)'
                  }
                  strokeWidth={hasDash ? '2.6' : '1.9'}
                />
              </svg>

              <MoveHorizontal
                strokeWidth={1.6}
                className={`relative z-10 h-7 w-7 transition-colors duration-300 sm:h-8 sm:w-8 ${
                  hasDash
                    ? 'text-orange-500'
                    : isLight
                      ? 'text-slate-600'
                      : 'text-slate-400'
                }`}
              />

              <span
                className={`font-mono-tech absolute -bottom-5 left-1/2 -translate-x-1/2 whitespace-nowrap text-[9.5px] uppercase tracking-[0.18em] ${
                  hasDash
                    ? 'text-orange-500'
                    : isLight
                      ? 'text-slate-600'
                      : 'text-slate-400'
                }`}
              >
                Dash {hasDash ? (dashEquipped ? '· Activo' : '· Listo') : ''}
              </span>
            </div>
          </button>

          {/* DIRECTLY BELOW DASH — CRONOS (Hexagon with minimalist clock) */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              playUiClick();
              setLockedNoticeOpen(false);
              setFocusedSkill('cronos');
            }}
            style={{ left: '50%', top: '30.9%' }}
            aria-label="Habilidad Cronos"
            className="group absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer focus:outline-none"
          >
            <div className="relative flex h-16 w-16 items-center justify-center transition-transform duration-200 group-hover:scale-105 sm:h-[72px] sm:w-[72px]">
              <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full">
                <polygon
                  points={HEX_POINTS}
                  fill={
                    hasCronos
                      ? isLight
                        ? '#fff7ed'
                        : '#16110e'
                      : isLight
                        ? '#e2e8f0'
                        : '#08101e'
                  }
                  stroke={
                    hasCronos
                      ? '#f97316'
                      : isLight
                        ? '#475569'
                        : 'rgba(148, 163, 184, 0.38)'
                  }
                  strokeWidth={hasCronos ? '2.6' : '1.9'}
                />
              </svg>

              <Clock
                strokeWidth={1.6}
                className={`relative z-10 h-7 w-7 transition-colors duration-300 sm:h-8 sm:w-8 ${
                  hasCronos
                    ? 'text-orange-500'
                    : isLight
                      ? 'text-slate-600'
                      : 'text-slate-400'
                }`}
              />

              <span
                className={`font-mono-tech absolute -bottom-5 left-1/2 -translate-x-1/2 whitespace-nowrap text-[9.5px] uppercase tracking-[0.18em] ${
                  hasCronos
                    ? 'text-orange-500'
                    : isLight
                      ? 'text-slate-600'
                      : 'text-slate-400'
                }`}
              >
                Cronos {hasCronos ? (cronosEquipped ? '· Activo' : '· Listo') : ''}
              </span>
            </div>
          </button>

          {/* DECORATIVE LOCKED HEXAGON NODES */}
          {DECO_NODES.map((node) => {
            const leftPct = `${(node.x / 1000) * 100}%`;
            const topPct = `${(node.y / 760) * 100}%`;
            const isMed = node.size === 'md';

            return (
              <button
                key={node.id}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  playUiClick();
                  setFocusedSkill(null);
                  setLockedNoticeOpen(true);
                }}
                style={{ left: leftPct, top: topPct }}
                aria-label="Habilidad bloqueada"
                className="group absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer focus:outline-none"
              >
                <div
                  className={`relative flex items-center justify-center transition-transform duration-150 group-hover:scale-105 ${
                    isMed ? 'h-12 w-12 sm:h-14 sm:w-14' : 'h-9 w-9 sm:h-11 sm:w-11'
                  }`}
                >
                  <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full">
                    <polygon
                      points={HEX_POINTS}
                      fill={isLight ? '#e2e8f0' : '#070e1b'}
                      stroke={isLight ? 'rgba(51, 65, 85, 0.45)' : 'rgba(148, 163, 184, 0.28)'}
                      strokeWidth="2.1"
                    />
                  </svg>

                  {renderDecoIcon(
                    node.icon,
                    `relative z-10 ${
                      isMed ? 'h-4 w-4 sm:h-5 sm:w-5' : 'h-3.5 w-3.5 sm:h-4 sm:w-4'
                    } ${isLight ? 'text-slate-500' : 'text-slate-500'}`,
                  )}

                  {/* Minimal corner lock badge */}
                  <span
                    className={`absolute -bottom-1 -left-1 z-20 flex h-4 w-4 items-center justify-center border ${
                      isLight
                        ? 'border-slate-500 bg-white text-slate-600'
                        : 'border-slate-700 bg-[#050b16] text-slate-400'
                    }`}
                  >
                    <Lock strokeWidth={1.6} className="h-2.5 w-2.5" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* ZOOMED SKILL FOCUS VIEW — Large Hexagon + Icon on Left, Details Window on Right */}
        {focusedSkill && (
          <div
            onClick={(e) => {
              if (e.target === e.currentTarget) setFocusedSkill(null);
            }}
            className="nx-anim-fade fixed inset-0 z-30 flex items-center justify-center p-5 backdrop-blur-[2px]"
          >
            {(() => {
              const isDash = focusedSkill === 'dash';
              const unlocked = isDash ? hasDash : hasCronos;
              const equipped = isDash ? dashEquipped : cronosEquipped;
              const cost = isDash ? DASH_SKILL_COST : CRONOS_SKILL_COST;
              const canAfford = isDash ? canAffordDash : canAffordCronos;

              return (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="flex flex-col items-center justify-center gap-6 sm:flex-row sm:gap-10"
                >
                  {/* Large Zoomed Hexagon */}
                  <div className="nx-anim-modal-in relative flex h-40 w-40 shrink-0 items-center justify-center sm:h-48 sm:w-48">
                    <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full">
                      <polygon
                        points={HEX_POINTS}
                        fill={
                          unlocked
                            ? isLight
                              ? '#fff7ed'
                              : '#17100c'
                            : isLight
                              ? '#e2e8f0'
                              : '#091222'
                        }
                        stroke={
                          unlocked
                            ? '#f97316'
                            : isLight
                              ? '#334155'
                              : 'rgba(249, 115, 22, 0.7)'
                        }
                        strokeWidth="2.2"
                      />
                    </svg>

                    {isDash ? (
                      <MoveHorizontal
                        strokeWidth={1.5}
                        className={`relative z-10 h-16 w-16 sm:h-20 sm:w-20 ${
                          unlocked
                            ? 'text-orange-500'
                            : isLight
                              ? 'text-slate-700'
                              : 'text-slate-200'
                        }`}
                      />
                    ) : (
                      <Clock
                        strokeWidth={1.5}
                        className={`relative z-10 h-16 w-16 sm:h-20 sm:w-20 ${
                          unlocked
                            ? 'text-orange-500'
                            : isLight
                              ? 'text-slate-700'
                              : 'text-slate-200'
                        }`}
                      />
                    )}
                  </div>

                  {/* Detail & Purchase/Equip Window to the Right */}
                  <aside
                    className={`nx-anim-modal-in w-full max-w-[300px] border p-5 sm:w-[320px] sm:p-6 ${
                      isLight
                        ? 'border-slate-900 bg-white text-slate-900 shadow-2xl'
                        : 'border-[#c25e1e]/65 bg-[#060f1d]/96 text-slate-100 shadow-2xl'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-tech text-[9.5px] uppercase tracking-[0.22em] text-orange-500">
                        {unlocked
                          ? equipped
                            ? 'Equipada'
                            : 'Desbloqueada'
                          : `${cost} PTS`}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          playUiClick();
                          setFocusedSkill(null);
                        }}
                        className={`font-mono-tech text-[9.5px] uppercase tracking-[0.16em] ${
                          isLight
                            ? 'text-slate-500 hover:text-slate-900'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        Cerrar
                      </button>
                    </div>

                    <h2
                      className={`font-display mt-2 text-2xl font-medium uppercase tracking-[0.06em] ${
                        isLight ? 'text-slate-900' : 'text-slate-50'
                      }`}
                    >
                      {isDash ? 'Dash Lateral' : 'Cronos'}
                    </h2>

                    <div className="my-2.5 h-px w-full bg-gradient-to-r from-orange-500/80 via-orange-500/35 to-transparent" />

                    <p
                      className={`text-xs leading-relaxed sm:text-[13px] ${
                        isLight ? 'text-slate-600' : 'text-slate-300'
                      }`}
                    >
                      {isDash
                        ? 'Permite moverte a los lados mientras vuelas para esquivar Deleters deslizando el dedo en pantalla.'
                        : 'Detiene por completo a los Deleters durante 5 segundos mientras el temporizador sigue corriendo. Al terminar, avanzan lento antes de volver a su velocidad normal.'}
                    </p>

                    <div className="mt-5">
                      {!unlocked ? (
                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={() => handlePurchaseSkill(focusedSkill)}
                          style={
                            canAfford
                              ? {
                                  clipPath:
                                    'polygon(0 0, calc(100% - 9px) 0, 100% 9px, 100% 100%, 9px 100%, 0 calc(100% - 9px))',
                                }
                              : undefined
                          }
                          className={`font-mono-tech min-h-[44px] w-full px-4 py-2.5 text-[11px] font-medium uppercase tracking-[0.18em] transition ${
                            canAfford
                              ? 'bg-[#f97316] text-[#080c14] hover:bg-[#fb923c]'
                              : isLight
                                ? 'cursor-not-allowed border border-slate-300 bg-slate-100 text-slate-400'
                                : 'cursor-not-allowed border border-slate-800 bg-transparent text-slate-500'
                          }`}
                        >
                          {canAfford
                            ? `Comprar · ${cost} PTS`
                            : `Faltan ${cost - save.points} PTS`}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            playUiClick();
                            if (isDash) onToggleEquipDash();
                            else onToggleEquipCronos();
                          }}
                          style={{
                            clipPath:
                              'polygon(0 0, calc(100% - 9px) 0, 100% 9px, 100% 100%, 9px 100%, 0 calc(100% - 9px))',
                          }}
                          className={`font-mono-tech min-h-[44px] w-full px-4 py-2.5 text-[11px] font-medium uppercase tracking-[0.18em] transition ${
                            equipped
                              ? isLight
                                ? 'border border-slate-900 bg-slate-900 text-white hover:bg-slate-800'
                                : 'border border-slate-600 bg-[#0b182e] text-slate-100 hover:border-orange-500'
                              : 'bg-[#f97316] text-[#080c14] hover:bg-[#fb923c]'
                          }`}
                        >
                          {equipped ? 'Desequipar' : 'Equipar'}
                        </button>
                      )}
                    </div>
                  </aside>
                </div>
              );
            })()}
          </div>
        )}
      </main>

      {/* LOCKED SKILL POPUP WINDOW */}
      {lockedNoticeOpen && (
        <div
          onClick={() => setLockedNoticeOpen(false)}
          className="nx-anim-fade fixed inset-0 z-40 flex items-center justify-center bg-black/65 p-5 backdrop-blur-[2px]"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`nx-anim-modal-in w-full max-w-[300px] border px-6 py-7 text-center ${
              isLight
                ? 'border-slate-900 bg-white text-slate-900'
                : 'border-[#c25e1e]/65 bg-[#060f1d]/96 text-slate-100'
            }`}
          >
            <div
              className={`mx-auto flex h-11 w-11 items-center justify-center border ${
                isLight
                  ? 'border-slate-800 bg-slate-100 text-slate-800'
                  : 'border-slate-700 bg-[#081326] text-orange-400'
              }`}
            >
              <Lock strokeWidth={1.4} className="h-5 w-5" />
            </div>

            <p
              className={`font-display mt-4 text-lg font-normal tracking-[0.03em] ${
                isLight ? 'text-slate-900' : 'text-slate-100'
              }`}
            >
              Está habilidad no está disponible
            </p>

            <button
              type="button"
              onClick={() => {
                playUiClick();
                setLockedNoticeOpen(false);
              }}
              className={`font-mono-tech mt-5 min-h-[38px] w-full border px-4 text-[10.5px] uppercase tracking-[0.18em] transition ${
                isLight
                  ? 'border-slate-800 text-slate-900 hover:bg-slate-100'
                  : 'border-slate-700 text-slate-200 hover:border-slate-500 hover:text-white'
              }`}
            >
              Entendido
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
