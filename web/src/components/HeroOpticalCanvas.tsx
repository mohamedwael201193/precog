"use client";

import React, { useEffect, useRef, useCallback } from "react";

const COBALT = [29, 78, 216] as const;
const COBALT_LIGHT = [59, 130, 246] as const;
const SILVER = [228, 228, 231] as const;
const BG = "#09090B";

const DOT_SPACING = 28;
const DOT_BASE_R = 0.45;
const DOT_GLOW_R = 180;
const BEAM_COUNT = 31;
const WAFER_COUNT = 6;
const PHOTON_SPEED = 0.0012;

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
    for (let i = 0; i < 18; i++) {
      arr.push({
        ray: Math.floor(Math.random() * BEAM_COUNT),
        t: Math.random(),
        speed: PHOTON_SPEED * (0.6 + Math.random() * 0.8),
        brightness: 0.5 + Math.random() * 0.5,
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
    canvas.addEventListener("mousemove", onMove);
    canvas.addEventListener("mouseleave", onLeave);

    initPhotons();

    const draw = (ts: number) => {
      const dt = ts - time.current;
      time.current = ts;

      const w = canvas.width;
      const h = canvas.height;
      const d = dpr.current;
      const rw = w / d;
      const rh = h / d;

      // Spring lerp mouse
      const springF = reducedMotion.current ? 1 : Math.min(1, dt * 0.006);
      if (mouse.current.tx >= 0) {
        mouse.current.x = lerp(mouse.current.x, mouse.current.tx, springF);
        mouse.current.y = lerp(mouse.current.y, mouse.current.ty, springF);
      } else {
        mouse.current.x = lerp(mouse.current.x, rw * 0.4, springF * 0.3);
        mouse.current.y = lerp(mouse.current.y, rh * 0.5, springF * 0.3);
      }

      ctx.setTransform(d, 0, 0, d, 0, 0);

      // Background
      ctx.fillStyle = BG;
      ctx.fillRect(0, 0, rw, rh);

      const mx = mouse.current.x;
      const my = mouse.current.y;

      // --- Micro-dot grid ---
      const startX = DOT_SPACING / 2;
      const startY = DOT_SPACING / 2;
      for (let x = startX; x < rw; x += DOT_SPACING) {
        for (let y = startY; y < rh; y += DOT_SPACING) {
          const dx = x - mx;
          const dy = y - my;
          const dist = Math.sqrt(dx * dx + dy * dy);
          const glow = Math.max(0, 1 - dist / DOT_GLOW_R);
          const alpha = 0.08 + glow * 0.35;
          const r = DOT_BASE_R + glow * 0.6;
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${SILVER[0]},${SILVER[1]},${SILVER[2]},${alpha})`;
          ctx.fill();
        }
      }

      // --- Prism + Wafer structure (right side) ---
      const prismCx = rw * 0.72;
      const prismCy = rh * 0.48;
      const parallaxX = ((mx - rw * 0.5) / rw) * 12;
      const parallaxY = ((my - rh * 0.5) / rh) * 8;
      const px = prismCx + parallaxX;
      const py = prismCy + parallaxY;

      // Isometric hexagonal prism outline
      const prismW = Math.min(rw * 0.12, 120);
      const prismH = prismW * 1.6;

      // 6 stacked wafer lines
      for (let i = 0; i < WAFER_COUNT; i++) {
        const wy = py - prismH / 2 + (prismH / (WAFER_COUNT - 1)) * i;
        const wHalf = prismW * (0.6 + 0.4 * Math.sin((i / (WAFER_COUNT - 1)) * Math.PI));
        ctx.beginPath();
        ctx.moveTo(px - wHalf, wy);
        ctx.lineTo(px + wHalf, wy);
        const pulse = reducedMotion.current ? 0.5 : 0.35 + 0.15 * Math.sin(ts * 0.001 + i * 0.8);
        ctx.strokeStyle = `rgba(${COBALT[0]},${COBALT[1]},${COBALT[2]},${pulse})`;
        ctx.lineWidth = 1;
        ctx.stroke();

        // Wafer diamond accents at ends
        for (const side of [-1, 1]) {
          const dx = px + side * wHalf;
          ctx.beginPath();
          ctx.arc(dx, wy, 1.8, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${COBALT_LIGHT[0]},${COBALT_LIGHT[1]},${COBALT_LIGHT[2]},${pulse})`;
          ctx.fill();
        }
      }

      // Prism outer diamond (isometric)
      ctx.beginPath();
      ctx.moveTo(px, py - prismH / 2 - 8);
      ctx.lineTo(px + prismW + 6, py);
      ctx.lineTo(px, py + prismH / 2 + 8);
      ctx.lineTo(px - prismW - 6, py);
      ctx.closePath();
      ctx.strokeStyle = `rgba(${SILVER[0]},${SILVER[1]},${SILVER[2]},0.12)`;
      ctx.lineWidth = 0.8;
      ctx.stroke();

      // --- Incoming volumetric beam (from upper-left toward prism) ---
      const beamStartX = rw * 0.1;
      const beamStartY = rh * 0.15;
      const beamWidth = 3.5;

      const grad = ctx.createLinearGradient(beamStartX, beamStartY, px, py);
      grad.addColorStop(0, `rgba(${COBALT_LIGHT[0]},${COBALT_LIGHT[1]},${COBALT_LIGHT[2]},0.0)`);
      grad.addColorStop(0.3, `rgba(${COBALT_LIGHT[0]},${COBALT_LIGHT[1]},${COBALT_LIGHT[2]},0.25)`);
      grad.addColorStop(0.8, `rgba(${COBALT[0]},${COBALT[1]},${COBALT[2]},0.45)`);
      grad.addColorStop(1, `rgba(${COBALT[0]},${COBALT[1]},${COBALT[2]},0.6)`);

      ctx.beginPath();
      ctx.moveTo(beamStartX, beamStartY);
      ctx.lineTo(px, py);
      ctx.strokeStyle = grad;
      ctx.lineWidth = beamWidth;
      ctx.stroke();

      // Soft glow halo around beam
      ctx.beginPath();
      ctx.moveTo(beamStartX, beamStartY);
      ctx.lineTo(px, py);
      ctx.strokeStyle = `rgba(${COBALT_LIGHT[0]},${COBALT_LIGHT[1]},${COBALT_LIGHT[2]},0.06)`;
      ctx.lineWidth = 18;
      ctx.stroke();

      // --- 31 refracted dialect rays fanning out from prism ---
      const fanSpread = Math.PI * 0.65;
      const fanStart = -fanSpread / 2 - 0.1;
      const rayLen = Math.max(rw, rh) * 0.65;

      for (let i = 0; i < BEAM_COUNT; i++) {
        const angle = fanStart + (fanSpread / (BEAM_COUNT - 1)) * i;
        const rx = px + Math.cos(angle) * rayLen;
        const ry = py + Math.sin(angle) * rayLen;

        const isCobalt = i % 3 !== 0;
        const c = isCobalt ? COBALT_LIGHT : SILVER;
        const baseAlpha = isCobalt ? 0.14 : 0.08;

        // Mouse-reactive beam focus
        const beamAngle = Math.atan2(ry - py, rx - px);
        const mouseAngle = Math.atan2(my - py, mx - px);
        let angleDiff = Math.abs(beamAngle - mouseAngle);
        if (angleDiff > Math.PI) angleDiff = 2 * Math.PI - angleDiff;
        const focus = Math.max(0, 1 - angleDiff / 0.5);
        const alpha = baseAlpha + focus * 0.18;

        const rGrad = ctx.createLinearGradient(px, py, rx, ry);
        rGrad.addColorStop(0, `rgba(${c[0]},${c[1]},${c[2]},${alpha * 1.5})`);
        rGrad.addColorStop(0.3, `rgba(${c[0]},${c[1]},${c[2]},${alpha})`);
        rGrad.addColorStop(1, `rgba(${c[0]},${c[1]},${c[2]},0.0)`);

        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(rx, ry);
        ctx.strokeStyle = rGrad;
        ctx.lineWidth = 0.6 + focus * 0.8;
        ctx.stroke();
      }

      // --- Animated photon pulses along rays ---
      if (!reducedMotion.current) {
        for (const p of photons.current) {
          p.t += p.speed * dt;
          if (p.t > 1) {
            p.t = 0;
            p.ray = Math.floor(Math.random() * BEAM_COUNT);
            p.brightness = 0.5 + Math.random() * 0.5;
          }

          const angle = fanStart + (fanSpread / (BEAM_COUNT - 1)) * p.ray;
          const dist = p.t * rayLen;
          const ppx = px + Math.cos(angle) * dist;
          const ppy = py + Math.sin(angle) * dist;

          const fade = p.t < 0.1 ? p.t / 0.1 : p.t > 0.7 ? (1 - p.t) / 0.3 : 1;
          const a = fade * p.brightness * 0.7;

          const grd = ctx.createRadialGradient(ppx, ppy, 0, ppx, ppy, 4);
          grd.addColorStop(0, `rgba(${COBALT_LIGHT[0]},${COBALT_LIGHT[1]},${COBALT_LIGHT[2]},${a})`);
          grd.addColorStop(1, `rgba(${COBALT_LIGHT[0]},${COBALT_LIGHT[1]},${COBALT_LIGHT[2]},0)`);
          ctx.beginPath();
          ctx.arc(ppx, ppy, 4, 0, Math.PI * 2);
          ctx.fillStyle = grd;
          ctx.fill();
        }

        // Photons along the incoming beam
        const beamPhase = (ts * 0.0003) % 1;
        for (let i = 0; i < 3; i++) {
          const bt = (beamPhase + i * 0.33) % 1;
          const bx = lerp(beamStartX, px, bt);
          const by = lerp(beamStartY, py, bt);
          const fade = bt < 0.1 ? bt / 0.1 : bt > 0.8 ? (1 - bt) / 0.2 : 1;

          const grd = ctx.createRadialGradient(bx, by, 0, bx, by, 5);
          grd.addColorStop(0, `rgba(${COBALT_LIGHT[0]},${COBALT_LIGHT[1]},${COBALT_LIGHT[2]},${fade * 0.5})`);
          grd.addColorStop(1, `rgba(${COBALT_LIGHT[0]},${COBALT_LIGHT[1]},${COBALT_LIGHT[2]},0)`);
          ctx.beginPath();
          ctx.arc(bx, by, 5, 0, Math.PI * 2);
          ctx.fillStyle = grd;
          ctx.fill();
        }
      }

      // --- Prism center glow ---
      const cGrad = ctx.createRadialGradient(px, py, 0, px, py, prismW * 0.8);
      cGrad.addColorStop(0, `rgba(${COBALT[0]},${COBALT[1]},${COBALT[2]},0.12)`);
      cGrad.addColorStop(0.5, `rgba(${COBALT[0]},${COBALT[1]},${COBALT[2]},0.04)`);
      cGrad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.beginPath();
      ctx.arc(px, py, prismW * 0.8, 0, Math.PI * 2);
      ctx.fillStyle = cGrad;
      ctx.fill();

      // --- Left side fade for text clarity ---
      const textFade = ctx.createLinearGradient(0, 0, rw * 0.45, 0);
      textFade.addColorStop(0, "rgba(9,9,11,0.7)");
      textFade.addColorStop(0.6, "rgba(9,9,11,0.3)");
      textFade.addColorStop(1, "rgba(9,9,11,0)");
      ctx.fillStyle = textFade;
      ctx.fillRect(0, 0, rw * 0.45, rh);

      rafId.current = requestAnimationFrame(draw);
    };

    rafId.current = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(rafId.current);
      window.removeEventListener("resize", resize);
      canvas.removeEventListener("mousemove", onMove);
      canvas.removeEventListener("mouseleave", onLeave);
      mql.removeEventListener("change", motionHandler);
    };
  }, [initPhotons]);

  return (
    <canvas
      ref={canvasRef}
      className={`absolute inset-0 h-full w-full ${className}`}
      aria-hidden="true"
      style={{ background: BG }}
    />
  );
}
