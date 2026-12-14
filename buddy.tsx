import { motion, useReducedMotion } from "motion/react";

import { AVATAR_PARTS, type AvatarStyle, type Look } from "./avatar";

export type Mood = "idle" | "thinking" | "happy";

/** Legs, torso and arms under each style's head: a hakama scholar, a kimono-and-trousers colleague, a hoodie traveller. */
const OUTFITS: Record<AvatarStyle, { legs: string; shoes: string; ink?: string; inner: string }> = {
  anime: { legs: "#2b2b3a", shoes: "#5a3a22", ink: "#000", inner: "#fff" },
  professional: { legs: "#2f3a4a", shoes: "#1b1b1b", inner: "#f1e4cc" },
  creative: { legs: "#3d5a80", shoes: "#f4f4f4", inner: "#3e8a9a" },
};

/**
 * Sensei, full body and small, living on the page. Breathes while idle, sways and shows a thought bubble while
 * reading, hops when an answer lands, and waves on hover. The head is the same art as the chat avatar.
 */
export function Buddy({
  variant,
  look,
  mood,
  talk,
  size = 64,
}: {
  variant: AvatarStyle;
  look: Look;
  mood: Mood;
  talk: boolean;
  size?: number;
}) {
  const reduce = !!useReducedMotion();
  const Head = AVATAR_PARTS[variant];
  const o = OUTFITS[variant];
  const stroke = o.ink ? { stroke: o.ink, strokeWidth: 2.5, strokeLinejoin: "round" as const } : {};
  return (
    <motion.svg
      viewBox="-10 -26 140 270"
      width={size}
      height={(size * 270) / 140}
      style={{ display: "block", overflow: "visible" }}
      animate={
        reduce
          ? undefined
          : mood === "thinking"
            ? { rotate: [-3, 3, -3] }
            : mood === "happy"
              ? { y: [0, -22, 0, -8, 0] }
              : { y: [0, -2.5, 0] }
      }
      transition={
        mood === "happy"
          ? { duration: 0.8 }
          : { duration: mood === "thinking" ? 1.2 : 2.6, repeat: Infinity, ease: "easeInOut" }
      }
      whileHover={reduce ? undefined : "wave"}
    >
      {/* ground shadow */}
      <ellipse cx="60" cy="236" rx="40" ry="6" fill="#000" opacity=".18" />
      {/* legs */}
      {variant === "anime" ? (
        <g {...stroke}>
          <path d="M28 168 L92 168 L104 226 L16 226 Z" fill={o.legs} />
          <path d="M60 172 L60 226 M44 172 L40 226 M76 172 L80 226" fill="none" stroke="#000" strokeWidth="1.5" opacity=".6" />
          <rect x="30" y="226" width="22" height="7" rx="3" fill={o.shoes} />
          <rect x="68" y="226" width="22" height="7" rx="3" fill={o.shoes} />
        </g>
      ) : (
        <g {...stroke}>
          <path d="M36 168 L59 168 L57 226 L38 226 Z M61 168 L84 168 L82 226 L63 226 Z" fill={o.legs} />
          <ellipse cx="46" cy="229" rx="12" ry="5" fill={o.shoes} stroke={variant === "creative" ? "#c9c9c9" : undefined} />
          <ellipse cx="74" cy="229" rx="12" ry="5" fill={o.shoes} stroke={variant === "creative" ? "#c9c9c9" : undefined} />
        </g>
      )}
      {/* arms: the left hangs, the right waves on hover */}
      <g {...stroke}>
        <path d="M24 100 C14 118 12 140 14 162 L26 162 C26 140 30 122 36 108 Z" fill={look.outfit} />
        <circle cx="20" cy="167" r="6.5" fill={look.skin} />
      </g>
      <motion.g
        {...stroke}
        // SVG transforms pivot on the arm's own box (fill-box): 18% 3% of it is the shoulder at (88, 102).
        style={{ transformBox: "fill-box", transformOrigin: "18% 3%" }}
        variants={{ wave: { rotate: [0, -150, -120, -150, -120, 0], transition: { duration: 1.4 } } }}
      >
        <path d="M96 100 C106 118 108 140 106 162 L94 162 C94 140 90 122 84 108 Z" fill={look.outfit} />
        <circle cx="100" cy="167" r="6.5" fill={look.skin} />
      </motion.g>
      {/* torso */}
      <g {...stroke}>
        <path d="M28 98 L92 98 L96 172 L24 172 Z" fill={look.outfit} />
        <path d="M48 98 L60 140 L72 98 Z" fill={o.inner} />
        {variant === "anime" && <path d="M40 98 L54 172 M80 98 L66 172" stroke="#d4a017" strokeWidth="3" fill="none" />}
        {variant !== "creative" && <rect x="25" y="146" width="70" height="9" fill={variant === "anime" ? "#111" : "#e8dcc2"} />}
        {variant === "creative" && <path d="M38 140 H82 L78 160 H42 Z" fill="none" stroke="#00000033" strokeWidth="2" />}
      </g>
      {/* head and shoulders, the chat avatar's art without its backdrop */}
      <Head look={look} talk={talk && !reduce} lip={{ word: 0, wordMs: 300 }} bg="none" bare />
      {/* thought bubble while reading */}
      {mood === "thinking" && (
        <g>
          <circle cx="104" cy="12" r="3" fill="#fff" stroke="#000" strokeWidth="1.5" />
          <ellipse cx="118" cy="-8" rx="17" ry="12" fill="#fff" stroke="#000" strokeWidth="1.8" />
          {[110, 118, 126].map((x, i) => (
            <motion.circle
              key={x}
              cx={x}
              cy="-8"
              r="2.4"
              fill="#000"
              animate={reduce ? undefined : { opacity: [0.2, 1, 0.2] }}
              transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.2 }}
            />
          ))}
        </g>
      )}
    </motion.svg>
  );
}

