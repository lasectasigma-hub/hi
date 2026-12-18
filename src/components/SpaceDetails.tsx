import { useEffect, useRef } from 'react';

interface SpaceDetailsProps {
  light?: boolean;
  withGrid?: boolean;
  disableAnimations?: boolean;
}

interface TwinkleStar {
  xFrac: number;
  yFrac: number;
  radius: number;
  baseAlpha: number;
  phase: number;
  speed: number;
  isCross: boolean;
  tint: 'white' | 'cyan' | 'orange';
}

interface ShootingStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  length: number;
  life: number;
  maxLife: number;
  warm: boolean;
}

interface GridLens {
  x: number;
  y: number;
  r: number;
  strength: number;
}

function createStarField(count: number): TwinkleStar[] {
  const stars: TwinkleStar[] = [];
  for (let i = 0; i < count; i++) {
    // Deterministic-ish pleasant spread using golden-angle inspired offsets + small jitter
    const seed = (i * 0.61803398875) % 1;
    const seed2 = ((i * 0.38196601125 + 0.17) % 1);
    const tintRoll = i % 11;
    stars.push({
      xFrac: (seed + Math.random() * 0.08) % 1,
      yFrac: (seed2 + Math.random() * 0.08) % 1,
      radius: i % 7 === 0 ? 1.65 : i % 3 === 0 ? 1.15 : 0.75,
      baseAlpha: i % 5 === 0 ? 0.55 : 0.25 + (i % 4) * 0.08,
      phase: i * 1.37,
      speed: 0.9 + (i % 5) * 0.32,
      isCross: i % 14 === 0,
      tint: tintRoll === 0 ? 'orange' : tintRoll <= 3 ? 'cyan' : 'white',
    });
  }
  return stars;
}

function warpGridPoint(
  px: number,
  py: number,
  lenses: GridLens[]
): [number, number] {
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
  return [wx, wy];
}

