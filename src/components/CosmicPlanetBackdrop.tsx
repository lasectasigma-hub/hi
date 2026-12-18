import { useEffect, useRef } from 'react';

interface CosmicPlanetBackdropProps {
  light?: boolean;
  disableAnimations?: boolean;
  parallaxOffset?: number;
}

interface BgStar {
  xFrac: number;
  yFrac: number;
  r: number;
  alpha: number;
  phase: number;
  speed: number;
  cross: boolean;
  tint: 'white' | 'cyan' | 'amber';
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

interface LandPatch {
  lon: number; // 0..2PI
  lat: number; // -0.75..0.75
  rx: number;
  ry: number;
  rot: number;
  color: string;
}

interface CityLight {
  lon: number;
  lat: number;
  size: number;
}

function buildStars(count: number): BgStar[] {
  const arr: BgStar[] = [];
  for (let i = 0; i < count; i++) {
    const s1 = (i * 0.61803398875) % 1;
    const s2 = (i * 0.38196601125 + 0.23) % 1;
    const roll = i % 13;
    arr.push({
      xFrac: (s1 + (i % 7) * 0.017) % 1,
      yFrac: (s2 + (i % 5) * 0.021) % 1,
      r: i % 9 === 0 ? 1.8 : i % 3 === 0 ? 1.15 : 0.72,
      alpha: i % 4 === 0 ? 0.78 : 0.32 + (i % 5) * 0.09,
      phase: i * 1.43,
      speed: 0.9 + (i % 6) * 0.32,
      cross: i % 16 === 0,
      tint: roll === 0 ? 'amber' : roll <= 4 ? 'cyan' : 'white',
    });
  }
  return arr;
}

const LAND_PATCHES: LandPatch[] = [
  { lon: 0.2, lat: -0.25, rx: 0.42, ry: 0.26, rot: 0.3, color: '#1b6e58' },
  { lon: 0.55, lat: -0.1, rx: 0.34, ry: 0.3, rot: -0.4, color: '#2b8a64' },
  { lon: 0.85, lat: 0.22, rx: 0.4, ry: 0.22, rot: 0.2, color: '#1f7a62' },
  { lon: 1.45, lat: -0.35, rx: 0.48, ry: 0.24, rot: -0.2, color: '#2c8c5e' },
  { lon: 1.9, lat: 0.05, rx: 0.36, ry: 0.34, rot: 0.5, color: '#206b5c' },
  { lon: 2.35, lat: 0.38, rx: 0.38, ry: 0.2, rot: -0.15, color: '#399e6b' },
  { lon: 2.9, lat: -0.18, rx: 0.44, ry: 0.28, rot: 0.25, color: '#247f63' },
  { lon: 3.4, lat: 0.16, rx: 0.35, ry: 0.25, rot: -0.35, color: '#1a6658' },
  { lon: 3.95, lat: -0.42, rx: 0.46, ry: 0.2, rot: 0.12, color: '#2e8e62' },
  { lon: 4.5, lat: 0.02, rx: 0.38, ry: 0.32, rot: -0.25, color: '#22755c' },
  { lon: 5.1, lat: -0.14, rx: 0.44, ry: 0.26, rot: 0.4, color: '#2d9369' },
  { lon: 5.65, lat: 0.3, rx: 0.36, ry: 0.22, rot: -0.3, color: '#1d6c56' },
];

const CITY_LIGHTS: CityLight[] = [
  { lon: 0.35, lat: -0.18, size: 2.1 },
  { lon: 0.62, lat: -0.05, size: 1.6 },
  { lon: 1.5, lat: -0.28, size: 2.2 },
  { lon: 1.85, lat: 0.12, size: 1.8 },
  { lon: 2.25, lat: 0.32, size: 1.5 },
  { lon: 2.95, lat: -0.12, size: 2.0 },
  { lon: 3.45, lat: 0.18, size: 1.7 },
  { lon: 4.55, lat: 0.05, size: 2.1 },
  { lon: 5.15, lat: -0.1, size: 1.9 },
  { lon: 5.7, lat: 0.25, size: 1.6 },
];

export function CosmicPlanetBackdrop({
  light = false,
  disableAnimations = false,
  parallaxOffset = 0,
}: CosmicPlanetBackdropProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const parallaxRef = useRef(parallaxOffset);
  parallaxRef.current = parallaxOffset;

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

    const stars = buildStars(92);
    const shootingStars: ShootingStar[] = [];
    let nextShootIn = 0.65;
    let elapsed = 0;
    let smoothParallax = parallaxRef.current;
    let lastTime = performance.now();
    let rafId = 0;

    const spawnShootingStar = () => {
      if (cw < 40 || ch < 40) return;
      const fromTop = Math.random() > 0.3;
      const goRight = Math.random() > 0.35;
      const speed = Math.max(cw, ch) * (0.7 + Math.random() * 0.45);
      let x = 0;
      let y = 0;
      let angle = 0;

      if (goRight) {
        if (fromTop) {
          x = Math.random() * cw * 0.65;
          y = -20;
          angle = (22 + Math.random() * 24) * (Math.PI / 180);
        } else {
          x = -20;
          y = Math.random() * ch * 0.55;
          angle = (16 + Math.random() * 22) * (Math.PI / 180);
        }
      } else {
        if (fromTop) {
          x = cw * 0.35 + Math.random() * cw * 0.65;
          y = -20;
          angle = (132 + Math.random() * 24) * (Math.PI / 180);
        } else {
          x = cw + 20;
          y = Math.random() * ch * 0.55;
          angle = (140 + Math.random() * 24) * (Math.PI / 180);
        }
      }

      const maxLife = (Math.hypot(cw, ch) + 220) / speed;
      shootingStars.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        length: 130 + Math.random() * 120,
        life: maxLife,
        maxLife,
        warm: Math.random() > 0.55,
      });
    };

    const draw = (now: number) => {
      const dt = disableAnimations ? 0 : Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      elapsed += dt;
      smoothParallax += (parallaxRef.current - smoothParallax) * Math.min(1, dt * 7 + 0.12);

      ctx.clearRect(0, 0, cw, ch);

      // Nebula washes
      if (!light) {
        const neb1 = ctx.createRadialGradient(cw * 0.16, ch * 0.25, 10, cw * 0.16, ch * 0.25, cw * 0.45);
        neb1.addColorStop(0, 'rgba(14, 116, 144, 0.13)');
        neb1.addColorStop(1, 'rgba(14, 116, 144, 0)');
        ctx.fillStyle = neb1;
        ctx.fillRect(0, 0, cw, ch);

        const neb2 = ctx.createRadialGradient(cw * 0.85, ch * 0.82, 10, cw * 0.85, ch * 0.82, cw * 0.42);
        neb2.addColorStop(0, 'rgba(234, 88, 12, 0.09)');
        neb2.addColorStop(1, 'rgba(234, 88, 12, 0)');
        ctx.fillStyle = neb2;
        ctx.fillRect(0, 0, cw, ch);
      }

      // Deep space stars
      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        const sx = ((s.xFrac * cw - smoothParallax * 0.12) % cw + cw) % cw;
        const sy = s.yFrac * ch;
        const pulse = disableAnimations ? 1 : 0.56 + 0.44 * Math.sin(elapsed * s.speed + s.phase);
        const alpha = s.alpha * pulse * (light ? 0.55 : 1);

        if (light) {
          ctx.fillStyle = `rgba(30, 41, 59, ${alpha * 0.65})`;
        } else if (s.tint === 'amber') {
          ctx.fillStyle = `rgba(251, 146, 60, ${alpha})`;
        } else if (s.tint === 'cyan') {
          ctx.fillStyle = `rgba(125, 211, 252, ${alpha})`;
        } else {
          ctx.fillStyle = `rgba(241, 245, 249, ${alpha})`;
        }

        if (s.cross) {
          const arm = s.r * 3.1;
          ctx.fillRect(sx - arm, sy - 0.5, arm * 2, 1);
          ctx.fillRect(sx - 0.5, sy - arm, 1, arm * 2);
        } else {
          ctx.beginPath();
          ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Shooting stars (behind planet)
      if (!disableAnimations) {
        nextShootIn -= dt;
        if (nextShootIn <= 0) {
          spawnShootingStar();
          nextShootIn = 1.6 + Math.random() * 2.1;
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

          const ratio = Math.max(0, Math.min(1, st.life / st.maxLife));
          const fade = Math.sin(ratio * Math.PI);
          const alpha = Math.max(0.18, fade) * (light ? 0.58 : 0.95);

          const grad = ctx.createLinearGradient(tailX, tailY, st.x, st.y);
          grad.addColorStop(0, 'rgba(255,255,255,0)');
          grad.addColorStop(
            0.62,
            light
              ? `rgba(71, 85, 105, ${alpha * 0.45})`
              : st.warm
                ? `rgba(251, 146, 60, ${alpha * 0.55})`
                : `rgba(56, 189, 248, ${alpha * 0.55})`
          );
          grad.addColorStop(1, light ? `rgba(15,23,42,${alpha})` : `rgba(255,255,255,${alpha})`);

          ctx.strokeStyle = grad;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(tailX, tailY);
          ctx.lineTo(st.x, st.y);
          ctx.stroke();

          ctx.fillStyle = light ? `rgba(15,23,42,${alpha})` : `rgba(255,255,255,${alpha})`;
          ctx.beginPath();
          ctx.arc(st.x, st.y, 2.2, 0, Math.PI * 2);
          ctx.fill();

          if (st.life <= 0) shootingStars.splice(i, 1);
        }
      }

      // Payback-inspired central-top glowing rotating Planet
      if (cw >= 20 && ch >= 20) {
      const px = cw * 0.48 - smoothParallax * 0.28;
      const py = ch * 0.43;
      const pr = Math.max(20, Math.min(cw * 0.42, ch * 0.42, 310));

      // Outer atmospheric halo
      const halo = ctx.createRadialGradient(px, py, pr * 0.85, px, py, pr * 1.38);
      if (light) {
        halo.addColorStop(0, 'rgba(14, 116, 144, 0.2)');
        halo.addColorStop(1, 'rgba(14, 116, 144, 0)');
      } else {
        halo.addColorStop(0, 'rgba(56, 189, 248, 0.34)');
        halo.addColorStop(0.45, 'rgba(14, 116, 144, 0.14)');
        halo.addColorStop(1, 'rgba(2, 6, 23, 0)');
      }
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(px, py, pr * 1.38, 0, Math.PI * 2);
      ctx.fill();

      // Back half of subtle orbital ring
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(-0.28);
      ctx.strokeStyle = light ? 'rgba(15, 23, 42, 0.16)' : 'rgba(125, 211, 252, 0.2)';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.ellipse(0, 0, pr * 1.44, pr * 0.34, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Planet Sphere Body
      ctx.save();
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.clip();

      // Base oceanic gradient illuminated from upper-left
      const oceanGrad = ctx.createRadialGradient(
        px - pr * 0.38,
        py - pr * 0.35,
        pr * 0.08,
        px + pr * 0.15,
        py + pr * 0.15,
        pr * 1.25
      );
      if (light) {
        oceanGrad.addColorStop(0, '#38bdf8');
        oceanGrad.addColorStop(0.55, '#0c4a6e');
        oceanGrad.addColorStop(1, '#082f49');
      } else {
        oceanGrad.addColorStop(0, '#1e6b9c');
        oceanGrad.addColorStop(0.42, '#0b355c');
        oceanGrad.addColorStop(0.82, '#051428');
        oceanGrad.addColorStop(1, '#020611');
      }
      ctx.fillStyle = oceanGrad;
      ctx.fillRect(px - pr, py - pr, pr * 2, pr * 2);

      // Rotating continents / tectonic bands
      const rotAngle = elapsed * 0.11;
      for (let i = 0; i < LAND_PATCHES.length; i++) {
        const lp = LAND_PATCHES[i];
        const lon = (lp.lon + rotAngle) % (Math.PI * 2);
        const relLon = lon - Math.PI; // -PI..PI, visible front is -PI/2..PI/2
        if (Math.abs(relLon) > Math.PI * 0.56) continue;

        const cosLat = Math.cos(lp.lat);
        const xProj = Math.sin(relLon) * cosLat * pr;
        const yProj = Math.sin(lp.lat) * pr;
        const foreshorten = Math.max(0.12, Math.cos(relLon));

        ctx.save();
        ctx.translate(px + xProj, py + yProj);
        ctx.rotate(lp.rot);
        ctx.scale(foreshorten, 1);
        ctx.globalAlpha = 0.58 * Math.min(1, foreshorten * 1.4);
        ctx.fillStyle = lp.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, lp.rx * pr, lp.ry * pr, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.globalAlpha = 1;

      // Subtle cloud wisps moving slightly faster
      const cloudRot = elapsed * 0.16;
      ctx.fillStyle = 'rgba(224, 242, 254, 0.16)';
      for (let c = 0; c < 6; c++) {
        const cLon = ((c * 1.08 + cloudRot) % (Math.PI * 2)) - Math.PI;
        if (Math.abs(cLon) >= Math.PI * 0.49) continue;
        const cy = (Math.sin(c * 2.1) * 0.52) * pr;
        const cx = Math.sin(cLon) * pr * 0.85;
        const f = Math.max(0.05, Math.cos(cLon));
        const rx = Math.max(0.5, pr * 0.34 * f);
        const ry = Math.max(0.5, pr * 0.065);
        ctx.beginPath();
        ctx.ellipse(px + cx, py + cy, rx, ry, -0.15, 0, Math.PI * 2);
        ctx.fill();
      }

      // Dramatic shadow terminator (dark right / bottom hemisphere like Payback 2)
      const shadowGrad = ctx.createRadialGradient(
        px - pr * 0.44,
        py - pr * 0.38,
        pr * 0.25,
        px - pr * 0.12,
        py - pr * 0.08,
        pr * 1.15
      );
      shadowGrad.addColorStop(0, 'rgba(2, 6, 17, 0)');
      shadowGrad.addColorStop(0.55, 'rgba(2, 6, 17, 0.25)');
      shadowGrad.addColorStop(0.84, 'rgba(2, 6, 17, 0.78)');
      shadowGrad.addColorStop(1, 'rgba(1, 3, 10, 0.94)');
      ctx.fillStyle = shadowGrad;
      ctx.fillRect(px - pr, py - pr, pr * 2, pr * 2);

      // Glowing city/orbital nodes on the night hemisphere
      for (let i = 0; i < CITY_LIGHTS.length; i++) {
        const cl = CITY_LIGHTS[i];
        const lon = ((cl.lon + rotAngle) % (Math.PI * 2)) - Math.PI;
        if (lon < -0.1 || lon > Math.PI * 0.48) continue;
        const cx = Math.sin(lon) * Math.cos(cl.lat) * pr;
        const cy = Math.sin(cl.lat) * pr;
        const nightFactor = Math.min(1, (lon + 0.1) * 1.2);
        ctx.fillStyle = `rgba(251, 146, 60, ${0.65 * nightFactor})`;
        ctx.beginPath();
        ctx.arc(px + cx, py + cy, cl.size, 0, Math.PI * 2);
        ctx.fill();
      }

      // Atmospheric inner limb glow
      const rim = ctx.createRadialGradient(px, py, pr * 0.86, px, py, pr);
      rim.addColorStop(0, 'rgba(56, 189, 248, 0)');
      rim.addColorStop(0.85, 'rgba(56, 189, 248, 0.16)');
      rim.addColorStop(1, 'rgba(186, 230, 253, 0.58)');
      ctx.fillStyle = rim;
      ctx.fillRect(px - pr, py - pr, pr * 2, pr * 2);

      ctx.restore();

      // Front half of orbital ring + moving orbital satellite dot
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(-0.28);
      ctx.strokeStyle = light ? 'rgba(15, 23, 42, 0.25)' : 'rgba(249, 115, 22, 0.38)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(0, 0, pr * 1.44, pr * 0.34, 0, 0, Math.PI);
      ctx.stroke();

      const satA = (elapsed * 0.45) % (Math.PI * 2);
      if (Math.sin(satA) >= 0) {
        const sx = Math.cos(satA) * pr * 1.44;
        const sy = Math.sin(satA) * pr * 0.34;
        ctx.fillStyle = '#fb923c';
        ctx.beginPath();
        ctx.arc(sx, sy, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      }

      if (!disableAnimations) {
        rafId = requestAnimationFrame(draw);
      }
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [light, disableAnimations]);

  return (
    <>
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full"
      />
      {/* Subtle Payback-style horizontal atmospheric scanline texture */}
      {!light && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.14]"
          style={{
            backgroundImage:
              'repeating-linear-gradient(to bottom, rgba(0,0,0,0) 0px, rgba(0,0,0,0) 3px, rgba(2,6,14,0.75) 3px, rgba(2,6,14,0.75) 5px)',
          }}
        />
      )}
    </>
  );
}
