"use client";

import React, { useEffect, useRef, useCallback } from "react";

const COBALT = [37, 99, 235] as const;
const COBALT_LIGHT = [96, 165, 250] as const;
const CYAN = [56, 189, 248] as const;
const SILVER = [226, 232, 240] as const;

const GRID_STEP = 48;
const BEAM_COUNT = 31;
const WAFER_COUNT = 6;
const PHOTON_SPEED = 0.0011;

interface Photon {
  ray: number;
  t: number;
  speed: number;
  brightness: number;
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

export function HeroOpticalCanvas({ className = "" }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mouse = useRef({ x: -1, y: -1, tx: -1, ty: -1 });
  const rafId = useRef<number>(0);
  const photons = useRef<Photon[]>([]);
  const reducedMotion = useRef(false);
  const dpr = useRef(1);
  const time = useRef(0);

  const initPhotons = useCallback(() => {
    const arr: Photon[] = [];
    for (let i = 0; i < 24; i++) {
      arr.push({
        ray: Math.floor(Math.random() * BEAM_COUNT),
        t: Math.random(),
        speed: PHOTON_SPEED * (0.65 + Math.random() * 0.85),
        brightness: 0.55 + Math.random() * 0.45,
      });
    }
    photons.current = arr;
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const mql = window.matchMedia("(prefers-reduced-motion: reduce)");
    reducedMotion.current = mql.matches;
    const motionHandler = (e: MediaQueryListEvent) => {
      reducedMotion.current = e.matches;
    };
    mql.addEventListener("change", motionHandler);

    dpr.current = Math.min(window.devicePixelRatio || 1, 2);
    const ctx = canvas.getContext("2d", { alpha: false })!;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      canvas.width = rect.width * dpr.current;
      canvas.height = rect.height * dpr.current;
    };
    resize();
    window.addEventListener("resize", resize);

    const onMove = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      mouse.current.tx = e.clientX - rect.left;
      mouse.current.ty = e.clientY - rect.top;
    };
    const onLeave = () => {
      mouse.current.tx = -1;
      mouse.current.ty = -1;
    };
    window.addEventListener("mousemove", onMove, { passive: true });
    canvas.addEventListener("mouseleave", onLeave);

    initPhotons();

    const draw = (ts: number) => {
      const dt = Math.min(48, Math.max(0, ts - time.current));
      time.current = ts;

      const w = canvas.width;
      const h = canvas.height;
      const d = dpr.current;
      const rw = w / d;
      const rh = h / d;

      const springF = reducedMotion.current ? 1 : Math.min(1, dt * 0.006);
      if (mouse.current.tx >= 0) {
        mouse.current.x = lerp(mouse.current.x, mouse.current.tx, springF);
        mouse.current.y = lerp(mouse.current.y, mouse.current.ty, springF);
      } else {
        mouse.current.x = lerp(mouse.current.x, rw * 0.68, springF * 0.25);
        mouse.current.y = lerp(mouse.current.y, rh * 0.42, springF * 0.25);
      }

      ctx.setTransform(d, 0, 0, d, 0, 0);

      // --- Deep Sapphire Atmospheric Sky Gradient ---
      const sky = ctx.createLinearGradient(0, 0, rw * 0.45, rh);
      sky.addColorStop(0, "#040814");
      sky.addColorStop(0.45, "#08142E");
      sky.addColorStop(0.82, "#0D1E47");
      sky.addColorStop(1, "#091532");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, rw, rh);

      const mx = mouse.current.x;
      const my = mouse.current.y;

      // --- Volumetric Cobalt & Cyan Atmospheric Blooms ---
      const bloom1 = ctx.createRadialGradient(
        rw * 0.74,
        rh * 0.42,
        10,
        rw * 0.74,
        rh * 0.42,
        Math.max(rw, rh) * 0.56
      );
      bloom1.addColorStop(0, "rgba(37, 99, 235, 0.34)");
      bloom1.addColorStop(0.45, "rgba(29, 78, 216, 0.14)");
      bloom1.addColorStop(1, "rgba(6, 11, 26, 0)");
      ctx.fillStyle = bloom1;
      ctx.fillRect(0, 0, rw, rh);

      const bloom2 = ctx.createRadialGradient(
        rw * 0.16,
        rh * 0.22,
        10,
        rw * 0.16,
        rh * 0.22,
        Math.max(rw, rh) * 0.42
      );
      bloom2.addColorStop(0, "rgba(56, 189, 248, 0.15)");
      bloom2.addColorStop(0.55, "rgba(37, 99, 235, 0.05)");
      bloom2.addColorStop(1, "rgba(6, 11, 26, 0)");
      ctx.fillStyle = bloom2;
      ctx.fillRect(0, 0, rw, rh);

      // --- Mouse-reactive radial spotlight (PayOnce .hx-spot motif) ---
      const spot = ctx.createRadialGradient(mx, my, 0, mx, my, 380);
      spot.addColorStop(0, "rgba(96, 165, 250, 0.16)");
      spot.addColorStop(0.5, "rgba(59, 130, 246, 0.05)");
      spot.addColorStop(1, "rgba(59, 130, 246, 0)");
      ctx.fillStyle = spot;
      ctx.fillRect(0, 0, rw, rh);

      // --- Architectural Hairline Grid ---
      ctx.strokeStyle = "rgba(148, 163, 184, 0.065)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0.5; x < rw; x += GRID_STEP) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, rh);
      }
      for (let y = 0.5; y < rh; y += GRID_STEP) {
        ctx.moveTo(0, y);
        ctx.lineTo(rw, y);
      }
      ctx.stroke();

