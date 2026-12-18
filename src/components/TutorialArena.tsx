import { useCallback, useEffect, useRef, useState } from 'react';
import { Shield, Volume2 } from 'lucide-react';
import { deriveCubePalette } from '../data/gameData';
import type { SaveState } from '../types/game';
import {
  playLabInteract,
  playTutorialVoice,
  playUiClick,
  preloadTutorialVoices,
  stopTutorialVoice,
} from '../utils/audio';

interface TutorialArenaProps {
  save: SaveState;
  onComplete: () => void;
  onSkip: () => void;
}

type TutorialPhase =
  | 'welcome'
  | 'welcome_choice'
  | 'move_practice'
  | 'prepare'
  | 'deleter_dodge'
  | 'finishing';

interface TutorialDeleter {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  wasClose: boolean;
  dodgeCooldown: number;
}

interface ThrusterSquare {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

const CHAMFER_STYLE = {
  clipPath:
    'polygon(0 0, calc(100% - 10px) 0, 100% 10px, 100% 100%, 10px 100%, 0 calc(100% - 10px))',
};

const SUBTITLES = {
  saludo:
    'Hola, nuevo compañero, bienvenido a tu mundo donde hospedarte el resto de la eternidad. Pero si vivirás aquí tanto tiempo debes saber manejarte.',
  primera:
    'Primero, debes saber moverte. Mantén presionado para elevarte, suelta para caer. Simple, ¿no?',
  preparado:
    'Ok, ahora lo más importante: saber estar preparado para todo.',
  segunda:
    'Ellos son los Deleters, no tienen conciencia pero si te tocan... digamos que no nos gustará mucho. Siempre que te topes con ellos, esquívalos.',
  auch: 'Auch, eso habría sido fatal en la práctica.',
  ultima: 'Perfecto, ¿estás listo para esta... aventura?',
};

export function TutorialArena({
  save,
  onComplete,
  onSkip,
}: TutorialArenaProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [phase, setPhase] = useState<TutorialPhase>('welcome');
  const phaseRef = useRef<TutorialPhase>('welcome');
  phaseRef.current = phase;

  const [subtitle, setSubtitle] = useState<string>(SUBTITLES.saludo);
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [dodgesUi, setDodgesUi] = useState(0);
  const [moveHintUi, setMoveHintUi] = useState('Mantén presionado para elevarte');
  const [hitFlashUi, setHitFlashUi] = useState(false);

  const holdingRef = useRef(false);
  const lastPointerXRef = useRef<number | null>(null);
  const dragDeltaXRef = useRef(0);

  const dashEquipped =
    save.skills.includes('dash') && save.equippedSkills.includes('dash');
  const dashEquippedRef = useRef(dashEquipped);
  dashEquippedRef.current = dashEquipped;

  const moveProgressRef = useRef({
    roseSec: 0,
    fellSec: 0,
    audioDone: false,
    advanced: false,
  });

  const dodgeStateRef = useRef({
    dodges: 0,
    invulnLeft: 0,
    hitAudioCooldown: 0,
    finished: false,
    spawned: false,
  });

  const isDayMode = save.settings.atmosphere === 'day';
  const charPalette = deriveCubePalette(save.characterColor);

  const isDayModeRef = useRef(isDayMode);
  isDayModeRef.current = isDayMode;
  const renderModeRef = useRef(save.settings.renderMode);
  renderModeRef.current = save.settings.renderMode;
  const charPaletteRef = useRef(charPalette);
  charPaletteRef.current = charPalette;
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const startWelcomeAudio = useCallback(() => {
    setAudioBlocked(false);
    playTutorialVoice(
      'saludo',
      () => {
        if (phaseRef.current === 'welcome') {
          setPhase('welcome_choice');
        }
      },
      () => {
        setAudioBlocked(true);
      },
      () => {
        setSubtitle(SUBTITLES.saludo);
      },
    );
  }, []);

  const beginPreparePhase = useCallback(() => {
    setPhase('prepare');
    playTutorialVoice(
      'preparado',
      () => {
        if (phaseRef.current !== 'prepare') return;
        dodgeStateRef.current.spawned = false;
        dodgeStateRef.current.dodges = 0;
        dodgeStateRef.current.finished = false;
        setDodgesUi(0);
        setPhase('deleter_dodge');
        playTutorialVoice(
          'segunda',
          undefined,
          undefined,
          () => {
            setSubtitle(SUBTITLES.segunda);
          },
        );
      },
      undefined,
      () => {
        setSubtitle(SUBTITLES.preparado);
      },
    );
  }, []);

  const handleContinueFromWelcome = useCallback(() => {
    playUiClick();
    moveProgressRef.current = {
      roseSec: 0,
      fellSec: 0,
      audioDone: false,
      advanced: false,
    };
    setMoveHintUi('Mantén presionado para elevarte');
    setPhase('move_practice');
    playTutorialVoice(
      'primera',
      () => {
        moveProgressRef.current.audioDone = true;
      },
      undefined,
      () => {
        setSubtitle(SUBTITLES.primera);
      },
    );
  }, []);

  const handleOmitTutorial = useCallback(() => {
    playUiClick();
    stopTutorialVoice();
    onSkip();
  }, [onSkip]);

  useEffect(() => {
    preloadTutorialVoices();
    startWelcomeAudio();
    return () => {
      stopTutorialVoice();
    };
  }, [startWelcomeAudio]);

  const beginPreparePhaseRef = useRef(beginPreparePhase);
  beginPreparePhaseRef.current = beginPreparePhase;

  // Main Canvas Gameplay Loop (exact FlightArena normal-mode physics, stable across UI state updates)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let cw = canvas.clientWidth;
    let ch = canvas.clientHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const player = {
      x: cw * 0.5,
      targetX: cw * 0.5,
      y: ch * 0.5,
      vy: 0,
      size: 28,
      angle: 0,
    };

    const resize = () => {
      const prevH = ch || 1;
      cw = canvas.clientWidth;
      ch = canvas.clientHeight;
      canvas.width = Math.max(1, Math.floor(cw * dpr));
      canvas.height = Math.max(1, Math.floor(ch * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      player.x = cw * 0.5;
      player.targetX = cw * 0.5;
      player.y = (player.y / prevH) * ch;
    };
    resize();
    window.addEventListener('resize', resize);

    const particles: ThrusterSquare[] = [];
    const deleters: TutorialDeleter[] = [];
    let flameTimer = 0;
    let hoverTime = 0;
    let lastTime = performance.now();
    let rafId = 0;

    // Spawn 4 Deleters just like a normal level (safely away from player, bouncing freely across the screen)
    const spawnFourNormalDeleters = () => {
      deleters.length = 0;
      for (let i = 0; i < 4; i++) {
        let ex = cw * 0.5;
        let ey = ch * 0.5;
        let tries = 0;
        do {
          ex = 26 + Math.random() * Math.max(30, cw - 52);
          ey = 26 + Math.random() * Math.max(30, ch - 52);
          tries++;
        } while (tries < 30 && Math.hypot(ex - player.x, ey - player.y) < 120);

        const angle = (Math.PI * 0.25) + i * (Math.PI * 0.5) + (Math.random() - 0.5) * 0.35;
        const spd = 1.1 * (82 + Math.random() * 48);
        deleters.push({
          x: ex,
          y: ey,
          vx: Math.cos(angle) * spd,
          vy: Math.sin(angle) * spd,
          size: 26,
          wasClose: false,
          dodgeCooldown: 0,
        });
      }
    };

    const loop = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      hoverTime += dt;

      const curPhase = phaseRef.current;
      const canMove =
        curPhase === 'move_practice' ||
        curPhase === 'prepare' ||
        curPhase === 'deleter_dodge';

      if (!canMove) {
        dragDeltaXRef.current = 0;
        player.x = cw * 0.5;
        player.targetX = cw * 0.5;
        player.y += (ch * 0.5 + Math.sin(hoverTime * 2.4) * 6 - player.y) * Math.min(1, dt * 4);
        player.vy = 0;
        player.angle *= 0.9;
      } else {
        // Horizontal steering matches FlightArena exactly (centered unless Dash equipped)
        if (dashEquippedRef.current) {
          player.targetX += dragDeltaXRef.current;
          dragDeltaXRef.current = 0;
          player.targetX = Math.max(14, Math.min(cw - 14, player.targetX));
          player.x += (player.targetX - player.x) * Math.min(1, 15 * dt);
        } else {
          dragDeltaXRef.current = 0;
          player.x = cw * 0.5;
          player.targetX = cw * 0.5;
        }

        // Exact FlightArena vertical flight physics
        const gravityUp = -1400;
        const gravityDown = 1800;
        const maxVertical = 580;

        const isHolding = holdingRef.current;
        player.vy += (isHolding ? gravityUp : gravityDown) * dt;
        player.vy = Math.max(-maxVertical, Math.min(maxVertical, player.vy));
        player.y += player.vy * dt;

        const dashTilt = dashEquippedRef.current
          ? Math.max(-0.28, Math.min(0.28, (player.targetX - player.x) * 0.01))
          : 0;
        const thrustTilt = isHolding ? (dashEquippedRef.current ? 0.05 : 0.08) : 0;
        player.angle += (dashTilt + thrustTilt - player.angle) * Math.min(1, 20 * dt);

        if (player.y < 14) {
          player.y = 14;
          if (player.vy < 0) player.vy = 0;
        }
        if (player.y > ch - 14) {
          player.y = ch - 14;
          if (player.vy > 0) player.vy = 0;
        }

        // Thruster particles identical to normal mode
        if (isHolding) {
          flameTimer -= dt;
          if (flameTimer <= 0) {
            flameTimer = 0.036;
            particles.push({
              x: player.x + (Math.random() - 0.5) * 10,
              y: player.y + player.size * 0.5 + 3,
              vx: (Math.random() - 0.5) * 44,
              vy: 95 + Math.random() * 65,
              life: 0.3,
              maxLife: 0.3,
              color: Math.random() > 0.35 ? '#fb923c' : '#fde047',
              size: 3.5 + Math.random() * 2.5,
            });
          }
        }

        // Track movement practice completion
        if (curPhase === 'move_practice') {
          const mp = moveProgressRef.current;
          if (isHolding) mp.roseSec += dt;
          else if (player.vy > 55) mp.fellSec += dt;

          if (mp.roseSec >= 0.55 && mp.fellSec < 0.55) {
            setMoveHintUi('Bien, ahora suelta para caer');
          } else if (mp.roseSec >= 0.55 && mp.fellSec >= 0.55) {
            setMoveHintUi('Movimiento dominado');
            if (mp.audioDone && !mp.advanced) {
              mp.advanced = true;
              beginPreparePhaseRef.current();
            }
          }
        }
      }

      // 4 Deleters bounce freely across the whole monitor screen like a normal level until 5 are dodged
      if (curPhase === 'deleter_dodge') {
        const ds = dodgeStateRef.current;
        if (!ds.spawned) {
          ds.spawned = true;
          spawnFourNormalDeleters();
        }
        if (ds.invulnLeft > 0) ds.invulnLeft = Math.max(0, ds.invulnLeft - dt);
        if (ds.hitAudioCooldown > 0) ds.hitAudioCooldown = Math.max(0, ds.hitAudioCooldown - dt);

        const boundTop = 13;
        const boundBottom = ch - 13;
        const boundLeft = 13;
        const boundRight = cw - 13;

        for (const d of deleters) {
          d.x += d.vx * dt;
          d.y += d.vy * dt;
          if (d.dodgeCooldown > 0) d.dodgeCooldown = Math.max(0, d.dodgeCooldown - dt);

          const half = d.size * 0.5;
          if (d.x - half < boundLeft) {
            d.x = boundLeft + half;
            d.vx = Math.abs(d.vx);
          } else if (d.x + half > boundRight) {
            d.x = boundRight - half;
            d.vx = -Math.abs(d.vx);
          }
          if (d.y - half < boundTop) {
            d.y = boundTop + half;
            d.vy = Math.abs(d.vy);
          } else if (d.y + half > boundBottom) {
            d.y = boundBottom - half;
            d.vy = -Math.abs(d.vy);
          }

          const dx = d.x - player.x;
          const dy = d.y - player.y;
          const dist = Math.hypot(dx, dy);
          const hitThreshold = player.size * 0.45 + half * 0.88;

          if (dist <= hitThreshold && ds.invulnLeft <= 0) {
            ds.invulnLeft = 1.45;
            d.wasClose = false;
            d.dodgeCooldown = 1.45;
            setHitFlashUi(true);
            window.setTimeout(() => setHitFlashUi(false), 360);

            if (ds.hitAudioCooldown <= 0) {
              ds.hitAudioCooldown = 2.6;
              playTutorialVoice(
                'auch',
                () => {
                  if (phaseRef.current === 'deleter_dodge') {
                    setSubtitle(SUBTITLES.segunda);
                  }
                },
                undefined,
                () => {
                  setSubtitle(SUBTITLES.auch);
                },
              );
            }
          } else if (ds.invulnLeft <= 0 && d.dodgeCooldown <= 0) {
            const passedNearX = Math.abs(dx) < 76 && Math.abs(dy) < 145;
            if (dist < 125 || passedNearX) {
              d.wasClose = true;
            } else if (d.wasClose && dist > 145 && Math.abs(dx) > 68) {
              d.wasClose = false;
              d.dodgeCooldown = 1.15;
              if (!ds.finished) {
                ds.dodges += 1;
                setDodgesUi(ds.dodges);
                playLabInteract();

                if (ds.dodges >= 5) {
                  ds.finished = true;
                  deleters.length = 0;
                  setPhase('finishing');
                  playTutorialVoice(
                    'ultima',
                    () => {
                      window.setTimeout(() => {
                        onCompleteRef.current();
                      }, 380);
                    },
                    undefined,
                    () => {
                      setSubtitle(SUBTITLES.ultima);
                    },
                  );
                  break;
                }
              }
            }
          }
        }
      }

      // Update thruster particles
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }

      // ============================================================
      // RENDER MONITOR TUTORIAL GRID + LIFT UMBRA + DELETERS
      // ============================================================
      const curDayMode = isDayModeRef.current;
      const curRenderMode = renderModeRef.current;
      const curPalette = charPaletteRef.current;

      ctx.fillStyle = curDayMode ? '#eef2f6' : '#030812';
      ctx.fillRect(0, 0, cw, ch);

      const gridStep = 40;
      ctx.strokeStyle = curDayMode ? 'rgba(15, 23, 42, 0.08)' : 'rgba(148, 185, 225, 0.1)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0; x <= cw; x += gridStep) {
        ctx.moveTo(x + 0.5, 0);
        ctx.lineTo(x + 0.5, ch);
      }
      for (let y = 0; y <= ch; y += gridStep) {
        ctx.moveTo(0, y + 0.5);
        ctx.lineTo(cw, y + 0.5);
      }
      ctx.stroke();

      for (const p of particles) {
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - p.size * 0.5, p.y - p.size * 0.5, p.size, p.size);
      }
      ctx.globalAlpha = 1;