export function SpaceDetails({
  light = false,
  withGrid = false,
  disableAnimations = false,
}: SpaceDetailsProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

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

    const stars = createStarField(56);
    const shootingStars: ShootingStar[] = [];
    // First shooting star arrives shortly after load (~1.3s) so space feels alive
    let nextShootIn = 1.3;
    let elapsed = 0;
    let lastTime = performance.now();
    let rafId = 0;

    const spawnShootingStar = () => {
      if (cw < 40 || ch < 40) return;
      const fromLeft = Math.random() > 0.35;
      const startFromTop = Math.random() > 0.35;
      const speed = Math.max(cw, ch) * (0.72 + Math.random() * 0.38);

      let x = 0;
      let y = 0;
      let angle = 0;

      if (fromLeft) {
        if (startFromTop) {
          x = Math.random() * cw * 0.55;
          y = -24;
          angle = (26 + Math.random() * 24) * (Math.PI / 180);
        } else {
          x = -24;
          y = Math.random() * ch * 0.55;
          angle = (18 + Math.random() * 26) * (Math.PI / 180);
        }
      } else {
        if (startFromTop) {
          x = cw * 0.45 + Math.random() * cw * 0.55;
          y = -24;
          angle = (130 + Math.random() * 24) * (Math.PI / 180);
        } else {
          x = cw + 24;
          y = Math.random() * ch * 0.5;
          angle = (138 + Math.random() * 24) * (Math.PI / 180);
        }
      }

      const diag = Math.hypot(cw, ch) + 260;
      const maxLife = diag / speed;

      shootingStars.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        length: 130 + Math.random() * 110,
        life: maxLife,
        maxLife,
        warm: Math.random() > 0.65,
      });
    };

    const drawFrame = (now: number) => {
      const dt = disableAnimations ? 0 : Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      elapsed += dt;

      ctx.clearRect(0, 0, cw, ch);

      // Faint deep-space orbital arcs & nebula accents (dark theme)
      if (!light) {
        const neb1 = ctx.createRadialGradient(
          cw * 0.18,
          ch * 0.24,
          10,
          cw * 0.18,
          ch * 0.24,
          Math.max(cw, ch) * 0.38
        );
        neb1.addColorStop(0, 'rgba(14, 116, 144, 0.08)');
        neb1.addColorStop(1, 'rgba(14, 116, 144, 0)');
        ctx.fillStyle = neb1;
        ctx.fillRect(0, 0, cw, ch);

        const neb2 = ctx.createRadialGradient(
          cw * 0.84,
          ch * 0.78,
          10,
          cw * 0.84,
          ch * 0.78,
          Math.max(cw, ch) * 0.34
        );
        neb2.addColorStop(0, 'rgba(234, 88, 12, 0.055)');
        neb2.addColorStop(1, 'rgba(234, 88, 12, 0)');
        ctx.fillStyle = neb2;
        ctx.fillRect(0, 0, cw, ch);

        // Subtle orbital horizon arc
        ctx.strokeStyle = 'rgba(148, 185, 225, 0.055)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(cw * 0.5, ch * 1.18, Math.max(cw, ch) * 0.78, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
      }

      // Optional grid with partial localized moving fisheye distortion (e.g. Light Menu)
      if (withGrid) {
        const lenses: GridLens[] = disableAnimations
          ? []
          : [
              {
                x: cw * (0.5 + 0.31 * Math.sin(elapsed * 0.42)),
                y: ch * (0.48 + 0.28 * Math.cos(elapsed * 0.35)),
                r: Math.min(200, Math.max(130, Math.min(cw, ch) * 0.25)),
                strength: 0.26,
              },
              {
                x: cw * (0.5 - 0.32 * Math.cos(elapsed * 0.31 + 1.1)),
                y: ch * (0.52 + 0.29 * Math.sin(elapsed * 0.47 + 0.7)),
                r: Math.min(175, Math.max(115, Math.min(cw, ch) * 0.21)),
                strength: 0.22,
              },
            ];

        ctx.strokeStyle = light
          ? 'rgba(15, 23, 42, 0.085)'
          : 'rgba(148, 185, 225, 0.08)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        const step = 44;
        const seg = 14;

        for (let gx = 0; gx < cw; gx += step) {
          const px = Math.floor(gx) + 0.5;
          const hit = lenses.some((l) => Math.abs(px - l.x) < l.r);
          if (!hit) {
            ctx.moveTo(px, 0);
            ctx.lineTo(px, ch);
          } else {
            const [sx, sy] = warpGridPoint(px, 0, lenses);
            ctx.moveTo(sx, sy);
            for (let y = seg; y < ch; y += seg) {
              const [wx, wy] = warpGridPoint(px, y, lenses);
              ctx.lineTo(wx, wy);
            }
            const [ex, ey] = warpGridPoint(px, ch, lenses);
            ctx.lineTo(ex, ey);
          }
        }

        for (let gy = 0; gy < ch; gy += step) {
          const py = Math.floor(gy) + 0.5;
          const hit = lenses.some((l) => Math.abs(py - l.y) < l.r);
          if (!hit) {
            ctx.moveTo(0, py);
            ctx.lineTo(cw, py);
          } else {
            const [sx, sy] = warpGridPoint(0, py, lenses);
            ctx.moveTo(sx, sy);
            for (let x = seg; x < cw; x += seg) {
              const [wx, wy] = warpGridPoint(x, py, lenses);
              ctx.lineTo(wx, wy);
            }
            const [ex, ey] = warpGridPoint(cw, py, lenses);
            ctx.lineTo(ex, ey);
          }
        }
        ctx.stroke();
      }

      // Twinkling distant space stars & glints
      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        const sx = s.xFrac * cw;
        const sy = s.yFrac * ch;
        const pulse = disableAnimations
          ? 1
          : 0.58 + 0.42 * Math.sin(elapsed * s.speed + s.phase);
        const alpha = s.baseAlpha * pulse * (light ? 0.55 : 1);

        if (light) {
          ctx.fillStyle = `rgba(30, 41, 59, ${alpha * 0.7})`;
        } else if (s.tint === 'orange') {
          ctx.fillStyle = `rgba(251, 146, 60, ${alpha})`;
        } else if (s.tint === 'cyan') {
          ctx.fillStyle = `rgba(125, 211, 252, ${alpha})`;
        } else {
          ctx.fillStyle = `rgba(241, 245, 249, ${alpha})`;
        }

        if (s.isCross) {
          const arm = s.radius * 3.2;
          ctx.fillRect(sx - arm, sy - 0.5, arm * 2, 1);
          ctx.fillRect(sx - 0.5, sy - arm, 1, arm * 2);
        } else {
          ctx.beginPath();
          ctx.arc(sx, sy, s.radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Shooting stars periodically crossing the whole screen
      if (!disableAnimations) {
        nextShootIn -= dt;
        if (nextShootIn <= 0) {
          spawnShootingStar();
          nextShootIn = 3.2 + Math.random() * 3.4;
        }

        for (let i = shootingStars.length - 1; i >= 0; i--) {
          const st = shootingStars[i];
          st.x += st.vx * dt;
          st.y += st.vy * dt;
          st.life -= dt;

          const spd = Math.hypot(st.vx, st.vy) || 1;
          const ux = st.vx / spd;
          const uy = st.vy / spd;
          const tailX = st.x - ux * st.length;
          const tailY = st.y - uy * st.length;

          const lifeRatio = Math.max(0, Math.min(1, st.life / st.maxLife));
          const fade = Math.sin(lifeRatio * Math.PI);
          const alpha = Math.max(0.15, fade) * (light ? 0.55 : 0.92);

          const grad = ctx.createLinearGradient(tailX, tailY, st.x, st.y);
          grad.addColorStop(0, 'rgba(255, 255, 255, 0)');
          grad.addColorStop(
            0.65,
            light
              ? `rgba(71, 85, 105, ${alpha * 0.45})`
              : st.warm
                ? `rgba(251, 146, 60, ${alpha * 0.45})`
                : `rgba(125, 211, 252, ${alpha * 0.45})`
          );
          grad.addColorStop(
            1,
            light
              ? `rgba(15, 23, 42, ${alpha})`
              : `rgba(255, 255, 255, ${alpha})`
          );

          ctx.strokeStyle = grad;
          ctx.lineWidth = 1.75;
          ctx.beginPath();
          ctx.moveTo(tailX, tailY);
          ctx.lineTo(st.x, st.y);
          ctx.stroke();

          ctx.fillStyle = light
            ? `rgba(15, 23, 42, ${alpha})`
            : `rgba(255, 255, 255, ${alpha})`;
          ctx.beginPath();
          ctx.arc(st.x, st.y, 1.9, 0, Math.PI * 2);
          ctx.fill();

          if (st.life <= 0) {
            shootingStars.splice(i, 1);
          }
        }
      }

      if (!disableAnimations) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    rafId = requestAnimationFrame(drawFrame);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [light, withGrid, disableAnimations]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
}