      // Subtle crosshair accents at grid intersections near cursor
      const gx0 = Math.max(0, Math.floor((mx - 220) / GRID_STEP) * GRID_STEP);
      const gx1 = Math.min(rw, mx + 220);
      const gy0 = Math.max(0, Math.floor((my - 220) / GRID_STEP) * GRID_STEP);
      const gy1 = Math.min(rh, my + 220);
      for (let x = gx0; x <= gx1; x += GRID_STEP) {
        for (let y = gy0; y <= gy1; y += GRID_STEP) {
          const dist = Math.hypot(x - mx, y - my);
          if (dist < 210) {
            const a = (1 - dist / 210) * 0.45;
            ctx.fillStyle = `rgba(${COBALT_LIGHT[0]},${COBALT_LIGHT[1]},${COBALT_LIGHT[2]},${a})`;
            ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
          }
        }
      }

      // --- Optical Prism & 6 Wafer Layers ---
      const prismCx = rw * 0.72;
      const prismCy = rh * 0.48;
      const parallaxX = ((mx - rw * 0.5) / rw) * 14;
      const parallaxY = ((my - rh * 0.5) / rh) * 9;
      const px = prismCx + parallaxX;
      const py = prismCy + parallaxY;

      const prismW = Math.min(rw * 0.13, 130);
      const prismH = prismW * 1.55;