      if (curPhase === 'deleter_dodge' && !dodgeStateRef.current.finished) {
        for (const d of deleters) {
          const half = d.size * 0.5;

          if (curRenderMode === '3d') {
            const ext = 6;
            ctx.fillStyle = '#fb923c';
            ctx.beginPath();
            ctx.moveTo(d.x - half, d.y - half);
            ctx.lineTo(d.x - half + ext, d.y - half - ext);
            ctx.lineTo(d.x + half + ext, d.y - half - ext);
            ctx.lineTo(d.x + half, d.y - half);
            ctx.closePath();
            ctx.fill();

            ctx.fillStyle = '#9a3412';
            ctx.beginPath();
            ctx.moveTo(d.x + half, d.y - half);
            ctx.lineTo(d.x + half + ext, d.y - half - ext);
            ctx.lineTo(d.x + half + ext, d.y + half - ext);
            ctx.lineTo(d.x + half, d.y + half);
            ctx.closePath();
            ctx.fill();
          }

          ctx.fillStyle = '#f97316';
          ctx.fillRect(d.x - half, d.y - half, d.size, d.size);
          ctx.fillStyle = 'rgba(255, 237, 213, 0.35)';
          ctx.fillRect(d.x - half + 3, d.y - half + 3, d.size * 0.38, 4);
        }
      }

