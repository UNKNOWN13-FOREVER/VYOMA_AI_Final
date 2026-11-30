import React, { useEffect, useRef } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { VoiceState } from "@/types";
import { cn } from "@/utils/cn";

interface VyomaOrbProps {
  state: VoiceState;
  audioLevel?: number;
  size?: "sm" | "md" | "lg" | "hero";
  onClick?: () => void;
  ariaLabel?: string;
}

const SIZE_MAP = {
  sm: 72,
  md: 136,
  lg: 210,
  hero: 256,
};

const STATE_PALETTE: Record<
  VoiceState,
  { primary: string; secondary: string; ring: string; glow: string }
> = {
  IDLE: {
    primary: "#8B5CF6",
    secondary: "#38BDF8",
    ring: "rgba(167, 139, 250, 0.35)",
    glow: "rgba(139, 92, 246, 0.28)",
  },
  LISTENING: {
    primary: "#38BDF8",
    secondary: "#8B5CF6",
    ring: "rgba(56, 189, 248, 0.65)",
    glow: "rgba(56, 189, 248, 0.45)",
  },
  TRANSCRIBING: {
    primary: "#A78BFA",
    secondary: "#38BDF8",
    ring: "rgba(167, 139, 250, 0.55)",
    glow: "rgba(167, 139, 250, 0.35)",
  },
  THINKING: {
    primary: "#8B5CF6",
    secondary: "#6366F1",
    ring: "rgba(139, 92, 246, 0.65)",
    glow: "rgba(99, 102, 241, 0.45)",
  },
  SPEAKING: {
    primary: "#34D399",
    secondary: "#38BDF8",
    ring: "rgba(52, 211, 153, 0.6)",
    glow: "rgba(52, 211, 153, 0.38)",
  },
  INTERRUPTED: {
    primary: "#FBBF24",
    secondary: "#8B5CF6",
    ring: "rgba(251, 191, 36, 0.55)",
    glow: "rgba(251, 191, 36, 0.3)",
  },
  ERROR: {
    primary: "#FB7185",
    secondary: "#8B5CF6",
    ring: "rgba(251, 113, 133, 0.55)",
    glow: "rgba(251, 113, 133, 0.32)",
  },
};

export const VyomaOrb: React.FC<VyomaOrbProps> = ({
  state,
  audioLevel = 0,
  size = "lg",
  onClick,
  ariaLabel = "VYOMA AI Voice Orb",
}) => {
  const px = SIZE_MAP[size];
  const palette = STATE_PALETTE[state];
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
    canvas.width = px * dpr;
    canvas.height = px * dpr;
    ctx.scale(dpr, dpr);

    const particles = Array.from({ length: 24 }, (_, i) => ({
      angle: (i / 24) * Math.PI * 2,
      radiusOffset: (i % 3) * 5,
      speed: (i % 2 === 0 ? 1 : -1) * (0.004 + (i % 4) * 0.0018),
      size: 1.2 + (i % 3) * 0.65,
    }));

    let rafId = 0;
    let phase = 0;

    const drawFrame = () => {
      ctx.clearRect(0, 0, px, px);
      const cx = px / 2;
      const cy = px / 2;
      const baseR = px * 0.34;
      const reactiveBoost =
        state === "LISTENING"
          ? audioLevel * (px * 0.09)
          : state === "SPEAKING"
            ? (0.35 + Math.sin(phase * 3.4) * 0.25) * (px * 0.06)
            : state === "THINKING"
              ? (0.25 + Math.cos(phase * 2.2) * 0.15) * (px * 0.04)
              : 0;

      // Orbiting particles
      for (const p of particles) {
        if (!reducedMotion) {
          p.angle += p.speed * (state === "THINKING" ? 2.1 : 1);
        }
        const r = baseR + p.radiusOffset + reactiveBoost;
        const x = cx + Math.cos(p.angle) * r;
        const y = cy + Math.sin(p.angle) * r;
        ctx.beginPath();
        ctx.arc(x, y, p.size, 0, Math.PI * 2);
        ctx.fillStyle = palette.secondary;
        ctx.globalAlpha = state === "IDLE" ? 0.38 : 0.72;
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      if (!reducedMotion) {
        phase += 0.03;
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    drawFrame();
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [px, state, audioLevel, palette.secondary, reducedMotion]);

  const reactiveScale =
    reducedMotion
      ? 1
      : state === "LISTENING"
        ? 1 + Math.min(0.18, audioLevel * 0.22)
        : state === "SPEAKING"
          ? 1.04
          : 1;

  const Wrapper = onClick ? "button" : "div";

  return (
    <Wrapper
      type={onClick ? "button" : undefined}
      onClick={onClick}
      aria-label={onClick ? ariaLabel : undefined}
      data-voice-state={state}
      style={{ width: px, height: px }}
      className={cn(
        "relative inline-flex items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]",
        onClick && "cursor-pointer group"
      )}
    >
      {/* Ambient background halo */}
      <div
        className="absolute inset-2 rounded-full transition-all duration-300"
        style={{
          background: `radial-gradient(circle, ${palette.glow} 0%, transparent 72%)`,
          transform: `scale(${reactiveScale + 0.08})`,
        }}
      />

      {/* Concentric audio rings */}
      <motion.div
        animate={
          reducedMotion
            ? undefined
            : {
                scale:
                  state === "LISTENING"
                    ? [1, 1.12 + audioLevel * 0.14, 1]
                    : state === "SPEAKING"
                      ? [1, 1.09, 1]
                      : state === "THINKING"
                        ? [1, 1.06, 1]
                        : [1, 1.03, 1],
                opacity: state === "IDLE" ? [0.35, 0.55, 0.35] : [0.55, 0.9, 0.55],
              }
        }
        transition={{
          duration: state === "THINKING" ? 1.4 : 2.6,
          repeat: Infinity,
          ease: "easeInOut",
        }}
        className="absolute inset-3 rounded-full border"
        style={{ borderColor: palette.ring }}
      />

      <motion.div
        animate={
          reducedMotion
            ? undefined
            : {
                rotate: state === "THINKING" ? 360 : 180,
              }
        }
        transition={{
          duration: state === "THINKING" ? 3.5 : 14,
          repeat: Infinity,
          ease: "linear",
        }}
        className="absolute inset-6 rounded-full border border-dashed"
        style={{ borderColor: `${palette.secondary}66` }}
      />

      {/* Particle Canvas Layer */}
      <canvas
        ref={canvasRef}
        style={{ width: px, height: px }}
        className="pointer-events-none absolute inset-0"
      />

      {/* Core Energy Sphere */}
      <motion.div
        animate={{ scale: reactiveScale }}
        transition={{ type: "spring", stiffness: 220, damping: 18 }}
        className="relative flex items-center justify-center rounded-full shadow-orb transition-colors duration-300"
        style={{
          width: px * 0.54,
          height: px * 0.54,
          background: `radial-gradient(circle at 32% 28%, #FFFFFF44 0%, ${palette.secondary}CC 32%, ${palette.primary}EE 72%, #0A0F1B 100%)`,
          border: `1px solid ${palette.ring}`,
        }}
      >
        {/* Inner Specular Core */}
        <div
          className="rounded-full opacity-75 blur-[1px]"
          style={{
            width: px * 0.22,
            height: px * 0.22,
            background:
              "radial-gradient(circle, rgba(255,255,255,0.85) 0%, rgba(56,189,248,0.2) 70%, transparent 100%)",
          }}
        />
      </motion.div>
    </Wrapper>
  );
};