      // Subtle concentric orbital rings around the prism (PayOnce .po-hero__rings motif)
      for (const r of [prismW * 1.4, prismW * 2.15, prismW * 3.05]) {
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(147, 197, 253, 0.075)";
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      // 6 stacked wafer hairlines
      for (let i = 0; i < WAFER_COUNT; i++) {
        const wy = py - prismH / 2 + (prismH / (WAFER_COUNT - 1)) * i;
        const wHalf =
          prismW * (0.58 + 0.42 * Math.sin((i / (WAFER_COUNT - 1)) * Math.PI));
        ctx.beginPath();
        ctx.moveTo(px - wHalf, wy);
        ctx.lineTo(px + wHalf, wy);
        const pulse = reducedMotion.current
          ? 0.55
          : 0.4 + 0.2 * Math.sin(ts * 0.0012 + i * 0.8);
        ctx.strokeStyle = `rgba(${COBALT_LIGHT[0]},${COBALT_LIGHT[1]},${COBALT_LIGHT[2]},${pulse})`;
        ctx.lineWidth = 1.1;
        ctx.stroke();

        for (const side of [-1, 1]) {
          const dx = px + side * wHalf;
          ctx.beginPath();
          ctx.arc(dx, wy, 2, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${CYAN[0]},${CYAN[1]},${CYAN[2]},${pulse})`;
          ctx.fill();
        }
      }

      // Prism outer diamond
      ctx.beginPath();
      ctx.moveTo(px, py - prismH / 2 - 10);
      ctx.lineTo(px + prismW + 8, py);
      ctx.lineTo(px, py + prismH / 2 + 10);
      ctx.lineTo(px - prismW - 8, py);
      ctx.closePath();
      ctx.strokeStyle = "rgba(191, 219, 254, 0.18)";
      ctx.lineWidth = 0.9;
      ctx.stroke();

      // --- Incoming Volumetric Beam ---
      const beamStartX = rw * 0.04;
      const beamStartY = rh * 0.12;
      const grad = ctx.createLinearGradient(beamStartX, beamStartY, px, py);
      grad.addColorStop(0, "rgba(96, 165, 250, 0)");
      grad.addColorStop(0.35, "rgba(96, 165, 250, 0.28)");
      grad.addColorStop(0.8, "rgba(59, 130, 246, 0.55)");
      grad.addColorStop(1, "rgba(147, 197, 253, 0.78)");

      ctx.beginPath();
      ctx.moveTo(beamStartX, beamStartY);
      ctx.lineTo(px, py);
      ctx.strokeStyle = grad;
      ctx.lineWidth = 2.6;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(beamStartX, beamStartY);
      ctx.lineTo(px, py);
      ctx.strokeStyle = "rgba(96, 165, 250, 0.08)";
      ctx.lineWidth = 22;
      ctx.stroke();

      // --- 31 Refracted Dialect Rays ---
      const fanSpread = Math.PI * 0.68;
      const fanStart = -fanSpread / 2 - 0.1;
      const rayLen = Math.max(rw, rh) * 0.68;

      for (let i = 0; i < BEAM_COUNT; i++) {
        const angle = fanStart + (fanSpread / (BEAM_COUNT - 1)) * i;
        const rx = px + Math.cos(angle) * rayLen;
        const ry = py + Math.sin(angle) * rayLen;

        const isCyan = i % 5 === 0;
        const isCobalt = i % 3 !== 0;
        const c = isCyan ? CYAN : isCobalt ? COBALT_LIGHT : SILVER;
        const baseAlpha = isCyan ? 0.18 : isCobalt ? 0.15 : 0.08;

        const beamAngle = Math.atan2(ry - py, rx - px);
        const mouseAngle = Math.atan2(my - py, mx - px);
        let angleDiff = Math.abs(beamAngle - mouseAngle);
        if (angleDiff > Math.PI) angleDiff = 2 * Math.PI - angleDiff;
        const focus = Math.max(0, 1 - angleDiff / 0.45);
        const alpha = baseAlpha + focus * 0.24;

        const rGrad = ctx.createLinearGradient(px, py, rx, ry);
        rGrad.addColorStop(0, `rgba(${c[0]},${c[1]},${c[2]},${alpha * 1.6})`);
        rGrad.addColorStop(0.3, `rgba(${c[0]},${c[1]},${c[2]},${alpha})`);
        rGrad.addColorStop(1, `rgba(${c[0]},${c[1]},${c[2]},0)`);

        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(rx, ry);
        ctx.strokeStyle = rGrad;
        ctx.lineWidth = 0.7 + focus * 0.9;
        ctx.stroke();
      }

      // --- Luminous Photon Pulses along 31 Dialect Rays ---
      if (!reducedMotion.current) {
        for (const p of photons.current) {
          p.t += p.speed * dt;
          if (p.t > 1) {
            p.t = 0;
            p.ray = Math.floor(Math.random() * BEAM_COUNT);
            p.brightness = 0.55 + Math.random() * 0.45;
          }

          const angle = fanStart + (fanSpread / (BEAM_COUNT - 1)) * p.ray;
          const dist = p.t * rayLen;
          const fx = px + Math.cos(angle) * dist;
          const fy = py + Math.sin(angle) * dist;
          const fade = Math.sin(p.t * Math.PI) * p.brightness;

          if (fade > 0.05) {
            const pGrad = ctx.createRadialGradient(fx, fy, 0, fx, fy, 11);
            pGrad.addColorStop(0, `rgba(224, 242, 254, ${fade * 0.9})`);
            pGrad.addColorStop(0.4, `rgba(${COBALT_LIGHT[0]},${COBALT_LIGHT[1]},${COBALT_LIGHT[2]},${fade * 0.45})`);
            pGrad.addColorStop(1, "rgba(59, 130, 246, 0)");
            ctx.fillStyle = pGrad;
            ctx.beginPath();
            ctx.arc(fx, fy, 11, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      rafId.current = requestAnimationFrame(draw);
    };

    rafId.current = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(rafId.current);
      window.removeEventListener("resize", resize);
      window.removeEventListener("mousemove", onMove);
      canvas.removeEventListener("mouseleave", onLeave);
      mql.removeEventListener("change", motionHandler);
    };
  }, [initPhotons]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
    />
  );
}
