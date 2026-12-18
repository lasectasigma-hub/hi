import { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import {
  playKnifeImpact,
  playUiClick,
  startSpaceAmbience,
  stopSpaceAmbience,
} from '../utils/audio';

interface StoryIntroScreenProps {
  onComplete: () => void;
  disableTransitions?: boolean;
}

export function StoryIntroScreen({
  onComplete,
  disableTransitions = false,
}: StoryIntroScreenProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const completedRef = useRef(false);
  const [sceneIdx, setSceneIdx] = useState<1 | 2 | 3>(1);
  const [muted, setMuted] = useState(false);
  const mutedRef = useRef(false);

  const finishIntro = () => {
    if (completedRef.current) return;
    completedRef.current = true;
    stopSpaceAmbience();
    onComplete();
  };

  useEffect(() => {
    mutedRef.current = muted;
    if (muted) {
      stopSpaceAmbience();
    } else {
      startSpaceAmbience();
    }
  }, [muted]);

  useEffect(() => {
    startSpaceAmbience();
    return () => {
      stopSpaceAmbience();
    };
  }, []);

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

    // Precomputed stars
    const stars = Array.from({ length: 110 }, (_, i) => ({
      x: ((i * 0.6180339) % 1),
      y: ((i * 0.381966 + 0.14) % 1),
      r: i % 8 === 0 ? 1.8 : i % 3 === 0 ? 1.1 : 0.7,
      speed: 0.015 + (i % 5) * 0.008,
      alpha: 0.35 + (i % 5) * 0.12,
    }));

    // Blood droplets for scene 2
    const droplets = Array.from({ length: 9 }, (_, i) => ({
      dx: (i - 4) * 9,
      dy: -18 - (i % 4) * 26,
      r: 1.8 + (i % 3) * 1.1,
    }));

    const SCENE_1_END = 5.2;
    const SCENE_2_END = 9.8;
    const SCENE_3_END = 14.6;

    let elapsed = 0;
    let lastTime = performance.now();
    let impactPlayed = false;
    let currentScene: 1 | 2 | 3 = 1;
    let rafId = 0;

    const draw = (now: number) => {
      const dt = disableTransitions ? 0.016 : Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      elapsed += dt;

      if (elapsed < SCENE_1_END) {
        if (currentScene !== 1) {
          currentScene = 1;
          setSceneIdx(1);
        }
      } else if (elapsed < SCENE_2_END) {
        if (currentScene !== 2) {
          currentScene = 2;
          setSceneIdx(2);
        }
      } else if (elapsed < SCENE_3_END) {
        if (currentScene !== 3) {
          currentScene = 3;
          setSceneIdx(3);
        }
      } else {
        finishIntro();
        return;
      }

      ctx.clearRect(0, 0, cw, ch);

      // =====================================================
      // ESCENA 1: Nave espacial futurista pasando en el espacio
      // =====================================================
      if (elapsed < SCENE_1_END) {
        const t = elapsed / SCENE_1_END;
        const fadeIn = Math.min(1, elapsed / 1.2);
        const fadeOut = elapsed > SCENE_1_END - 0.6 ? Math.max(0, (SCENE_1_END - elapsed) / 0.6) : 1;
        const alpha = fadeIn * fadeOut;

        ctx.save();
        ctx.globalAlpha = alpha;

        // Deep cosmos
        const bg = ctx.createRadialGradient(cw * 0.62, ch * 0.4, 20, cw * 0.5, ch * 0.5, Math.max(cw, ch) * 0.85);
        bg.addColorStop(0, '#0a1f3d');
        bg.addColorStop(0.55, '#040b18');
        bg.addColorStop(1, '#010308');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, cw, ch);

        // Moving stars
        for (const s of stars) {
          const sx = ((s.x - elapsed * s.speed) % 1 + 1) % 1 * cw;
          const sy = s.y * ch;
          ctx.fillStyle = `rgba(226, 232, 240, ${s.alpha})`;
          ctx.beginPath();
          ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
          ctx.fill();
        }

        // Curved planet horizon in distance
        const planetR = Math.max(cw, ch) * 0.52;
        const pGrad = ctx.createRadialGradient(
          cw * 0.78,
          ch * 1.08,
          planetR * 0.72,
          cw * 0.78,
          ch * 1.08,
          planetR * 1.06,
        );
        pGrad.addColorStop(0, '#061a33');
        pGrad.addColorStop(0.86, '#0d3f6b');
        pGrad.addColorStop(0.96, 'rgba(56, 189, 248, 0.5)');
        pGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = pGrad;
        ctx.beginPath();
        ctx.arc(cw * 0.78, ch * 1.08, planetR * 1.06, 0, Math.PI * 2);
        ctx.fill();

        // Futuristic Spaceship gliding across frame
        const shipX = cw * (-0.12 + t * 1.24);
        const shipY = ch * (0.58 - t * 0.24) + Math.sin(elapsed * 1.8) * 6;
        const scale = (Math.min(cw, ch) / 560) * (1.28 - t * 0.42);

        ctx.save();
        ctx.translate(shipX, shipY);
        ctx.rotate(-0.16);
        ctx.scale(scale, scale);

        // Twin thruster exhaust trails
        const trailGrad = ctx.createLinearGradient(-290, 0, -55, 0);
        trailGrad.addColorStop(0, 'rgba(56, 189, 248, 0)');
        trailGrad.addColorStop(0.65, 'rgba(56, 189, 248, 0.35)');
        trailGrad.addColorStop(1, 'rgba(186, 230, 253, 0.92)');
        ctx.fillStyle = trailGrad;
        ctx.beginPath();
        ctx.moveTo(-68, -14);
        ctx.lineTo(-270 - Math.sin(elapsed * 28) * 18, -6);
        ctx.lineTo(-68, 2);
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(-72, 10);
        ctx.lineTo(-250 - Math.cos(elapsed * 24) * 16, 16);
        ctx.lineTo(-72, 24);
        ctx.fill();

        // Lower wing fin
        ctx.fillStyle = '#0f1d33';
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-55, 10);
        ctx.lineTo(-92, 46);
        ctx.lineTo(18, 22);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Main armored spaceship fuselage
        const hullGrad = ctx.createLinearGradient(-90, -34, 120, 28);
        hullGrad.addColorStop(0, '#1e293b');
        hullGrad.addColorStop(0.55, '#334155');
        hullGrad.addColorStop(1, '#0f172a');
        ctx.fillStyle = hullGrad;
        ctx.beginPath();
        ctx.moveTo(-88, -22);
        ctx.lineTo(28, -26);
        ctx.lineTo(132, 0);
        ctx.lineTo(42, 22);
        ctx.lineTo(-82, 26);
        ctx.lineTo(-64, 2);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
        ctx.stroke();

        // Glowing canopy viewport & reactor stripe
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.moveTo(32, -16);
        ctx.lineTo(78, -5);
        ctx.lineTo(46, -2);
        ctx.closePath();
        ctx.fill();

        // Orange orbital hull stripe + blinker
        ctx.strokeStyle = '#f97316';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(-48, 6);
        ctx.lineTo(54, 4);
        ctx.stroke();

        if (Math.sin(elapsed * 9) > 0.2) {
          ctx.fillStyle = '#fb923c';
          ctx.beginPath();
          ctx.arc(-62, -22, 3, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.restore();
        ctx.restore();
      }
      // =====================================================
      // ESCENA 2: Cuchillo ensangrentado cayendo en cámara lenta
      // =====================================================
      else if (elapsed < SCENE_2_END) {
        const localT = elapsed - SCENE_1_END;
        const dur = SCENE_2_END - SCENE_1_END;
        const fadeIn = Math.min(1, localT / 0.45);
        const fadeOut = localT > dur - 0.5 ? Math.max(0, (dur - localT) / 0.5) : 1;
        const alpha = fadeIn * fadeOut;

        const impactTime = 2.95;
        const floorY = ch * 0.78;
        const fallRatio = Math.min(1, localT / impactTime);
        // Slow motion ease
        const easedFall = fallRatio * fallRatio * (1.2 - 0.2 * fallRatio);

        if (localT >= impactTime && !impactPlayed) {
          impactPlayed = true;
          if (!mutedRef.current) playKnifeImpact();
        }

        const timeSinceImpact = Math.max(0, localT - impactTime);
        const shakeX = timeSinceImpact > 0 && timeSinceImpact < 0.35 ? Math.sin(timeSinceImpact * 75) * 6 * (1 - timeSinceImpact / 0.35) : 0;
        const shakeY = timeSinceImpact > 0 && timeSinceImpact < 0.35 ? Math.cos(timeSinceImpact * 60) * 5 * (1 - timeSinceImpact / 0.35) : 0;

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(shakeX, shakeY);

        // Dark cold metal chamber background
        const bg2 = ctx.createLinearGradient(0, 0, 0, ch);
        bg2.addColorStop(0, '#04060c');
        bg2.addColorStop(0.75, '#0b101b');
        bg2.addColorStop(1, '#03050a');
        ctx.fillStyle = bg2;
        ctx.fillRect(-15, -15, cw + 30, ch + 30);

        // Overhead cold spotlight cone
        const cone = ctx.createRadialGradient(cw * 0.5, ch * 0.25, 10, cw * 0.5, ch * 0.65, Math.max(cw, ch) * 0.55);
        cone.addColorStop(0, 'rgba(148, 163, 184, 0.14)');
        cone.addColorStop(0.6, 'rgba(15, 23, 42, 0.08)');
        cone.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = cone;
        ctx.fillRect(0, 0, cw, ch);

        // Metallic floor grating
        ctx.fillStyle = '#070b14';
        ctx.fillRect(0, floorY, cw, ch - floorY + 20);
        ctx.strokeStyle = 'rgba(100, 116, 139, 0.28)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, floorY);
        ctx.lineTo(cw, floorY);
        ctx.stroke();

        // Grating perspective lines
        for (let gx = -cw * 0.4; gx < cw * 1.4; gx += 46) {
          ctx.strokeStyle = 'rgba(71, 85, 105, 0.22)';
          ctx.beginPath();
          ctx.moveTo(gx, floorY);
          ctx.lineTo(cw * 0.5 + (gx - cw * 0.5) * 1.85, ch + 20);
          ctx.stroke();
        }

        // Blood splatter pool expanding slightly on impact
        if (timeSinceImpact > 0) {
          const poolExpand = Math.min(1, timeSinceImpact / 0.8);
          ctx.fillStyle = 'rgba(153, 27, 27, 0.78)';
          ctx.beginPath();
          ctx.ellipse(cw * 0.5 + 12, floorY + 6, 48 * poolExpand + 14, 9 * poolExpand + 3, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        // Knife position & slow-motion rotation
        const knifeStartY = ch * 0.14;
        const knifeEndY = floorY - 11;
        const bounce =
          timeSinceImpact > 0 && timeSinceImpact < 0.4
            ? -Math.sin((timeSinceImpact / 0.4) * Math.PI) * 16
            : 0;
        const ky = knifeStartY + (knifeEndY - knifeStartY) * easedFall + bounce;
        const kx = cw * 0.5;
        const rot =
          localT < impactTime
            ? -0.65 + easedFall * 2.35
            : 1.7 + Math.min(0.08, timeSinceImpact * 0.25);

        // Trailing blood droplets during slow-motion fall
        if (localT < impactTime + 0.15) {
          ctx.fillStyle = '#b91c1c';
          for (const d of droplets) {
            ctx.beginPath();
            ctx.arc(kx + d.dx, ky + d.dy - (1 - easedFall) * 14, d.r, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // Draw bloody tactical knife
        ctx.save();
        ctx.translate(kx, ky);
        ctx.rotate(rot);
        const kScale = Math.min(cw, ch) / 430;
        ctx.scale(kScale, kScale);

        // Handle
        ctx.fillStyle = '#18181b';
        ctx.strokeStyle = '#3f3f46';
        ctx.lineWidth = 1.5;
        ctx.fillRect(-58, -7, 36, 14);
        ctx.strokeRect(-58, -7, 36, 14);

        // Guard
        ctx.fillStyle = '#52525b';
        ctx.fillRect(-23, -13, 6, 26);

        // Steel blade
        const bladeGrad = ctx.createLinearGradient(-17, -10, 74, 10);
        bladeGrad.addColorStop(0, '#94a3b8');
        bladeGrad.addColorStop(0.55, '#e2e8f0');
        bladeGrad.addColorStop(1, '#64748b');
        ctx.fillStyle = bladeGrad;
        ctx.beginPath();
        ctx.moveTo(-17, -8);
        ctx.lineTo(48, -8);
        ctx.lineTo(78, 3);
        ctx.lineTo(42, 9);
        ctx.lineTo(-17, 7);
        ctx.closePath();
        ctx.fill();

        // Crimson blood stains on edge & tip
        ctx.fillStyle = 'rgba(185, 28, 28, 0.9)';
        ctx.beginPath();
        ctx.moveTo(14, 1);
        ctx.lineTo(76, 3);
        ctx.lineTo(42, 9);
        ctx.lineTo(6, 7);
        ctx.closePath();
        ctx.fill();

        ctx.beginPath();
        ctx.ellipse(26, -2, 11, 3.2, 0.25, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
        ctx.restore();
      }
      // =====================================================
      // ESCENA 3: Kael observando monitores y servidores en la oscuridad
      // =====================================================
      else {
        const localT = elapsed - SCENE_2_END;
        const dur = SCENE_3_END - SCENE_2_END;
        const fadeIn = Math.min(1, localT / 0.55);
        const fadeOut = localT > dur - 0.6 ? Math.max(0, (dur - localT) / 0.6) : 1;
        const alpha = fadeIn * fadeOut;

        ctx.save();
        ctx.globalAlpha = alpha;

        // Dark server bay room
        ctx.fillStyle = '#02050b';
        ctx.fillRect(0, 0, cw, ch);

        const glow = ctx.createRadialGradient(cw * 0.52, ch * 0.44, 12, cw * 0.52, ch * 0.44, Math.max(cw, ch) * 0.52);
        glow.addColorStop(0, 'rgba(14, 116, 144, 0.28)');
        glow.addColorStop(0.55, 'rgba(15, 23, 42, 0.2)');
        glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, cw, ch);

        // Tall dark server racks flanking left and right
        const rackPositions = [0.08, 0.19, 0.81, 0.92];
        rackPositions.forEach((xf, rIdx) => {
          const rx = cw * xf - 28;
          const ry = ch * 0.14;
          const rw = 56;
          const rh = ch * 0.72;
          ctx.fillStyle = '#070e1b';
          ctx.strokeStyle = 'rgba(51, 65, 85, 0.5)';
          ctx.lineWidth = 1.2;
          ctx.fillRect(rx, ry, rw, rh);
          ctx.strokeRect(rx, ry, rw, rh);

          for (let row = 0; row < 12; row++) {
            const by = ry + 16 + row * (rh / 13);
            const blink = Math.sin(elapsed * (3 + rIdx) + row * 1.7) > 0;
            ctx.fillStyle = '#0c172b';
            ctx.fillRect(rx + 6, by, rw - 12, 12);
            ctx.fillStyle = blink
              ? row % 4 === 0
                ? '#f97316'
                : '#22d3ee'
              : '#1e293b';
            ctx.fillRect(rx + 10, by + 4, 4, 4);
            ctx.fillRect(rx + 18, by + 4, 4, 4);
          }
        });

        // Glowing central monitors wall
        const monW = Math.min(cw * 0.44, 340);
        const monH = Math.min(ch * 0.3, 185);
        const monX = cw * 0.54 - monW * 0.5;
        const monY = ch * 0.27;

        ctx.fillStyle = '#061529';
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
        ctx.lineWidth = 2;
        ctx.fillRect(monX, monY, monW, monH);
        ctx.strokeRect(monX, monY, monW, monH);

        // DNA / Waveform graphics on monitor
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (let x = 0; x <= monW - 24; x += 6) {
          const wy = monY + monH * 0.48 + Math.sin(x * 0.06 + elapsed * 4) * 18;
          if (x === 0) ctx.moveTo(monX + 12 + x, wy);
          else ctx.lineTo(monX + 12 + x, wy);
        }
        ctx.stroke();

        ctx.strokeStyle = 'rgba(249, 115, 22, 0.75)';
        ctx.beginPath();
        for (let x = 0; x <= monW - 24; x += 6) {
          const wy = monY + monH * 0.48 - Math.sin(x * 0.06 + elapsed * 4) * 18;
          if (x === 0) ctx.moveTo(monX + 12 + x, wy);
          else ctx.lineTo(monX + 12 + x, wy);
        }
        ctx.stroke();

        // Secondary flanking mini monitor
        ctx.fillStyle = '#071426';
        ctx.strokeStyle = 'rgba(249, 115, 22, 0.5)';
        ctx.fillRect(monX - 72, monY + 26, 60, 74);
        ctx.strokeRect(monX - 72, monY + 26, 60, 74);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
        ctx.strokeRect(monX - 54, monY + 48, 24, 24);

        // Kael silhouette standing in foreground watching the monitors
        const kaelX = cw * 0.42;
        const kaelBaseY = ch * 0.88;
        ctx.fillStyle = '#050811';
        // Shoulders & torso
        ctx.beginPath();
        ctx.moveTo(kaelX - 46, kaelBaseY);
        ctx.lineTo(kaelX - 36, kaelBaseY - 125);
        ctx.lineTo(kaelX + 36, kaelBaseY - 125);
        ctx.lineTo(kaelX + 46, kaelBaseY);
        ctx.closePath();
        ctx.fill();
        // Head
        ctx.beginPath();
        ctx.arc(kaelX, kaelBaseY - 148, 22, 0, Math.PI * 2);
        ctx.fill();
        // Cold cyan rim light on Kael's edge facing monitors
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(kaelX + 1, kaelBaseY - 148, 22, -Math.PI * 0.4, Math.PI * 0.35);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(kaelX + 20, kaelBaseY - 125);
        ctx.lineTo(kaelX + 36, kaelBaseY - 120);
        ctx.lineTo(kaelX + 44, kaelBaseY);
        ctx.stroke();

        ctx.restore();
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [disableTransitions]);

  const sceneLabel =
    sceneIdx === 1
      ? 'Escena 01 · Nave orbital en aproximación'
      : sceneIdx === 2
        ? 'Escena 02 · El impacto'
        : 'Escena 03 · Kael frente a los servidores';

  return (
    <div
      onClick={() => {
        if (!muted) startSpaceAmbience();
      }}
      className="relative flex h-full w-full items-center justify-center overflow-hidden bg-black select-none"
    >
      <canvas ref={canvasRef} className="h-full w-full block" />

      {/* Subtle memory chromatic aberration fringe in Scene 3 */}
      {sceneIdx === 3 && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 mix-blend-screen"
          style={{
            boxShadow:
              'inset 6px 0 22px rgba(34, 211, 238, 0.24), inset -6px 0 22px rgba(244, 63, 94, 0.24)',
          }}
        />
      )}

      {/* Scene caption */}
      <div className="pointer-events-none absolute bottom-6 left-1/2 z-20 -translate-x-1/2 text-center">
        <div className="font-mono-tech text-[10.5px] uppercase tracking-[0.22em] text-slate-300/85">
          {sceneLabel}
        </div>
      </div>

      {/* Controls */}
      <div className="absolute right-4 bottom-4 z-20 flex items-center gap-2 sm:right-6 sm:bottom-6">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setMuted((m) => !m);
          }}
          aria-label={muted ? 'Activar sonido' : 'Silenciar intro'}
          className="flex h-9 w-9 items-center justify-center border border-slate-700/70 bg-black/75 text-slate-300 transition hover:border-slate-500 hover:text-white"
        >
          {muted ? (
            <VolumeX strokeWidth={1.4} className="h-4 w-4" />
          ) : (
            <Volume2 strokeWidth={1.4} className="h-4 w-4 text-orange-400" />
          )}
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            playUiClick();
            finishIntro();
          }}
          className="font-mono-tech h-9 border border-slate-700/70 bg-black/75 px-3.5 text-[10px] uppercase tracking-[0.18em] text-slate-300 transition hover:border-orange-500/70 hover:text-white"
        >
          Saltar
        </button>
      </div>
    </div>
  );
}
