import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Clock, Pause, Play, RotateCcw } from 'lucide-react';
import { deriveCubePalette, LEVELS } from '../data/gameData';
import type { LevelConfig, SaveState } from '../types/game';
import {
  playCronosDuringAudio,
  playCronosStopAudio,
  playDeleterHit,
  playUiClick,
  playWinChime,
  preloadCronosAudio,
  preloadFailAudio,
  stopAllCronosAudio,
  stopCronosDuringAudio,
  stopFailAudio,
} from '../utils/audio';

interface FlightArenaProps {
  level: LevelConfig;
  save: SaveState;
  onExitLevels: () => void;
  onExitHome: () => void;
  onLevelWin: (level: LevelConfig) => void;
  onProgressPct: (levelId: number, pct: number) => void;
  onSelectLevel: (nextLevel: LevelConfig) => void;
}

interface DeleterCube {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  armTimer: number;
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

export function FlightArena({
  level,
  save,
  onExitLevels,
  onExitHome,
  onLevelWin,
  onProgressPct,
  onSelectLevel,
}: FlightArenaProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [timeLeftUi, setTimeLeftUi] = useState<number>(level.time);
  const [paused, setPaused] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(
    save.settings.countdownEnabled ? 3 : null
  );
  const [outcome, setOutcome] = useState<'none' | 'winning' | 'win' | 'dying' | 'dead'>('none');
  const [winGreenLightUi, setWinGreenLightUi] = useState(false);
  const [runKey, setRunKey] = useState(1);

  const [cronosPhaseUi, setCronosPhaseUi] = useState<'ready' | 'active' | 'slow' | 'cooldown'>('ready');
  const [cronosSecUi, setCronosSecUi] = useState(0);
  const [cronosBurstUi, setCronosBurstUi] = useState(false);
  const [cronosResumeBurstUi, setCronosResumeBurstUi] = useState(false);

  const pausedRef = useRef(false);
  const countdownRef = useRef<number | null>(save.settings.countdownEnabled ? 3 : null);
  const countdownIntervalRef = useRef<number | null>(null);
  const outcomeRef = useRef<'none' | 'winning' | 'win' | 'dying' | 'dead'>('none');
  const holdingRef = useRef(false);
  const lastPointerXRef = useRef<number | null>(null);
  const dragDeltaXRef = useRef(0);
  const keysRef = useRef({ left: false, right: false });
  const winTriggeredRef = useRef(false);
  const deathTimerRef = useRef<number | null>(null);
  const winGreenTimerRef = useRef<number | null>(null);
  const winTimerRef = useRef<number | null>(null);

  const cronosBurstTimerRef = useRef<number | null>(null);
  const cronosResumeBurstTimerRef = useRef<number | null>(null);
  const cronosStateRef = useRef({
    phase: 'ready' as 'ready' | 'active' | 'slow' | 'cooldown',
    freezeLeft: 0,
    slowLeft: 0,
    cooldownLeft: 0,
    burstLeft: 0,
    resumeBurstLeft: 0,
  });

  const isDayMode = save.settings.atmosphere === 'day';
  const countdownEnabled = save.settings.countdownEnabled;
  const dashEquipped =
    save.skills.includes('dash') && save.equippedSkills.includes('dash');
  const cronosEquipped =
    save.skills.includes('cronos') && save.equippedSkills.includes('cronos');
  const dashEquippedRef = useRef(dashEquipped);
  const cronosEquippedRef = useRef(cronosEquipped);

  useEffect(() => {
    dashEquippedRef.current = dashEquipped;
  }, [dashEquipped]);

  useEffect(() => {
    cronosEquippedRef.current = cronosEquipped;
  }, [cronosEquipped]);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  const clearCountdown = useCallback(() => {
    if (countdownIntervalRef.current !== null) {
      window.clearInterval(countdownIntervalRef.current);
      countdownIntervalRef.current = null;
    }
    countdownRef.current = null;
    setCountdown(null);
  }, []);

  const startCountdown = useCallback(() => {
    clearCountdown();
    if (!countdownEnabled) return;

    let step = 3;
    countdownRef.current = step;
    setCountdown(step);
    playUiClick();

    countdownIntervalRef.current = window.setInterval(() => {
      step -= 1;
      if (step <= 0) {
        clearCountdown();
        playUiClick();
      } else {
        countdownRef.current = step;
        setCountdown(step);
        playUiClick();
      }
    }, 850);
  }, [clearCountdown, countdownEnabled]);

  const activateCronos = useCallback(() => {
    if (!cronosEquippedRef.current) return;
    if (pausedRef.current || countdownRef.current !== null || outcomeRef.current !== 'none') return;
    const cs = cronosStateRef.current;
    if (cs.phase !== 'ready') return;

    cs.phase = 'active';
    cs.freezeLeft = 5.0;
    cs.slowLeft = 0;
    cs.cooldownLeft = 0;
    cs.burstLeft = 0.85;
    cs.resumeBurstLeft = 0;

    setCronosPhaseUi('active');
    setCronosSecUi(5.0);
    setCronosResumeBurstUi(false);
    setCronosBurstUi(true);

    if (cronosBurstTimerRef.current !== null) {
      window.clearTimeout(cronosBurstTimerRef.current);
    }
    if (cronosResumeBurstTimerRef.current !== null) {
      window.clearTimeout(cronosResumeBurstTimerRef.current);
      cronosResumeBurstTimerRef.current = null;
    }
    cronosBurstTimerRef.current = window.setTimeout(() => {
      setCronosBurstUi(false);
    }, 920);

    playCronosStopAudio();
    playCronosDuringAudio();
  }, []);

  const togglePause = useCallback(() => {
    if (outcomeRef.current !== 'none') return;
    if (pausedRef.current) {
      pausedRef.current = false;
      setPaused(false);
      startCountdown();
    } else {
      clearCountdown();
      stopAllCronosAudio();
      holdingRef.current = false;
      keysRef.current.left = false;
      keysRef.current.right = false;
      pausedRef.current = true;
      setPaused(true);
    }
  }, [clearCountdown, startCountdown]);

  useEffect(() => {
    preloadCronosAudio();
    preloadFailAudio();
    return () => {
      stopAllCronosAudio();
      stopFailAudio();
      if (deathTimerRef.current !== null) window.clearTimeout(deathTimerRef.current);
      if (winGreenTimerRef.current !== null) window.clearTimeout(winGreenTimerRef.current);
      if (winTimerRef.current !== null) window.clearTimeout(winTimerRef.current);
      if (cronosBurstTimerRef.current !== null) window.clearTimeout(cronosBurstTimerRef.current);
      if (cronosResumeBurstTimerRef.current !== null) {
        window.clearTimeout(cronosResumeBurstTimerRef.current);
      }
      if (countdownIntervalRef.current !== null) {
        window.clearInterval(countdownIntervalRef.current);
      }
    };
  }, []);

  useEffect(() => {
    stopAllCronosAudio();
    stopFailAudio();
    if (deathTimerRef.current !== null) {
      window.clearTimeout(deathTimerRef.current);
      deathTimerRef.current = null;
    }
    if (winGreenTimerRef.current !== null) {
      window.clearTimeout(winGreenTimerRef.current);
      winGreenTimerRef.current = null;
    }
    if (winTimerRef.current !== null) {
      window.clearTimeout(winTimerRef.current);
      winTimerRef.current = null;
    }
    if (cronosBurstTimerRef.current !== null) {
      window.clearTimeout(cronosBurstTimerRef.current);
      cronosBurstTimerRef.current = null;
    }
    if (cronosResumeBurstTimerRef.current !== null) {
      window.clearTimeout(cronosResumeBurstTimerRef.current);
      cronosResumeBurstTimerRef.current = null;
    }
    cronosStateRef.current = {
      phase: 'ready',
      freezeLeft: 0,
      slowLeft: 0,
      cooldownLeft: 0,
      burstLeft: 0,
      resumeBurstLeft: 0,
    };
    setCronosPhaseUi('ready');
    setCronosSecUi(0);
    setCronosBurstUi(false);
    setCronosResumeBurstUi(false);

    setTimeLeftUi(level.time);
    setPaused(false);
    pausedRef.current = false;
    setOutcome('none');
    setWinGreenLightUi(false);
    outcomeRef.current = 'none';
    holdingRef.current = false;
    keysRef.current.left = false;
    keysRef.current.right = false;
    winTriggeredRef.current = false;
    startCountdown();
  }, [level, runKey, startCountdown]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        holdingRef.current = true;
      }
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        keysRef.current.left = true;
      }
      if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        keysRef.current.right = true;
      }
      if ((e.code === 'KeyE' || e.code === 'KeyC') && outcomeRef.current === 'none') {
        activateCronos();
      }
      if (e.code === 'Escape' && outcomeRef.current === 'none') {
        togglePause();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        holdingRef.current = false;
      }
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        keysRef.current.left = false;
      }
      if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        keysRef.current.right = false;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [activateCronos, togglePause]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let cw = canvas.clientWidth;
    let ch = canvas.clientHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      cw = canvas.clientWidth;
      ch = canvas.clientHeight;
      canvas.width = Math.max(1, Math.floor(cw * dpr));
      canvas.height = Math.max(1, Math.floor(ch * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    // Exact Lift Umbra cube proportions matching WA0120 / WA0121
    const player = {
      x: cw * 0.5,
      targetX: cw * 0.5,
      y: ch * 0.5,
      vy: 0,
      size: 28,
      angle: 0,
    };

    // Exact Nave: 2026 Deleter spawning & bounce physics
    const deleters: DeleterCube[] = [];
    for (let i = 0; i < level.cubes; i++) {
      let ex = cw * 0.5;
      let ey = ch * 0.5;
      let tries = 0;
      do {
        ex = 22 + Math.random() * Math.max(24, cw - 44);
        ey = 22 + Math.random() * Math.max(24, ch - 44);
        tries++;
      } while (tries < 30 && Math.hypot(ex - player.x, ey - player.y) < 120);

      const angle = Math.random() * Math.PI * 2;
      const spd = level.speed * (75 + Math.random() * 55);
      deleters.push({
        x: ex,
        y: ey,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        size: 26,
        armTimer: 0.45,
      });
    }

    const particles: ThrusterSquare[] = [];
    const spaceStars = Array.from({ length: 42 }, (_, idx) => ({
      xFrac: ((idx * 0.61803398875) % 1 + Math.random() * 0.06) % 1,
      yFrac: ((idx * 0.38196601125 + 0.21) % 1 + Math.random() * 0.06) % 1,
      r: idx % 6 === 0 ? 1.5 : 0.9,
      alpha: 0.22 + (idx % 4) * 0.08,
      phase: idx * 1.4,
      speed: 0.8 + (idx % 4) * 0.35,
    }));
    const shootingStars: Array<{
      x: number;
      y: number;
      vx: number;
      vy: number;
      length: number;
      life: number;
      maxLife: number;
    }> = [];
    let nextShootIn = 1.8;
    let ambientTime = 0;

    let timeLeft = level.time;
    let lastShownTime = level.time;
    let lastCronosPhase = cronosStateRef.current.phase;
    let lastCronosShownSec = 0;
    let flameTimer = 0;
    let lastTime = performance.now();
    let rafId = 0;

    const emitParticles = (px: number, py: number, color: string, count: number, spread: number) => {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = 40 + Math.random() * spread;
        particles.push({
          x: px,
          y: py,
          vx: Math.cos(a) * s,
          vy: Math.sin(a) * s,
          life: 0.28 + Math.random() * 0.3,
          maxLife: 0.58,
          color,
          size: 2.5 + Math.random() * 3,
        });
      }
    };

    const isSimulationActive = () =>
      !pausedRef.current &&
      countdownRef.current === null &&
      outcomeRef.current === 'none';

    let dashTrailTimer = 0;

    const frame = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      if (!save.settings.disableTransitions) {
        ambientTime += dt;
      }

      const isNight = save.settings.atmosphere === 'night';
      const is3d = save.settings.renderMode !== '2d';
      const showHitboxes = save.settings.showHitboxes;
      const gridAlpha =
        save.settings.gridContrast === 'subtle'
          ? isNight
            ? 0.07
            : 0.06
          : save.settings.gridContrast === 'high'
            ? isNight
              ? 0.24
              : 0.18
            : isNight
              ? 0.14
              : 0.1;

      const simActive = isSimulationActive();
      const horizontalInput =
        (keysRef.current.right ? 1 : 0) - (keysRef.current.left ? 1 : 0);

      if (dashEquippedRef.current) {
        if (simActive) {
          const spd = 600;
          player.targetX += horizontalInput * spd * dt + dragDeltaXRef.current;
          dragDeltaXRef.current = 0;
          player.targetX = Math.max(14, Math.min(cw - 14, player.targetX));
          player.x += (player.targetX - player.x) * Math.min(1, 15 * dt);
          if (player.x < 14) {
            player.x = 14;
            player.targetX = 14;
          }
          if (player.x > cw - 14) {
            player.x = cw - 14;
            player.targetX = cw - 14;
          }

          // Subtle lateral dash trail sparks when moving horizontally
          const lateralDelta = player.targetX - player.x;
          dashTrailTimer -= dt;
          if ((Math.abs(lateralDelta) > 10 || horizontalInput !== 0) && dashTrailTimer <= 0) {
            dashTrailTimer = 0.045;
            const dir = Math.sign(lateralDelta || horizontalInput);
            particles.push({
              x: player.x - dir * (player.size * 0.52),
              y: player.y + (Math.random() - 0.5) * 12,
              vx: -dir * (70 + Math.random() * 60),
              vy: (Math.random() - 0.5) * 28,
              life: 0.18,
              maxLife: 0.18,
              color: Math.random() > 0.45 ? '#38bdf8' : '#f97316',
              size: 2.5 + Math.random() * 2,
            });
          }
        } else {
          dragDeltaXRef.current = 0;
        }
      } else {
        dragDeltaXRef.current = 0;
        player.x = cw * 0.5;
        player.targetX = cw * 0.5;
      }

      if (simActive) {
        const gravityUp = -1400;
        const gravityDown = 1800;
        const maxVertical = 580;

        player.vy += (holdingRef.current ? gravityUp : gravityDown) * dt;
        player.vy = Math.max(-maxVertical, Math.min(maxVertical, player.vy));
        player.y += player.vy * dt;

        // Slight rotation toward Dash horizontal displacement + subtle thrust tilt
        const dashTilt = dashEquippedRef.current
          ? Math.max(
              -0.28,
              Math.min(0.28, (player.targetX - player.x) * 0.01 + horizontalInput * 0.15)
            )
          : 0;
        const thrustTilt = holdingRef.current ? (dashEquippedRef.current ? 0.05 : 0.08) : 0;
        const targetAngle = dashTilt + thrustTilt;
        player.angle += (targetAngle - player.angle) * Math.min(1, 20 * dt);

        if (player.y < 14) {
          player.y = 14;
          if (player.vy < 0) player.vy = 0;
        }
        if (player.y > ch - 14) {
          player.y = ch - 14;
          if (player.vy > 0) player.vy = 0;
        }

        // Crisp small golden-yellow squares inside the thruster oval (WA0121)
        if (holdingRef.current) {
          flameTimer -= dt;
          if (flameTimer <= 0) {
            flameTimer = 0.036;
            particles.push({
              x: player.x + (Math.random() - 0.5) * 10,
              y: player.y + player.size * 0.5 + 5,
              vx: (Math.random() - 0.5) * 18,
              vy: 95 + Math.random() * 65,
              life: 0.24,
              maxLife: 0.24,
              color: Math.random() > 0.4 ? '#fde047' : '#fef08a',
              size: 2.5 + Math.random() * 2.5,
            });
          }
        }

        timeLeft = Math.max(0, timeLeft - dt);
        const rounded = Math.round(timeLeft * 10) / 10;
        if (rounded !== lastShownTime) {
          lastShownTime = rounded;
          setTimeLeftUi(rounded);
        }

        if (timeLeft <= 0 && !winTriggeredRef.current) {
          winTriggeredRef.current = true;
          stopAllCronosAudio();
          playWinChime();
          onLevelWin(level);

          if (save.settings.disableTransitions) {
            outcomeRef.current = 'win';
            setOutcome('win');
            setWinGreenLightUi(true);
          } else {
            emitParticles(player.x, player.y, '#10b981', 18, 220);
            emitParticles(player.x, player.y, '#34d399', 12, 180);
            emitParticles(player.x, player.y, '#f8fafc', 8, 140);

            outcomeRef.current = 'winning';
            setOutcome('winning');
            setWinGreenLightUi(false);

            if (winGreenTimerRef.current !== null) window.clearTimeout(winGreenTimerRef.current);
            if (winTimerRef.current !== null) window.clearTimeout(winTimerRef.current);

            winGreenTimerRef.current = window.setTimeout(() => {
              setWinGreenLightUi(true);
            }, 340);

            winTimerRef.current = window.setTimeout(() => {
              outcomeRef.current = 'win';
              setOutcome('win');
            }, 1050);
          }
        }

        // Update Cronos Freeze (5s) -> Post-Cronos Slow (3s) -> Cooldown (12s) -> Ready
        const cs = cronosStateRef.current;
        if (cs.burstLeft > 0) {
          cs.burstLeft = Math.max(0, cs.burstLeft - dt);
        }
        if (cs.resumeBurstLeft > 0) {
          cs.resumeBurstLeft = Math.max(0, cs.resumeBurstLeft - dt);
        }

        let deleterSpeedScale = 1;
        if (cs.phase === 'active') {
          cs.freezeLeft = Math.max(0, cs.freezeLeft - dt);
          deleterSpeedScale = 0;
          if (cs.freezeLeft <= 0) {
            cs.phase = 'slow';
            cs.slowLeft = 3.0;
            cs.burstLeft = 0;
            cs.resumeBurstLeft = 0.85;
            setCronosBurstUi(false);
            setCronosResumeBurstUi(true);
            if (cronosResumeBurstTimerRef.current !== null) {
              window.clearTimeout(cronosResumeBurstTimerRef.current);
            }
            cronosResumeBurstTimerRef.current = window.setTimeout(() => {
              setCronosResumeBurstUi(false);
            }, 900);
            stopCronosDuringAudio();
          }
        } else if (cs.phase === 'slow') {
          cs.slowLeft = Math.max(0, cs.slowLeft - dt);
          const progress = 1 - cs.slowLeft / 3.0;
          deleterSpeedScale = 0.24 + 0.76 * (progress * progress);
          if (cs.slowLeft <= 0) {
            cs.phase = 'cooldown';
            cs.cooldownLeft = 12.0;
          }
        } else if (cs.phase === 'cooldown') {
          cs.cooldownLeft = Math.max(0, cs.cooldownLeft - dt);
          if (cs.cooldownLeft <= 0) {
            cs.phase = 'ready';
          }
        }

        const shownCronosSec =
          cs.phase === 'active'
            ? Math.round(cs.freezeLeft * 10) / 10
            : cs.phase === 'slow'
              ? Math.round(cs.slowLeft * 10) / 10
              : cs.phase === 'cooldown'
                ? Math.ceil(cs.cooldownLeft)
                : 0;
        if (cs.phase !== lastCronosPhase || shownCronosSec !== lastCronosShownSec) {
          lastCronosPhase = cs.phase;
          lastCronosShownSec = shownCronosSec;
          setCronosPhaseUi(cs.phase);
          setCronosSecUi(shownCronosSec);
        }

        for (const e of deleters) {
          if (e.armTimer > 0) e.armTimer = Math.max(0, e.armTimer - dt);

          e.x += e.vx * dt * deleterSpeedScale;
          e.y += e.vy * dt * deleterSpeedScale;

          if (e.x < 14) {
            e.x = 14;
            e.vx = Math.abs(e.vx);
          }
          if (e.x > cw - 14) {
            e.x = cw - 14;
            e.vx = -Math.abs(e.vx);
          }
          if (e.y < 14) {
            e.y = 14;
            e.vy = Math.abs(e.vy);
          }
          if (e.y > ch - 14) {
            e.y = ch - 14;
            e.vy = -Math.abs(e.vy);
          }

          if (e.armTimer <= 0 && outcomeRef.current === 'none') {
            const hitDist = (player.size + e.size) * 0.44;
            if (Math.abs(player.x - e.x) < hitDist && Math.abs(player.y - e.y) < hitDist) {
              stopAllCronosAudio();
              playDeleterHit();
              emitParticles(player.x, player.y, '#ef4444', 20, 240);
              emitParticles(player.x, player.y, '#f97316', 14, 210);
              emitParticles(player.x, player.y, '#f8fafc', 8, 160);
              const pct = Math.min(99, Math.round(((level.time - timeLeft) / level.time) * 100));
              onProgressPct(level.id, pct);

              if (save.settings.disableTransitions) {
                outcomeRef.current = 'dead';
                setOutcome('dead');
              } else {
                outcomeRef.current = 'dying';
                setOutcome('dying');
                if (deathTimerRef.current !== null) window.clearTimeout(deathTimerRef.current);
                deathTimerRef.current = window.setTimeout(() => {
                  outcomeRef.current = 'dead';
                  setOutcome('dead');
                }, 1000);
              }
              break;
            }
          }
        }
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.life -= dt;
        if (pt.life <= 0) particles.splice(i, 1);
      }

      // ================= RENDER PASS =================
      const cronosWarp = cronosStateRef.current;
      const isFrozen = cronosWarp.phase === 'active';
      const isSlowing = cronosWarp.phase === 'slow';
      const burstRatio = cronosWarp.burstLeft > 0 ? Math.min(1, cronosWarp.burstLeft / 0.85) : 0;
      const resumeBurstRatio =
        cronosWarp.resumeBurstLeft > 0 ? Math.min(1, cronosWarp.resumeBurstLeft / 0.85) : 0;

      if (isFrozen) {
        if (isNight) {
          const bg = ctx.createLinearGradient(0, 0, 0, ch);
          bg.addColorStop(0, '#070312');
          bg.addColorStop(0.5, '#110626');
          bg.addColorStop(1, '#04020b');
          ctx.fillStyle = bg;
        } else {
          ctx.fillStyle = '#ddd6ee';
        }
      } else if (isNight) {
        const bg = ctx.createLinearGradient(0, 0, 0, ch);
        bg.addColorStop(0, '#040c18');
        bg.addColorStop(0.5, '#071426');
        bg.addColorStop(1, '#030a14');
        ctx.fillStyle = bg;
      } else {
        // Exact WA0175 daylight white-slate arena
        ctx.fillStyle = '#eef2f6';
      }
      ctx.fillRect(0, 0, cw, ch);

      // Subtle deep-space twinkling stars & periodic full-screen shooting stars
      for (let i = 0; i < spaceStars.length; i++) {
        const s = spaceStars[i];
        const pulse = save.settings.disableTransitions
          ? 1
          : 0.58 + 0.42 * Math.sin(ambientTime * s.speed + s.phase);
        const alpha = s.alpha * pulse * (isNight ? 0.9 : 0.32);
        ctx.fillStyle = isNight
          ? `rgba(226, 232, 240, ${alpha})`
          : `rgba(30, 41, 59, ${alpha})`;
        ctx.beginPath();
        ctx.arc(s.xFrac * cw, s.yFrac * ch, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      if (!save.settings.disableTransitions) {
        nextShootIn -= dt;
        if (nextShootIn <= 0 && cw > 40 && ch > 40) {
          const fromLeft = Math.random() > 0.35;
          const speed = Math.max(cw, ch) * (0.75 + Math.random() * 0.35);
          const angle = fromLeft
            ? (24 + Math.random() * 24) * (Math.PI / 180)
            : (132 + Math.random() * 24) * (Math.PI / 180);
          const x = fromLeft
            ? Math.random() * cw * 0.5
            : cw * 0.5 + Math.random() * cw * 0.5;
          const maxLife = (Math.hypot(cw, ch) + 240) / speed;
          shootingStars.push({
            x,
            y: -20,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            length: 120 + Math.random() * 100,
            life: maxLife,
            maxLife,
          });
          nextShootIn = 3.8 + Math.random() * 3.5;
        }

        for (let i = shootingStars.length - 1; i >= 0; i--) {
          const st = shootingStars[i];
          st.x += st.vx * dt;
          st.y += st.vy * dt;
          st.life -= dt;

          const spd = Math.hypot(st.vx, st.vy) || 1;
          const ux = st.vx / spd;
          const uy = st.vy / spd;
          const tx = st.x - ux * st.length;
          const ty = st.y - uy * st.length;
          const ratio = Math.max(0, Math.min(1, st.life / st.maxLife));
          const alpha = Math.max(0.15, Math.sin(ratio * Math.PI)) * (isNight ? 0.72 : 0.42);

          const grad = ctx.createLinearGradient(tx, ty, st.x, st.y);
          grad.addColorStop(0, 'rgba(255, 255, 255, 0)');
          grad.addColorStop(
            0.7,
            isNight
              ? `rgba(125, 211, 252, ${alpha * 0.45})`
              : `rgba(71, 85, 105, ${alpha * 0.4})`
          );
          grad.addColorStop(
            1,
            isNight ? `rgba(255, 255, 255, ${alpha})` : `rgba(15, 23, 42, ${alpha})`
          );

          ctx.strokeStyle = grad;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(tx, ty);
          ctx.lineTo(st.x, st.y);
          ctx.stroke();

          if (st.life <= 0) {
            shootingStars.splice(i, 1);
          }
        }
      }

      // Razor-sharp 1px grid with subtle moving localized fisheye pockets + Cronos start/end radial ripple distortion
      const forceFullWarp =
        (burstRatio > 0 || resumeBurstRatio > 0) && !save.settings.disableTransitions;
      const isReverseWave = burstRatio <= 0 && resumeBurstRatio > 0;
      const waveActive = isReverseWave ? resumeBurstRatio : burstRatio;
      const maxDim = Math.max(cw, ch);
      const waveRadius = maxDim * (isReverseWave ? 0.05 + waveActive * 0.88 : 0.06 + (1 - waveActive) * 0.88);
      const lenses = save.settings.disableTransitions
        ? []
        : [
            {
              x: cw * (0.5 + 0.32 * Math.sin(ambientTime * 0.46)),
              y: ch * (0.48 + 0.28 * Math.cos(ambientTime * 0.37)),
              r: Math.min(195, Math.max(125, Math.min(cw, ch) * 0.25)),
              strength: 0.25,
            },
            {
              x: cw * (0.5 - 0.3 * Math.cos(ambientTime * 0.33 + 1.4)),
              y: ch * (0.52 + 0.3 * Math.sin(ambientTime * 0.49 + 0.6)),
              r: Math.min(165, Math.max(110, Math.min(cw, ch) * 0.2)),
              strength: 0.21,
            },
            ...(cronosWarp.phase === 'active' || burstRatio > 0
              ? [
                  {
                    x: cw * 0.5,
                    y: ch * 0.5,
                    r: maxDim * (burstRatio > 0 ? 0.34 + (1 - burstRatio) * 0.58 : 0.42),
                    strength:
                      burstRatio > 0
                        ? 0.72 * burstRatio + 0.18
                        : 0.18 + 0.05 * Math.sin(ambientTime * 4.5),
                  },
                ]
              : resumeBurstRatio > 0
                ? [
                    {
                      x: cw * 0.5,
                      y: ch * 0.5,
                      r: maxDim * (0.14 + resumeBurstRatio * 0.74),
                      strength: -(0.68 * resumeBurstRatio + 0.14),
                    },
                  ]
                : []),
          ];

      const warpPt = (px: number, py: number): [number, number] => {
        let wx = px;
        let wy = py;
        for (let i = 0; i < lenses.length; i++) {
          const lens = lenses[i];
          const dx = wx - lens.x;
          const dy = wy - lens.y;
          const d2 = dx * dx + dy * dy;
          const r2 = lens.r * lens.r;
          if (d2 < r2 && d2 > 0.001) {
            const t = 1 - d2 / r2;
            const factor = t * t * lens.strength;
            wx += dx * factor;
            wy += dy * factor;
          }
        }
        // Full-screen gravitational ripple wave + tangential swirl on Cronos start & reverse exit
        if (forceFullWarp && waveActive > 0) {
          const cx = cw * 0.5;
          const cy = ch * 0.5;
          const dx = wx - cx;
          const dy = wy - cy;
          const dist = Math.hypot(dx, dy);
          if (dist > 1) {
            const band = 165;
            const delta = dist - waveRadius;
            if (Math.abs(delta) < band) {
              const norm = 1 - Math.abs(delta) / band;
              const amp = Math.sin(norm * Math.PI) * 28 * waveActive * (isReverseWave ? -1 : 1);
              const ux = dx / dist;
              const uy = dy / dist;
              const swirl = Math.sin(norm * Math.PI) * 16 * waveActive * (isReverseWave ? -1 : 1);
              wx += ux * amp - uy * swirl;
              wy += uy * amp + ux * swirl;
            }
          }
        }
        return [wx, wy];
      };

      ctx.strokeStyle = isFrozen
        ? isNight
          ? `rgba(167, 139, 250, ${gridAlpha * 1.15})`
          : `rgba(76, 29, 149, ${gridAlpha * 1.2})`
        : isNight
          ? `rgba(148, 185, 225, ${gridAlpha})`
          : `rgba(15, 23, 42, ${gridAlpha})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      const step = 44;
      const seg = 14;
      const offsetX = (cw * 0.5) % step;
      for (let gx = offsetX; gx < cw; gx += step) {
        const px = Math.floor(gx) + 0.5;
        const nearLens = forceFullWarp || lenses.some((l) => Math.abs(px - l.x) < l.r);
        if (!nearLens) {
          ctx.moveTo(px, 0);
          ctx.lineTo(px, ch);
        } else {
          const [sx, sy] = warpPt(px, 0);
          ctx.moveTo(sx, sy);
          for (let y = seg; y < ch; y += seg) {
            const [wx, wy] = warpPt(px, y);
            ctx.lineTo(wx, wy);
          }
          const [ex, ey] = warpPt(px, ch);
          ctx.lineTo(ex, ey);
        }
      }
      for (let gy = 0; gy < ch; gy += step) {
        const py = Math.floor(gy) + 0.5;
        const nearLens = forceFullWarp || lenses.some((l) => Math.abs(py - l.y) < l.r);
        if (!nearLens) {
          ctx.moveTo(0, py);
          ctx.lineTo(cw, py);
        } else {
          const [sx, sy] = warpPt(0, py);
          ctx.moveTo(sx, sy);
          for (let x = seg; x < cw; x += seg) {
            const [wx, wy] = warpPt(x, py);
            ctx.lineTo(wx, wy);
          }
          const [ex, ey] = warpPt(cw, py);
          ctx.lineTo(ex, ey);
        }
      }
      ctx.stroke();

      // Multi-ring chromatic distortion shockwave & horizontal time-tear scanlines on Cronos start / reverse exit
      if ((burstRatio > 0 || resumeBurstRatio > 0) && !save.settings.disableTransitions) {
        const isReverseShock = burstRatio <= 0 && resumeBurstRatio > 0;
        const activeRatio = isReverseShock ? resumeBurstRatio : burstRatio;
        const ringR = isReverseShock
          ? maxDim * (0.06 + activeRatio * 0.78)
          : maxDim * (0.08 + (1 - activeRatio) * 0.78);
        const echoR = ringR * 0.64;
        const shift = (isReverseShock ? -10 : 10) * activeRatio;
        ctx.save();

        // Primary outer chromatic rings (cyan + purple + crimson + bright core)
        ctx.lineWidth = 3 * activeRatio + 1;
        ctx.strokeStyle = `rgba(34, 211, 238, ${0.72 * activeRatio})`;
        ctx.beginPath();
        ctx.arc(cw * 0.5 - shift, ch * 0.5, ringR, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(168, 85, 247, ${0.82 * activeRatio})`;
        ctx.beginPath();
        ctx.arc(cw * 0.5, ch * 0.5 - shift * 0.35, ringR * 1.02, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(244, 63, 94, ${0.72 * activeRatio})`;
        ctx.beginPath();
        ctx.arc(cw * 0.5 + shift, ch * 0.5, ringR, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(248, 250, 252, ${0.52 * activeRatio})`;
        ctx.lineWidth = 1.5 * activeRatio + 0.6;
        ctx.beginPath();
        ctx.arc(cw * 0.5, ch * 0.5, ringR, 0, Math.PI * 2);
        ctx.stroke();

        // Secondary harmonic distortion ring
        if (echoR > 12) {
          ctx.lineWidth = 1.8 * activeRatio + 0.5;
          ctx.strokeStyle = `rgba(192, 132, 252, ${0.55 * activeRatio})`;
          ctx.beginPath();
          ctx.arc(cw * 0.5 + shift * 0.5, ch * 0.5, echoR, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Horizontal spatial-tear refraction scan bands
        for (let b = 0; b < 6; b++) {
          const seed = Math.sin((b + 1) * 14.3 + activeRatio * 18);
          const bandY = ch * (0.12 + ((b * 0.145 + (seed * 0.04 + 0.04)) % 0.78));
          const bandH = 1.5 + Math.abs(seed) * 3.5;
          const offsetXSlice = seed * 36 * activeRatio * (isReverseShock ? -1 : 1);
          const bandW = cw * (0.45 + Math.abs(Math.cos(b * 2.1)) * 0.45);
          const startX = (cw - bandW) * 0.5 + offsetXSlice;

          ctx.fillStyle =
            b % 2 === 0
              ? `rgba(168, 85, 247, ${0.24 * activeRatio})`
              : `rgba(34, 211, 238, ${0.2 * activeRatio})`;
          ctx.fillRect(startX, bandY, bandW, bandH);
        }

        ctx.restore();
      }

      // Thruster oval aura underneath Lift Umbra (exact match to WA0121)
      if (
        holdingRef.current &&
        outcomeRef.current !== 'dead' &&
        outcomeRef.current !== 'dying' &&
        countdownRef.current === null &&
        !pausedRef.current
      ) {
        ctx.save();
        ctx.translate(player.x, player.y);
        ctx.rotate(player.angle);
        const ovalGrad = ctx.createRadialGradient(0, player.size * 0.5 + 14, 2, 0, player.size * 0.5 + 14, 18);
        ovalGrad.addColorStop(0, 'rgba(250, 204, 21, 0.36)');
        ovalGrad.addColorStop(0.65, 'rgba(234, 179, 8, 0.20)');
        ovalGrad.addColorStop(1, 'rgba(234, 179, 8, 0)');
        ctx.fillStyle = ovalGrad;
        ctx.beginPath();
        ctx.ellipse(0, player.size * 0.5 + 14, 8.5, 16, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Thruster pixel squares & impact particles
      for (const pt of particles) {
        ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
        ctx.fillStyle = pt.color;
        ctx.fillRect(pt.x - pt.size * 0.5, pt.y - pt.size * 0.5, pt.size, pt.size);
      }
      ctx.globalAlpha = 1;

      // Golden blinking trajectory preview when <= 0.95s remain on Cronos (vanishes instantaneously when Cronos ends)
      const showCronosTrajectory =
        isFrozen &&
        cronosStateRef.current.freezeLeft > 0 &&
        cronosStateRef.current.freezeLeft <= 0.95;

      if (showCronosTrajectory) {
        const blink =
          0.25 +
          0.75 *
            Math.pow(Math.sin(cronosStateRef.current.freezeLeft * 28) * 0.5 + 0.5, 1.25);

        ctx.save();
        ctx.shadowColor = '#facc15';
        ctx.shadowBlur = 10 * blink;

        for (const e of deleters) {
          // Simulate ~0.6s ahead with wall bounce reflections so path is exact
          let px = e.x;
          let py = e.y;
          let vx = e.vx;
          let vy = e.vy;
          const totalSim = 0.62;
          const subSteps = 12;
          const stepDt = totalSim / subSteps;

          ctx.beginPath();
          ctx.moveTo(px, py);
          for (let s = 0; s < subSteps; s++) {
            px += vx * stepDt;
            py += vy * stepDt;
            if (px < 14) {
              px = 14 + (14 - px);
              vx = Math.abs(vx);
            } else if (px > cw - 14) {
              px = cw - 14 - (px - (cw - 14));
              vx = -Math.abs(vx);
            }
            if (py < 14) {
              py = 14 + (14 - py);
              vy = Math.abs(vy);
            } else if (py > ch - 14) {
              py = ch - 14 - (py - (ch - 14));
              vy = -Math.abs(vy);
            }
            ctx.lineTo(px, py);
          }

          ctx.strokeStyle = `rgba(250, 204, 21, ${0.9 * blink})`;
          ctx.lineWidth = 2;
          ctx.lineJoin = 'round';
          ctx.lineCap = 'round';
          ctx.setLineDash([]);
          ctx.stroke();

          // Bright golden arrowhead / beacon at trajectory endpoint
          const headAngle = Math.atan2(vy, vx);
          ctx.fillStyle = `rgba(254, 240, 138, ${0.95 * blink})`;
          ctx.beginPath();
          ctx.moveTo(px + Math.cos(headAngle) * 5, py + Math.sin(headAngle) * 5);
          ctx.lineTo(
            px + Math.cos(headAngle + 2.45) * 6,
            py + Math.sin(headAngle + 2.45) * 6
          );
          ctx.lineTo(
            px + Math.cos(headAngle - 2.45) * 6,
            py + Math.sin(headAngle - 2.45) * 6
          );
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      // Deleters — frozen dark-purple during Cronos, or vibrant orange otherwise
      for (const e of deleters) {
        const hs = e.size * 0.5;
        const left = e.x - hs;
        const top = e.y - hs;

        ctx.globalAlpha = e.armTimer > 0 ? 0.42 : 1;

        // Chromatic RGB + violet split echo around Deleters during Cronos start or reverse exit
        if ((burstRatio > 0 || resumeBurstRatio > 0) && !save.settings.disableTransitions) {
          const isReverseEcho = burstRatio <= 0 && resumeBurstRatio > 0;
          const activeRatio = isReverseEcho ? resumeBurstRatio : burstRatio;
          const split = (isReverseEcho ? -9 : 9) * activeRatio;
          ctx.lineWidth = 1.6;
          ctx.strokeStyle = `rgba(34, 211, 238, ${0.78 * activeRatio})`;
          ctx.strokeRect(left - split, top - 1.5, e.size, e.size);
          ctx.strokeStyle = `rgba(168, 85, 247, ${0.85 * activeRatio})`;
          ctx.strokeRect(left, top + (isReverseEcho ? -split * 0.4 : split * 0.4), e.size, e.size);
          ctx.strokeStyle = `rgba(244, 63, 94, ${0.78 * activeRatio})`;
          ctx.strokeRect(left + split, top + 1.5, e.size, e.size);
        }

        // Ambient drop shadow
        ctx.fillStyle = isNight
          ? is3d
            ? 'rgba(0, 0, 0, 0.34)'
            : 'rgba(0, 0, 0, 0.18)'
          : is3d
            ? 'rgba(15, 23, 42, 0.18)'
            : 'rgba(15, 23, 42, 0.08)';
        ctx.fillRect(left + (is3d ? 3 : 1.5), top + (is3d ? 4 : 2), e.size, e.size);

        if (is3d) {
          // Top extruded face
          ctx.fillStyle = isFrozen ? '#a78bfa' : isSlowing ? '#fdba74' : '#fb923c';
          ctx.beginPath();
          ctx.moveTo(left, top);
          ctx.lineTo(left + 4.5, top - 4.5);
          ctx.lineTo(left + e.size + 4.5, top - 4.5);
          ctx.lineTo(left + e.size, top);
          ctx.closePath();
          ctx.fill();

          // Right extruded darker face
          ctx.fillStyle = isFrozen ? '#3b0764' : '#9a3412';
          ctx.beginPath();
          ctx.moveTo(left + e.size, top);
          ctx.lineTo(left + e.size + 4.5, top - 4.5);
          ctx.lineTo(left + e.size + 4.5, top + e.size - 4.5);
          ctx.lineTo(left + e.size, top + e.size);
          ctx.closePath();
          ctx.fill();
        }

        // Front face
        ctx.fillStyle = isFrozen ? '#5b21b6' : isSlowing ? '#fb923c' : '#f97316';
        ctx.fillRect(left, top, e.size, e.size);

        // Subtle top-left bevel shimmer
        ctx.fillStyle = isFrozen
          ? 'rgba(221, 214, 254, 0.28)'
          : isNight
            ? 'rgba(254, 215, 170, 0.22)'
            : 'rgba(253, 186, 116, 0.35)';
        ctx.fillRect(left + 3, top + 3, 9, 6);

        if (isFrozen) {
          if (showCronosTrajectory) {
            const flash = 0.4 + 0.6 * (Math.sin(cronosStateRef.current.freezeLeft * 28) * 0.5 + 0.5);
            ctx.strokeStyle = `rgba(250, 204, 21, ${flash})`;
            ctx.lineWidth = 1.6;
          } else {
            ctx.strokeStyle = 'rgba(196, 181, 253, 0.78)';
            ctx.lineWidth = 1.2;
          }
          ctx.strokeRect(left, top, e.size, e.size);
        } else if (!isNight) {
          ctx.strokeStyle = '#c2410c';
          ctx.lineWidth = 1;
          ctx.strokeRect(left, top, e.size, e.size);
        }

        if (showHitboxes) {
          ctx.globalAlpha = 1;
          ctx.strokeStyle = '#a855f7';
          ctx.lineWidth = 1.25;
          ctx.strokeRect(left - 1, top - 1, e.size + 2, e.size + 2);
        }
      }
      ctx.globalAlpha = 1;

      // Lift Umbra Cube — 3D depth extrusion or crisp flat 2D square
      if (outcomeRef.current !== 'dead' && outcomeRef.current !== 'dying') {
        ctx.save();
        ctx.translate(player.x, player.y);
        ctx.rotate(player.angle);

        const s = player.size;
        const hs = s * 0.5;

        // Chromatic RGB + violet aberration echo around Lift Umbra on Cronos start & reverse exit
        if ((burstRatio > 0 || resumeBurstRatio > 0) && !save.settings.disableTransitions) {
          const isReverseEcho = burstRatio <= 0 && resumeBurstRatio > 0;
          const activeRatio = isReverseEcho ? resumeBurstRatio : burstRatio;
          const split = (isReverseEcho ? -10 : 10) * activeRatio;
          ctx.lineWidth = 1.8;
          ctx.strokeStyle = `rgba(34, 211, 238, ${0.88 * activeRatio})`;
          ctx.strokeRect(-hs - split, -hs, s, s);
          ctx.strokeStyle = `rgba(168, 85, 247, ${0.9 * activeRatio})`;
          ctx.strokeRect(-hs, -hs + (isReverseEcho ? -split * 0.4 : split * 0.4), s, s);
          ctx.strokeStyle = `rgba(244, 63, 94, ${0.88 * activeRatio})`;
          ctx.strokeRect(-hs + split, -hs, s, s);
        }

        // Soft dark drop shadow down-right
        ctx.fillStyle = isNight
          ? is3d
            ? 'rgba(0, 0, 0, 0.38)'
            : 'rgba(0, 0, 0, 0.2)'
          : is3d
            ? 'rgba(15, 23, 42, 0.18)'
            : 'rgba(15, 23, 42, 0.08)';
        ctx.fillRect(-hs + (is3d ? 4 : 2), -hs + (is3d ? 5 : 2.5), s, s);

        const charPalette = deriveCubePalette(save.characterColor);

        if (is3d) {
          // Top 3D cap strip right above the cube
          ctx.fillStyle = charPalette.top;
          ctx.fillRect(-hs + 1.5, -hs - 4.5, s - 3, 4.5);

          // Right 3D depth side
          ctx.fillStyle = charPalette.right;
          ctx.fillRect(hs, -hs - 2, 4, s);
        }

        // Main customized character body
        ctx.fillStyle = charPalette.front;
        ctx.fillRect(-hs, -hs, s, s);

        // Crisp inner-frame border
        ctx.strokeStyle = charPalette.innerStroke;
        ctx.lineWidth = isNight ? 2 : 1.5;
        ctx.strokeRect(-hs + 1, -hs + 1, s - 2, s - 2);

        // Subtle light white outer contour around Lift Umbra
        ctx.strokeStyle = isNight ? 'rgba(255, 255, 255, 0.52)' : 'rgba(255, 255, 255, 0.85)';
        ctx.lineWidth = isNight ? 1 : 1.25;
        ctx.strokeRect(-hs - 0.5, -hs - 0.5, s + 1, s + 1);

        // Two crisp rectangular eyes, slightly larger and wider apart
        const eyeOffset = Math.max(-2, Math.min(2, player.vy * 0.004));
        ctx.fillStyle = charPalette.eyeColor;
        ctx.fillRect(-8.5, -5 + eyeOffset, 5, 6.5);
        ctx.fillRect(3.5, -5 + eyeOffset, 5, 6.5);

        ctx.restore();

        if (showHitboxes) {
          const hitHalf = player.size * 0.44;
          ctx.strokeStyle = '#22d3ee';
          ctx.lineWidth = 1.25;
          ctx.strokeRect(player.x - hitHalf, player.y - hitHalf, hitHalf * 2, hitHalf * 2);
        }
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [level, runKey, save.characterColor, save.settings, onLevelWin, onProgressPct]);

  const levelIdx = LEVELS.findIndex((l) => l.id === level.id);
  const nextLevel = levelIdx >= 0 && levelIdx < LEVELS.length - 1 ? LEVELS[levelIdx + 1] : null;
  const isLosingSequence = outcome === 'dying' || outcome === 'dead';
  const isWinningSequence = outcome === 'winning' || outcome === 'win';
  const hud = save.settings.hud;

  return (
    <div
      className="relative h-full w-full overflow-hidden bg-[#02060f] select-none touch-none"
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest('button')) return;
        holdingRef.current = true;
        lastPointerXRef.current = e.clientX;
      }}
      onPointerMove={(e) => {
        if (
          holdingRef.current &&
          lastPointerXRef.current !== null &&
          dashEquippedRef.current &&
          !pausedRef.current &&
          countdownRef.current === null &&
          outcomeRef.current === 'none'
        ) {
          dragDeltaXRef.current += e.clientX - lastPointerXRef.current;
          lastPointerXRef.current = e.clientX;
        }
      }}
      onPointerUp={() => {
        holdingRef.current = false;
        lastPointerXRef.current = null;
      }}
      onPointerCancel={() => {
        holdingRef.current = false;
        lastPointerXRef.current = null;
      }}
    >
      {/* Arena Scene Wrapper — shakes, blurs, and tints red on impact, blurs on win, or shifts dark-purple/distorts on Cronos */}
      <div
        className={`relative h-full w-full transition-[filter,transform] duration-500 ease-out ${
          isLosingSequence
            ? 'nx-anim-death-shake blur-[5px] scale-[1.015]'
            : isWinningSequence
              ? 'blur-[5px] scale-[1.015]'
              : cronosBurstUi
                ? 'nx-anim-chronos-shake saturate-[0.52] contrast-112 brightness-[0.88]'
                : cronosResumeBurstUi
                  ? 'nx-anim-chronos-shake-reverse contrast-105'
                  : cronosPhaseUi === 'active'
                    ? 'saturate-[0.45] contrast-[1.08] brightness-[0.86]'
                    : ''
        }`}
      >
        <canvas ref={canvasRef} className="block h-full w-full" />

        {/* Dark Muted Purple Cronos Veil (keeps the dark moody atmosphere instead of gray) */}
        {(cronosPhaseUi === 'active' || cronosBurstUi) && outcome === 'none' && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-10 transition-opacity duration-300"
            style={{
              background:
                'radial-gradient(circle at 50% 50%, rgba(107, 33, 168, 0.2) 0%, rgba(59, 7, 100, 0.36) 56%, rgba(15, 4, 34, 0.62) 100%)',
            }}
          />
        )}

        {/* Left Header Brand */}
        <div className="pointer-events-none absolute top-3 left-4 z-20 sm:left-6">
          <div
            className={`font-display text-sm font-medium tracking-[0.18em] sm:text-base ${
              isDayMode ? 'text-slate-800' : 'text-slate-100'
            }`}
          >
            NAVE X
          </div>
          <div className="font-mono-tech mt-0.5 text-[10px] font-normal uppercase tracking-[0.14em] text-orange-500">
            {level.name} / +{level.pts} PTS
          </div>
        </div>

        {/* Customizable HUD: Top Stats (Puntos · Tiempo · Vidas) */}
        <div
          style={{
            left: `${hud.topStats.xPct}%`,
            top: `${hud.topStats.yPct}%`,
            transform: `translate(-50%, -50%) scale(${hud.topStats.scale})`,
          }}
          className="pointer-events-none absolute z-20 flex items-center gap-3 whitespace-nowrap sm:gap-4"
        >
          <div className="bg-black/90 px-3 py-1.5 text-center">
            <div className="font-mono-tech text-[8.5px] uppercase tracking-[0.16em] text-slate-400">
              Puntos
            </div>
            <div className="font-mono-tech text-xs font-medium text-white">{save.points}</div>
          </div>

          <div className="text-right">
            <div className="font-mono-tech text-[8.5px] uppercase tracking-[0.16em] text-slate-400">
              Tiempo
            </div>
            <div
              className={`font-mono-tech text-xs font-normal ${
                isDayMode ? 'text-slate-800' : 'text-slate-100'
              }`}
            >
              {timeLeftUi.toFixed(1)} s
            </div>
          </div>

          <div className="text-right">
            <div className="font-mono-tech text-[8.5px] uppercase tracking-[0.16em] text-slate-400">
              Vidas
            </div>
            <div className="font-mono-tech text-xs font-normal text-orange-400">
              {isLosingSequence ? '00' : '01'}
            </div>
          </div>
        </div>

        {/* Customizable HUD: Pause Button */}
        {outcome === 'none' && (
          <button
            type="button"
            style={{
              left: `${hud.pauseButton.xPct}%`,
              top: `${hud.pauseButton.yPct}%`,
              transform: `translate(-50%, -50%) scale(${hud.pauseButton.scale})`,
            }}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => {
              playUiClick();
              togglePause();
            }}
            aria-label={paused ? 'Reanudar vuelo' : 'Pausar vuelo'}
            className={`absolute z-20 flex h-9 w-9 items-center justify-center border border-orange-500/45 transition ${
              isDayMode
                ? 'bg-white/75 text-orange-600 hover:bg-orange-50'
                : 'bg-[#081222]/85 text-orange-400 hover:bg-orange-500/15'
            }`}
          >
            {paused ? (
              <Play strokeWidth={1.4} className="h-3.5 w-3.5 fill-current" />
            ) : (
              <Pause strokeWidth={1.4} className="h-3.5 w-3.5" />
            )}
          </button>
        )}

        {/* Customizable HUD: Cronos Ability Button */}
        {cronosEquipped && outcome === 'none' && !paused && countdown === null && (
          <button
            type="button"
            disabled={cronosPhaseUi !== 'ready'}
            style={{
              left: `${hud.cronosButton.xPct}%`,
              top: `${hud.cronosButton.yPct}%`,
              transform: `translate(-50%, -50%) scale(${hud.cronosButton.scale})`,
            }}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => activateCronos()}
            aria-label="Activar Cronos"
            className={`absolute z-20 flex h-12 w-12 flex-col items-center justify-center border transition ${
              cronosPhaseUi === 'ready'
                ? isDayMode
                  ? 'border-slate-900 bg-white/90 text-orange-600 shadow-lg hover:border-orange-500 hover:bg-orange-50 active:scale-95'
                  : 'border-orange-500/80 bg-[#081426]/90 text-orange-400 shadow-[0_0_20px_rgba(249,115,22,0.28)] hover:bg-orange-500/15 active:scale-95'
                : cronosPhaseUi === 'active'
                  ? 'border-purple-300/80 bg-[#120624]/92 text-purple-100 shadow-[0_0_18px_rgba(147,51,234,0.3)]'
                  : isDayMode
                    ? 'cursor-not-allowed border-slate-400 bg-slate-200/80 text-slate-500'
                    : 'cursor-not-allowed border-slate-700 bg-[#060d18]/85 text-slate-500'
            }`}
          >
            <Clock
              strokeWidth={1.5}
              className={`h-5 w-5 ${cronosPhaseUi === 'active' ? 'animate-pulse text-purple-300' : ''}`}
            />
            {cronosPhaseUi !== 'ready' && (
              <span className="font-mono-tech mt-0.5 text-[8px] leading-none">
                {cronosPhaseUi === 'cooldown' ? `${cronosSecUi}s` : `${cronosSecUi.toFixed(0)}s`}
              </span>
            )}
          </button>
        )}

        {/* Subtle orange recording/framing L-guides in top-left and bottom-right */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-2.5 left-2.5 z-10 h-5 w-5 border-t border-l border-orange-500/20"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-2.5 bottom-2.5 z-10 h-5 w-5 border-r border-b border-orange-500/20"
        />

        {/* Animated Minimalist Clock Burst on Cronos Start & Inverse Clock Unwind on Cronos End */}
        {(cronosBurstUi || cronosResumeBurstUi) && outcome === 'none' && (
          <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
            <div
              className={`flex h-28 w-28 items-center justify-center rounded-full border border-purple-300/70 bg-[#090314]/65 shadow-[0_0_32px_rgba(147,51,234,0.28)] backdrop-blur-[2px] ${
                cronosBurstUi ? 'nx-anim-chronos-clock' : 'nx-anim-chronos-clock-reverse'
              }`}
            >
              <svg viewBox="0 0 100 100" className="h-20 w-20 text-purple-100">
                <circle
                  cx="50"
                  cy="50"
                  r="42"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                />
                <line
                  x1="50"
                  y1="50"
                  x2="50"
                  y2="24"
                  stroke="currentColor"
                  strokeWidth="2.8"
                  strokeLinecap="square"
                  className={cronosBurstUi ? 'nx-anim-chronos-hand' : 'nx-anim-chronos-hand-reverse'}
                />
                <line
                  x1="50"
                  y1="50"
                  x2="70"
                  y2="50"
                  stroke="#a78bfa"
                  strokeWidth="2.2"
                  strokeLinecap="square"
                />
                <circle cx="50" cy="50" r="3" fill="currentColor" />
              </svg>
            </div>
          </div>
        )}

        {/* "Cronos Activado" Status Banner while Everything is Frozen */}
        {(cronosPhaseUi === 'active' || cronosPhaseUi === 'slow') && outcome === 'none' && (
          <div className="pointer-events-none absolute top-14 left-1/2 z-20 -translate-x-1/2">
            <div className="nx-anim-chronos-banner flex flex-col items-center border border-purple-400/55 bg-[#080312]/82 px-5 py-2 backdrop-blur-[2px]">
              <div className="font-mono-tech flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.24em] text-purple-100">
                <Clock strokeWidth={1.5} className="h-3.5 w-3.5 text-purple-300" />
                <span>
                  {cronosPhaseUi === 'active' ? 'Cronos Activado' : 'Desacelerando'}
                </span>
              </div>
              {cronosPhaseUi === 'active' && (
                <div className="mt-1.5 h-[2px] w-36 overflow-hidden bg-purple-950/90">
                  <div
                    className="h-full bg-purple-300 transition-[width] duration-100"
                    style={{ width: `${Math.max(0, Math.min(100, (cronosSecUi / 5) * 100))}%` }}
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {/* 3-Second Start / Resume Countdown */}
        {countdown !== null && !paused && outcome === 'none' && (
          <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
            <div
              key={countdown}
              className={`nx-anim-modal-in flex flex-col items-center border px-9 py-5 backdrop-blur-[2px] ${
                isDayMode
                  ? 'border-slate-900/75 bg-white/85 text-slate-900 shadow-xl'
                  : 'border-orange-500/60 bg-[#040c18]/85 text-white shadow-[0_0_32px_rgba(249,115,22,0.2)]'
              }`}
            >
              <div className="font-mono-tech text-[10px] uppercase tracking-[0.28em] text-orange-500">
                Despegue en
              </div>
              <div className="font-display mt-1 text-6xl leading-none font-semibold tracking-[0.06em] sm:text-7xl">
                {countdown}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* RGB + Violet Chromatic Aberration Edge & Distortion Overlay (outside tint wrapper so prism split pops) */}
      {(cronosBurstUi || cronosResumeBurstUi) &&
        outcome === 'none' &&
        !save.settings.disableTransitions && (
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 z-20 mix-blend-screen ${
              cronosBurstUi ? 'nx-anim-chromatic' : 'nx-anim-chromatic-reverse'
            }`}
            style={{
              background: cronosBurstUi
                ? 'radial-gradient(circle at 48% 50%, transparent 42%, rgba(34, 211, 238, 0.34) 82%, rgba(6, 182, 212, 0.52) 100%), radial-gradient(circle at 52% 50%, transparent 42%, rgba(244, 63, 94, 0.34) 82%, rgba(225, 29, 72, 0.52) 100%), radial-gradient(circle at 50% 48%, transparent 52%, rgba(168, 85, 247, 0.34) 88%, rgba(147, 51, 234, 0.48) 100%)'
                : 'radial-gradient(circle at 52% 50%, transparent 42%, rgba(34, 211, 238, 0.34) 82%, rgba(6, 182, 212, 0.52) 100%), radial-gradient(circle at 48% 50%, transparent 42%, rgba(244, 63, 94, 0.34) 82%, rgba(225, 29, 72, 0.52) 100%), radial-gradient(circle at 50% 52%, transparent 52%, rgba(168, 85, 247, 0.34) 88%, rgba(147, 51, 234, 0.48) 100%)',
              boxShadow: cronosBurstUi
                ? 'inset 12px 0 32px rgba(34, 211, 238, 0.42), inset -12px 0 32px rgba(244, 63, 94, 0.42), inset 0 10px 28px rgba(168, 85, 247, 0.35)'
                : 'inset -12px 0 32px rgba(34, 211, 238, 0.42), inset 12px 0 32px rgba(244, 63, 94, 0.42), inset 0 -10px 28px rgba(168, 85, 247, 0.35)',
            }}
          />
        )}

      {/* Red flash + crimson impact veil while dying or dead */}
      {isLosingSequence && (
        <div
          aria-hidden="true"
          className="nx-anim-death-red pointer-events-none absolute inset-0 z-20"
          style={{
            background:
              'radial-gradient(circle at 50% 50%, rgba(220, 38, 38, 0.34) 0%, rgba(127, 29, 29, 0.62) 70%, rgba(69, 10, 10, 0.78) 100%)',
          }}
        />
      )}

      {/* Green victory light glow appearing after scene blur on level win */}
      {isWinningSequence && winGreenLightUi && (
        <div
          aria-hidden="true"
          className="nx-anim-win-green pointer-events-none absolute inset-0 z-20"
          style={{
            background:
              'radial-gradient(circle at 50% 50%, rgba(52, 211, 153, 0.36) 0%, rgba(16, 185, 129, 0.28) 46%, rgba(6, 78, 59, 0.64) 100%)',
          }}
        />
      )}

      {/* PAUSE OVERLAY — Exact reference style */}
      {paused && outcome === 'none' && (
        <div className="nx-anim-fade absolute inset-0 z-30 flex items-center justify-center bg-black/72 p-5 backdrop-blur-[2px]">
          <div className="nx-anim-modal-in w-full max-w-[340px] border border-[#c25e1e]/65 bg-[#060f1d]/95 px-7 py-8 text-center">
            <div className="font-mono-tech text-[10px] font-normal uppercase tracking-[0.28em] text-orange-400">
              Vuelo en pausa
            </div>
            <h2 className="font-normal mt-3 text-[2rem] leading-none tracking-[-0.01em] text-slate-50">
              Todo detenido.
            </h2>
            <p className="mt-3 text-[12.5px] font-normal text-slate-400">
              El tiempo y los obstáculos están en pausa.
            </p>

            <div className="mx-auto mt-6 flex w-full max-w-[230px] flex-col gap-3">
              <button
                type="button"
                onClick={() => {
                  playUiClick();
                  togglePause();
                }}
                style={CHAMFER_STYLE}
                className="font-mono-tech min-h-[46px] w-full bg-[#f97316] px-5 text-[11px] font-medium uppercase tracking-[0.2em] text-[#080c14] transition hover:bg-[#fb923c]"
              >
                Reanudar vuelo
              </button>

              <button
                type="button"
                onClick={() => {
                  playUiClick();
                  onExitLevels();
                }}
                className="font-mono-tech min-h-[44px] w-full border border-slate-700/75 bg-transparent px-5 text-[11px] font-normal uppercase tracking-[0.2em] text-slate-200 transition hover:border-slate-500 hover:text-white"
              >
                Menú de niveles
              </button>

              <button
                type="button"
                onClick={() => {
                  playUiClick();
                  onExitHome();
                }}
                className="font-mono-tech min-h-[34px] w-full text-[10px] font-normal uppercase tracking-[0.2em] text-slate-400 transition hover:text-slate-200"
              >
                Menú principal
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DEAD & WIN OVERLAY — Animated arrival after blur + red/green glow */}
      {(outcome === 'win' || outcome === 'dead') && (
        <div className="nx-anim-fade absolute inset-0 z-30 flex items-center justify-center bg-black/45 p-5 backdrop-blur-[2px]">
          <div
            className={`w-full max-w-[340px] border px-7 py-8 text-center ${
              outcome === 'dead'
                ? 'nx-anim-loss-window border-red-500/70 bg-[#080a14]/95 shadow-[0_0_45px_rgba(220,38,38,0.28)]'
                : 'nx-anim-loss-window border-emerald-500/70 bg-[#060f1d]/95 shadow-[0_0_45px_rgba(16,185,129,0.26)]'
            }`}
          >
            <div
              style={{ animationDelay: '70ms' }}
              className={`nx-anim-loss-item font-mono-tech text-[10px] font-normal tracking-[0.24em] ${
                outcome === 'win' ? 'text-emerald-400 uppercase' : 'text-orange-400'
              }`}
            >
              {outcome === 'win' ? 'Nivel completado' : 'Has Perdido'}
            </div>
            <h2
              style={{ animationDelay: '140ms' }}
              className="nx-anim-loss-item font-normal mt-3 text-[1.95rem] leading-none tracking-[0.02em] text-slate-50"
            >
              {outcome === 'win' ? 'Órbita superada.' : 'FIN DEL JUEGO'}
            </h2>
            <p
              style={{ animationDelay: '210ms' }}
              className="nx-anim-loss-item mt-3 text-[12.5px] font-normal leading-relaxed text-slate-400"
            >
              {outcome === 'win'
                ? `${level.name} completado. Recibes +${level.pts} PTS.`
                : 'El campo encontró una trayectoria mejor. Recalibra y vuelve a intentarlo.'}
            </p>

            <div
              style={{ animationDelay: '280ms' }}
              className="nx-anim-loss-item mx-auto mt-6 flex w-full max-w-[230px] flex-col gap-3"
            >
              {outcome === 'win' && nextLevel ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      playUiClick();
                      onSelectLevel(nextLevel);
                    }}
                    style={CHAMFER_STYLE}
                    className="font-mono-tech min-h-[46px] w-full bg-[#f97316] px-5 text-[11px] font-medium uppercase tracking-[0.2em] text-[#080c14] transition hover:bg-[#fb923c]"
                  >
                    Siguiente nivel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playUiClick();
                      setRunKey((k) => k + 1);
                    }}
                    className="font-mono-tech flex min-h-[44px] w-full flex-col items-start justify-center border border-slate-700/75 bg-transparent px-6 text-[11px] font-normal uppercase tracking-[0.2em] text-slate-200 transition hover:border-slate-500 hover:text-white"
                  >
                    <RotateCcw strokeWidth={1.4} className="mb-0.5 h-3 w-3" />
                    Reintentar
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    playUiClick();
                    setRunKey((k) => k + 1);
                  }}
                  style={CHAMFER_STYLE}
                  className="font-mono-tech flex min-h-[48px] w-full flex-col items-start justify-center bg-[#f97316] px-7 py-2.5 text-[11px] font-medium uppercase tracking-[0.2em] text-[#080c14] transition hover:bg-[#fb923c]"
                >
                  <RotateCcw strokeWidth={1.5} className="mb-0.5 h-3 w-3" />
                  <span>Reintentar</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  playUiClick();
                  onExitLevels();
                }}
                className="font-mono-tech flex min-h-[46px] w-full flex-col items-start justify-center border border-slate-700/75 bg-transparent px-7 py-2 text-[11px] font-normal uppercase tracking-[0.2em] text-slate-200 transition hover:border-slate-500 hover:text-white"
              >
                <ArrowLeft strokeWidth={1.4} className="mb-0.5 h-3 w-3" />
                <span>Menú de niveles</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