      // Draw Player: Lift Umbra (matching FlightArena cube proportions & thruster glow)
      const invuln = dodgeStateRef.current.invulnLeft;
      const drawPlayer = invuln <= 0 || Math.floor(invuln * 14) % 2 === 0;
      if (drawPlayer) {
        const s = player.size;
        const half = s * 0.5;
        ctx.save();
        ctx.translate(player.x, player.y);
        ctx.rotate(player.angle);

        if (holdingRef.current) {
          const fl = ctx.createRadialGradient(0, half + 8, 2, 0, half + 10, 20);
          fl.addColorStop(0, 'rgba(254, 240, 138, 0.9)');
          fl.addColorStop(0.5, 'rgba(249, 115, 22, 0.55)');
          fl.addColorStop(1, 'rgba(249, 115, 22, 0)');
          ctx.fillStyle = fl;
          ctx.beginPath();
          ctx.ellipse(0, half + 9, 9, 15, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        if (curRenderMode === '3d') {
          const ext = 6;
          ctx.fillStyle = curPalette.top;
          ctx.beginPath();
          ctx.moveTo(-half, -half);
          ctx.lineTo(-half + ext, -half - ext);
          ctx.lineTo(half + ext, -half - ext);
          ctx.lineTo(half, -half);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = curPalette.right;
          ctx.beginPath();
          ctx.moveTo(half, -half);
          ctx.lineTo(half + ext, -half - ext);
          ctx.lineTo(half + ext, half - ext);
          ctx.lineTo(half, half);
          ctx.closePath();
          ctx.fill();
        }

        ctx.fillStyle = curPalette.front;
        ctx.fillRect(-half, -half, s, s);
        ctx.strokeStyle = curPalette.innerStroke;
        ctx.lineWidth = 2;
        ctx.strokeRect(-half + 1, -half + 1, s - 2, s - 2);
        ctx.strokeStyle = 'rgba(255,255,255,0.42)';
        ctx.lineWidth = 1;
        ctx.strokeRect(-half - 0.5, -half - 0.5, s + 1, s + 1);

        ctx.fillStyle = curPalette.eyeColor;
        ctx.fillRect(-8, -6, 5, 7);
        ctx.fillRect(3, -6, 5, 7);

        ctx.restore();
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    /* Outer Monitor Physical Hardware Bezel (makes player feel inside the spaceship monitor) */
    <div className="relative flex h-full w-full flex-col bg-[#02050c] p-2.5 sm:p-4 select-none">
      <div
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest('button')) return;
          holdingRef.current = true;
          lastPointerXRef.current = e.clientX;
        }}
        onPointerMove={(e) => {
          if (!holdingRef.current) return;
          if (lastPointerXRef.current !== null) {
            dragDeltaXRef.current += e.clientX - lastPointerXRef.current;
          }
          lastPointerXRef.current = e.clientX;
        }}
        onPointerUp={() => {
          holdingRef.current = false;
          lastPointerXRef.current = null;
        }}
        onPointerCancel={() => {
          holdingRef.current = false;
          lastPointerXRef.current = null;
        }}
        className={`relative flex-1 w-full overflow-hidden rounded-[22px] border-[3px] border-sky-400/40 bg-[#030812] shadow-[0_0_28px_rgba(56,189,248,0.16),inset_0_0_40px_rgba(0,0,0,0.7)] touch-none ${
          isDayMode ? 'text-slate-900' : 'text-slate-100'
        }`}
      >
        <canvas ref={canvasRef} className="block h-full w-full" />

