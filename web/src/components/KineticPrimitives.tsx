"use client";

import React, { useEffect, useRef, useState } from "react";
import { motion, useSpring, useTransform } from "framer-motion";

/* ============================================================================
 * 1. BlurText — Staggered word blur-to-crisp reveal
 * ========================================================================== */
interface BlurTextProps {
  text: string;
  className?: string;
  delayOffset?: number;
  stagger?: number;
}

export function BlurText({
  text,
  className = "",
  delayOffset = 0,
  stagger = 0.08,
}: BlurTextProps) {
  const words = text.split(" ");
  return (
    <span className={`inline-flex flex-wrap justify-center gap-x-[0.26em] ${className}`}>
      {words.map((word, idx) => (
        <motion.span
          key={`${word}-${idx}`}
          initial={{ opacity: 0, y: 18, filter: "blur(12px)" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          transition={{
            duration: 0.68,
            delay: delayOffset + idx * stagger,
            ease: [0.16, 1, 0.3, 1],
          }}
          className="inline-block"
        >
          {word}
        </motion.span>
      ))}
    </span>
  );
}

/* ============================================================================
 * 2. SpotlightCard — Cursor-tracking radial cobalt glow
 * ========================================================================== */
interface SpotlightCardProps {
  children: React.ReactNode;
  className?: string;
  spotlightColor?: string;
}

export function SpotlightCard({
  children,
  className = "",
  spotlightColor = "rgba(59, 130, 246, 0.16)",
}: SpotlightCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [opacity, setOpacity] = useState(0);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    setPos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
  };

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseEnter={() => setOpacity(1)}
      onMouseLeave={() => setOpacity(0)}
      className={`relative overflow-hidden rounded-2xl border border-white/[0.09] bg-[#0B101B] transition-colors duration-300 hover:border-white/[0.18] ${className}`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-px rounded-2xl transition-opacity duration-300"
        style={{
          opacity,
          background: `radial-gradient(520px circle at ${pos.x}px ${pos.y}px, ${spotlightColor}, transparent 65%)`,
        }}
      />
      <div className="relative z-10 h-full">{children}</div>
    </div>
  );
}

/* ============================================================================
 * 3. CountUp — Spring-interpolated tabular numeric readout
 * ========================================================================== */
interface CountUpProps {
  value: number;
  decimals?: number;
  suffix?: string;
  prefix?: string;
  className?: string;
}

export function CountUp({
  value,
  decimals = 0,
  suffix = "",
  prefix = "",
  className = "",
}: CountUpProps) {
  const spring = useSpring(value, { stiffness: 120, damping: 24, mass: 0.8 });
  const [display, setDisplay] = useState<string>(value.toFixed(decimals));

  useEffect(() => {
    spring.set(value);
  }, [spring, value]);

  useEffect(() => {
    const unsub = spring.on("change", (latest) => {
      setDisplay(latest.toFixed(decimals));
    });
    return () => unsub();
  }, [spring, decimals]);

  return (
    <span className={`pc-num ${className}`}>
      {prefix}
      {display}
      {suffix}
    </span>
  );
}

/* ============================================================================
 * 4. StarlightCanvas — Fine cobalt & starlight atmospheric particle drift
 * ========================================================================== */
export function StarlightCanvas({ className = "" }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let animId = 0;
    let w = 0;
    let h = 0;

    interface Star {
      x: number;
      y: number;
      r: number;
      vx: number;
      vy: number;
      alpha: number;
      phase: number;
      cobalt: boolean;
    }

    let stars: Star[] = [];

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const count = Math.min(72, Math.max(28, Math.floor((w * h) / 18000)));
      stars = Array.from({ length: count }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        r: Math.random() * 1.35 + 0.35,
        vx: (Math.random() - 0.5) * 0.14,
        vy: -Math.random() * 0.16 - 0.03,
        alpha: Math.random() * 0.55 + 0.18,
        phase: Math.random() * Math.PI * 2,
        cobalt: Math.random() < 0.42,
      }));
    };

    resize();
    window.addEventListener("resize", resize);

    let tick = 0;
    const render = () => {
      tick += 0.015;
      ctx.clearRect(0, 0, w, h);

      for (const s of stars) {
        if (!prefersReduced) {
          s.x += s.vx;
          s.y += s.vy;
          if (s.y < -4) s.y = h + 4;
          if (s.x < -4) s.x = w + 4;
          if (s.x > w + 4) s.x = -4;
        }

        const twinkle = 0.65 + 0.35 * Math.sin(tick * 1.4 + s.phase);
        const a = s.alpha * twinkle;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fillStyle = s.cobalt
          ? `rgba(96, 165, 250, ${a.toFixed(3)})`
          : `rgba(241, 245, 249, ${a.toFixed(3)})`;
        ctx.fill();
      }

      if (!prefersReduced) {
        animId = window.requestAnimationFrame(render);
      }
    };

    render();

    return () => {
      window.removeEventListener("resize", resize);
      if (animId) window.cancelAnimationFrame(animId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
    />
  );
}