        {/* MONITOR SCREEN EFFECT: Subtle Scanlines + Subpixel Phosphor Mesh + Glass Glare + Curved Vignette */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 opacity-[0.14]"
          style={{
            backgroundImage:
              'repeating-linear-gradient(to bottom, transparent 0px, transparent 2px, rgba(0, 0, 0, 0.9) 2px, rgba(0, 0, 0, 0.9) 4px), repeating-linear-gradient(to right, rgba(56, 189, 248, 0.08) 0px, rgba(56, 189, 248, 0.08) 1px, transparent 1px, transparent 4px)',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10"
          style={{
            background:
              'radial-gradient(ellipse at center, transparent 58%, rgba(2, 6, 18, 0.62) 100%), linear-gradient(125deg, rgba(186, 230, 253, 0.08) 0%, transparent 28%, transparent 100%)',
          }}
        />

        {/* Harmless red/orange shield pulse if touched during tutorial */}
        {hitFlashUi && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-10 bg-rose-500/25"
          />
        )}

        {/* Top Tutorial Telemetry Header */}
        <header className="pointer-events-none absolute inset-x-4 top-3 z-20 flex items-center justify-between gap-3 sm:inset-x-6 sm:top-4">
          <div>
            <div className="font-mono-tech text-[9.5px] uppercase tracking-[0.22em] text-orange-500">
              Tutorial · Lift Umbra
            </div>
            <div className="font-display text-base font-semibold uppercase tracking-[0.06em] sm:text-lg">
              {phase === 'move_practice'
                ? moveHintUi
                : phase === 'deleter_dodge'
                  ? 'Esquiva a los Deleters'
                  : 'Simulación orbital'}
            </div>
          </div>

          <div className="flex items-center gap-3.5 font-mono-tech text-xs uppercase tracking-[0.14em]">
            <span className="flex items-center gap-1.5 text-emerald-400">
              <Shield className="h-4 w-4" />
              Vidas: ∞
            </span>
            {phase === 'deleter_dodge' && (
              <span className="text-sky-300">
                Esquivados: {Math.min(5, dodgesUi)} / 5
              </span>
            )}
          </div>
        </header>

        {/* Welcome Choice Buttons (appear once Saludo Inicial finishes) */}
        {phase === 'welcome_choice' && (
          <div className="nx-anim-up absolute inset-x-4 bottom-24 z-30 flex flex-wrap items-center justify-center gap-3 sm:bottom-28">
            <button
              type="button"
              onClick={handleContinueFromWelcome}
              style={CHAMFER_STYLE}
              className="min-w-[165px] bg-[#f97316] px-6 py-3 font-mono-tech text-xs font-medium uppercase tracking-[0.18em] text-[#070b12] transition hover:bg-[#fb923c] active:scale-[0.98]"
            >
              Continuar
            </button>

            <button
              type="button"
              onClick={handleOmitTutorial}
              className="min-w-[165px] border border-slate-600 bg-[#050c18]/90 px-6 py-3 font-mono-tech text-xs uppercase tracking-[0.18em] text-slate-200 transition hover:border-slate-400 hover:text-white active:scale-[0.98]"
            >
              Omitir tutorial
            </button>
          </div>
        )}

        {/* Optional Audio Unlock Button if Browser Suspended Autoplay */}
        {audioBlocked && phase === 'welcome' && (
          <div className="absolute inset-x-0 bottom-24 z-30 flex justify-center sm:bottom-28">
            <button
              type="button"
              onClick={startWelcomeAudio}
              style={CHAMFER_STYLE}
              className="flex items-center gap-2 bg-[#f97316] px-5 py-2.5 font-mono-tech text-xs font-medium uppercase tracking-[0.16em] text-[#070b12]"
            >
              <Volume2 className="h-4 w-4" />
              <span>Escuchar bienvenida</span>
            </button>
          </div>
        )}

        {/* Subtitle Box inside Monitor Screen */}
        <div className="pointer-events-none absolute inset-x-4 bottom-4 z-20 flex justify-center">
          <div className="max-w-2xl border border-slate-700/75 bg-[#040a16]/90 px-4 py-2.5 text-center shadow-lg sm:px-5 sm:py-3">
            <p className="text-xs leading-relaxed text-slate-100 sm:text-sm">
              “{subtitle}”
            </p>
          </div>
        </div>
      </div>

      {/* Physical Monitor Bottom Bezel Status Strip */}
      <div className="mt-2 flex items-center justify-between px-2 font-mono-tech text-[9.5px] uppercase tracking-[0.18em] text-slate-500">
        <span className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-sky-400 shadow-[0_0_8px_#38bdf8]" />
          MONITOR BIO-NEURAL // SEÑAL ACTIVA
        </span>
        <span>SIMULACIÓN LIFT UMBRA</span>
      </div>
    </div>
  );
}