/* ============================================================================
 * 5. RadialArcGauge — Animated semicircle instrument gauge
 * ========================================================================== */
interface RadialArcGaugeProps {
  value: number; // 0..100
  sheared: boolean;
  label: string;
  sublabel: string;
}

export function RadialArcGauge({
  value,
  sheared,
  label,
  sublabel,
}: RadialArcGaugeProps) {
  const r = 68;
  const cx = 92;
  const cy = 84;
  // Semicircle circumference (pi * r)
  const semiCirc = Math.PI * r;
  const clamped = Math.max(0, Math.min(100, value));
  const targetOffset = semiCirc * (1 - clamped / 100);

  const springVal = useSpring(clamped, { stiffness: 90, damping: 20 });
  const displayNum = useTransform(springVal, (v) => `${v.toFixed(1)}%`);
  const [textVal, setTextVal] = useState(`${clamped.toFixed(1)}%`);

  useEffect(() => {
    springVal.set(clamped);
  }, [springVal, clamped]);

  useEffect(() => {
    const unsub = displayNum.on("change", (v) => setTextVal(v));
    return () => unsub();
  }, [displayNum]);

  return (
    <div className="flex flex-col items-center">
      <div className="relative w-[184px] h-[106px]">
        <svg
          viewBox="0 0 184 106"
          className="w-full h-full overflow-visible"
          role="img"
          aria-label={`${label}: ${clamped.toFixed(1)}%`}
        >
          <defs>
            <linearGradient id="pcGaugeCobalt" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#3B82F6" />
              <stop offset="100%" stopColor="#10B981" />
            </linearGradient>
            <linearGradient id="pcGaugeShear" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#EF4444" />
              <stop offset="100%" stopColor="#F59E0B" />
            </linearGradient>
          </defs>
          {/* Background track arc */}
          <path
            d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
            fill="none"
            stroke="rgba(255,255,255,0.09)"
            strokeWidth="12"
            strokeLinecap="round"
          />
          {/* Animated value arc */}
          <motion.path
            d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
            fill="none"
            stroke={sheared ? "url(#pcGaugeShear)" : "url(#pcGaugeCobalt)"}
            strokeWidth="12"
            strokeLinecap="round"
            strokeDasharray={semiCirc}
            initial={{ strokeDashoffset: semiCirc }}
            animate={{ strokeDashoffset: targetOffset }}
            transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
            style={{
              filter: sheared
                ? "drop-shadow(0 0 10px rgba(239,68,68,0.45))"
                : "drop-shadow(0 0 12px rgba(59,130,246,0.5))",
            }}
          />
        </svg>

        <div className="absolute inset-x-0 bottom-2 text-center">
          <div className="font-sans text-[28px] font-bold tracking-tight text-white pc-num leading-none">
            {textVal}
          </div>
          <div
            className={`mt-1 font-mono text-[10px] font-semibold uppercase tracking-wider ${
              sheared ? "text-[#F87171]" : "text-[#34D399]"
            }`}
          >
            {label}
          </div>
        </div>
      </div>
      <div
        className={`mt-1 font-mono text-[10.5px] text-center pc-num ${
          sheared ? "text-[#FCA5A5] font-semibold" : "text-[#94A3B8]"
        }`}
      >
        {sublabel}
      </div>
    </div>
  );
}
