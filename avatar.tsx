"use client";

import { useId, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";

export type AvatarStyle = "anime" | "professional" | "creative";
export type Look = {
  skin: string;
  hair: string;
  eyes: string;
  outfit: string;
  glasses: boolean;
};

/** The male preset's look in each style. Users recolour these in Settings. */
export const DEFAULT_LOOKS: Record<AvatarStyle, Look> = {
  anime: {
    skin: "#ffe0c4",
    hair: "#1d1b30",
    eyes: "#b3262e",
    outfit: "#1f2a52",
    glasses: false,
  },
  professional: {
    skin: "#f2c4a0",
    hair: "#3a2a22",
    eyes: "#5a3a22",
    outfit: "#22385c",
    glasses: true,
  },
  creative: {
    skin: "#f0bf98",
    hair: "#151515",
    eyes: "#5a3520",
    outfit: "#f6a12b",
    glasses: false,
  },
};

export const SKIN_TONES = [
  "#ffe0c4",
  "#f2c4a0",
  "#e0a57a",
  "#b87a4f",
  "#8a5634",
  "#5c3a24",
];

/** Lighten (amt > 0) or darken (amt < 0) a #rrggbb colour. */
function shade(hex: string, amt: number) {
  const n = parseInt(hex.slice(1), 16);
  const ch = (s: number) => {
    const c = (n >> s) & 255;
    return Math.round(amt < 0 ? c * (1 + amt) : c + (255 - c) * amt);
  };
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
}

/**
 * Sensei's head and shoulders in each style. Blinks; the mouth moves while `speaking`. Click to replay.
 * `word` counts spoken words (speech word-boundary events): each one opens the mouth once, for `wordMs`.
 * Voices that report no words leave it at 0, and the mouth just flaps.
 */
export function Avatar({
  variant,
  look = DEFAULT_LOOKS[variant],
  speaking,
  word = 0,
  wordMs = 300,
  onClick,
  size = 56,
  label,
}: {
  variant: AvatarStyle;
  look?: Look;
  speaking: boolean;
  word?: number;
  wordMs?: number;
  onClick?: () => void;
  size?: number;
  label?: string;
}) {
  const reduce = useReducedMotion();
  const uid = useId().replace(/:/g, "");
  const talk = speaking && !reduce;
  const Style = {
    anime: Anime,
    professional: Professional,
    creative: Creative,
  }[variant];
  const svg = (
    <svg viewBox="0 0 120 120" width={size} height={size} className="block">
      <defs>
        <clipPath id={`clip-${uid}`}>
          <circle cx="60" cy="60" r="58" />
        </clipPath>
        {/* The creative backdrop: the scene's sky ([data-sky] variables), daytime when there is none. */}
        <linearGradient id={`bg-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: "var(--sky-top, #7fb8e0)" }} />
          <stop offset="0.6" style={{ stopColor: "var(--sky-mid, #bfdcef)" }} />
          <stop offset="1" style={{ stopColor: "var(--sky-low, #f3ead2)" }} />
        </linearGradient>
      </defs>
      <g clipPath={`url(#clip-${uid})`}>
        <Style
          look={look}
          talk={talk}
          lip={{ word, wordMs }}
          bg={`url(#bg-${uid})`}
        />
      </g>
      {variant === "anime" && (
        <circle
          cx="60"
          cy="60"
          r="57"
          fill="none"
          stroke="#000"
          strokeWidth="4"
        />
      )}
      {variant === "professional" && (
        <circle
          cx="60"
          cy="60"
          r="58"
          fill="none"
          stroke="#cbd5e1"
          strokeWidth="2"
        />
      )}
    </svg>
  );
  if (!onClick)
    return (
      <span
        aria-label={label}
        role={label ? "img" : undefined}
        className="shrink-0"
      >
        {svg}
      </span>
    );
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label ?? (speaking ? "Sensei is speaking" : "Hear Sensei")}
      title="Hear it again"
      className="shrink-0 cursor-pointer rounded-full"
    >
      {svg}
    </button>
  );
}

type Lip = { word: number; wordMs: number };
/** `bare` drops the round portrait's backdrop, so the head and shoulders can sit on a full body. */
export type Part = { look: Look; talk: boolean; lip: Lip; bg: string; bare?: boolean };

const BODY = "M6 124 C8 102 26 93 45 90 L75 90 C94 93 112 102 114 124 Z";
const NECK = "M51 68 L51 92 Q60 98 69 92 L69 68 Z";

/** Closes both eyes every few seconds. */
function Blink({ children }: { children: ReactNode }) {
  return (
    <motion.g
      // SVG transforms here are relative to the group's own box: 50% 50% is the eye line.
      style={{ transformOrigin: "50% 50%" }}
      animate={{ scaleY: [1, 1, 0.1, 1] }}
      transition={{
        duration: 4.2,
        times: [0, 0.93, 0.965, 1],
        repeat: Infinity,
      }}
    >
      {children}
    </motion.g>
  );
}

/** A closed mouth at rest; an open, moving one while talking. */
function Mouth({
  talk,
  lip,
  closed,
  cy = 70,
  fill = "#7a2232",
  stroke,
}: {
  talk: boolean;
  lip: Lip;
  closed: ReactNode;
  cy?: number;
  fill?: string;
  stroke?: string;
}) {
  if (!talk) return <>{closed}</>;
  const synced = lip.word > 0;
  return (
    <motion.ellipse
      // A new key per word restarts the open-close, so the mouth moves with the words and rests between them.
      key={synced ? lip.word : "loop"}
      cx="60"
      cy={cy}
      rx="4.5"
      ry="3.6"
      fill={fill}
      stroke={stroke}
      strokeWidth={stroke ? 1.4 : 0}
      // Top edge stays put, like a jaw dropping.
      style={{ transformOrigin: "50% 0%" }}
      initial={{ scaleY: 0.2 }}
      animate={{
        scaleY: synced ? [0.2, 1, 0.55, 0.2] : [0.2, 1, 0.45, 0.9, 0.2],
      }}
      transition={
        synced
          ? { duration: lip.wordMs / 1000 }
          : { duration: 0.5, repeat: Infinity }
      }
    />
  );
}

function Glasses({
  ink,
  w = 2.2,
  r = 7.5,
}: {
  ink: string;
  w?: number;
  r?: number;
}) {
  return (
    <g fill="none" stroke={ink} strokeWidth={w} strokeLinecap="round">
      <circle cx="49" cy="53" r={r} />
      <circle cx="71" cy="53" r={r} />
      <path d="M56.5 52 Q60 50 63.5 52 M41.5 52 L37 50.5 M78.5 52 L83 50.5" />
    </g>
  );
}

/** Flat vector eyes, as in the professional and creative references. */
function SoftEyes({ eyes }: { eyes: string }) {
  return (
    <Blink>
      {[49, 71].map((x) => (
        <g key={x}>
          <ellipse cx={x} cy="53" rx="4.6" ry="3.7" fill="#fff" />
          <circle cx={x} cy="53" r="3" fill={eyes} />
          <circle cx={x} cy="53" r="1.5" fill="#111" />
          <circle cx={x + 1} cy="52" r="0.9" fill="#fff" />
          <path
            d={`M${x - 5} 51.5 Q${x} 47.8 ${x + 5} 51.5`}
            fill="none"
            stroke="#2b1d16"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </g>
      ))}
    </Blink>
  );
}

/** Manga ink: thick outlines, big glossy eyes, spiky hair, a scholar's haori with gold trim and the red 師 headband. */
function Anime({ look, lip, talk, bare }: Part) {
  const ink = "#000";
  return (
    <g stroke={ink} strokeLinejoin="round">
      {!bare && <rect width="120" height="120" fill="#fff" stroke="none" />}
      {/* speed-line backdrop */}
      {!bare && <path
        d="M60 60 L0 20 L0 30Z M60 60 L120 18 L120 28Z M60 60 L0 70 L0 78Z M60 60 L120 66 L120 74Z"
        fill="#000"
        opacity=".12"
        stroke="none"
      />}
      {/* tied-back hair behind the head */}
      <path
        d="M78 26 C96 28 106 46 100 76 C96 62 90 50 82 42 Z"
        fill={look.hair}
        strokeWidth="2"
      />
      <path
        d="M34 54 C30 30 42 14 60 14 C78 14 90 30 86 54 L83 70 C82 58 80 50 78 44 L42 44 C40 50 38 58 37 70 Z"
        fill={look.hair}
        strokeWidth="2"
      />
      {/* haori over a white kimono */}
      <path d={BODY} fill={look.outfit} strokeWidth="2.5" />
      <path
        d="M40 91 L55 124 M80 91 L65 124"
        stroke="#d4a017"
        strokeWidth="3.2"
        fill="none"
      />
      <path
        d="M46 90 L60 114 L74 90 L68 90 L60 103 L52 90 Z"
        fill="#fff"
        strokeWidth="1.5"
      />
      <path d={NECK} fill={look.skin} strokeWidth="2" />
      <path
        d="M51 72 Q60 81 69 72 L69 78 Q60 85 51 78 Z"
        fill={shade(look.skin, -0.18)}
        stroke="none"
      />
      {/* face */}
      <ellipse
        cx="37"
        cy="54"
        rx="3.6"
        ry="5.5"
        fill={look.skin}
        strokeWidth="1.8"
      />
      <ellipse
        cx="83"
        cy="54"
        rx="3.6"
        ry="5.5"
        fill={look.skin}
        strokeWidth="1.8"
      />
      <path
        d="M37 48 C37 28 47 21 60 21 C73 21 83 28 83 48 C83 62 76 75 60 82 C44 75 37 62 37 48 Z"
        fill={look.skin}
        strokeWidth="2.5"
      />
      <Blink>
        {[49, 71].map((x) => (
          <g key={x}>
            <ellipse
              cx={x}
              cy="54"
              rx="4.2"
              ry="5.6"
              fill={look.eyes}
              strokeWidth="1.2"
            />
            <ellipse cx={x} cy="55" rx="2.1" ry="3" fill="#111" stroke="none" />
            <circle cx={x + 1.6} cy="51.6" r="1.5" fill="#fff" stroke="none" />
            <path
              d={`M${x - 6} 50.5 Q${x} 45.5 ${x + 6} 50.5`}
              fill="none"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
          </g>
        ))}
      </Blink>
      <path
        d="M42 42.5 L54 45 M78 42.5 L66 45"
        strokeWidth="2.6"
        strokeLinecap="round"
        fill="none"
      />
      <path d="M60 58 L58.6 62.4 L60.8 62.4" strokeWidth="1.2" fill="none" />
      <Mouth
        talk={talk}
        lip={lip}
        cy={70}
        stroke={ink}
        closed={
          <path
            d="M55.5 69.5 Q60 72 64.5 69.5"
            strokeWidth="1.8"
            fill="none"
            strokeLinecap="round"
          />
        }
      />
      {look.glasses && <Glasses ink={ink} />}
      {/* spiky fringe */}
      <path
        d="M36 47 C36 28 46 17 60 17 C74 17 84 28 84 47 L79 38 L76.5 47 L71 33 L66.5 46 L60 31 L54 46 L49 33 L44 47 L41 38 Z"
        fill={look.hair}
        strokeWidth="2"
      />
      {/* 師 headband */}
      <path
        d="M36 32 Q60 22 84 32 L84 38.5 Q60 28.5 36 38.5 Z"
        fill="#c8102e"
        strokeWidth="1.5"
      />
      <path
        d="M83 33 L97 28 L94 37 Z M83 36 L96 44 L90 46.5 Z"
        fill="#c8102e"
        strokeWidth="1.5"
      />
      <text
        x="60"
        y="34.4"
        textAnchor="middle"
        fontSize="6.5"
        fontWeight="900"
        fill="#fff"
        stroke="none"
      >
        師
      </text>
    </g>
  );
}

/** Clean flat vector: tall swept wavy hair, thick round glasses, a navy wrap kimono over a cream collar, on a shoji backdrop. */
function Professional({ look, lip, talk, bare }: Part) {
  const skinShade = shade(look.skin, -0.2);
  const dark = shade(look.outfit, -0.3);
  return (
    <g>
      {/* slate-blue wall with a faint shoji grid */}
      {!bare && <rect width="120" height="120" fill="#dbe4ef" />}
      {!bare && <path
        d="M20 0V120M40 0V120M80 0V120M100 0V120M0 28H120M0 62H120M0 96H120"
        stroke="#fff"
        strokeWidth="1.4"
        opacity=".75"
      />}
      {/* hair mass behind the head */}
      <path
        d="M35 58 C28 42 30 22 42 12 C52 5 70 3 80 9 C92 15 95 28 91 42 C90 49 88 54 85 58 L82 48 L38 48 Z"
        fill={look.hair}
      />
      {/* wrap kimono: darker shoulder panels, cream inner collar, crossed lapels */}
      <path d={BODY} fill={look.outfit} />
      <path
        d="M6 124 C8 104 20 96 33 93 L37 124 Z M114 124 C112 104 100 96 87 93 L83 124 Z"
        fill={shade(look.outfit, -0.15)}
      />
      <path d={NECK} fill={look.skin} />
      <path d="M51 70 Q60 80 69 70 L69 77 Q60 84 51 77 Z" fill={skinShade} />
      <path d="M50 89 L60 107 L70 89 Z" fill={look.skin} />
      <path d="M44 89 L60 116 L76 89 L70 89 L60 106 L50 89 Z" fill="#f1e4cc" />
      <path
        d="M41 91 L62 124 M79 91 L64 116"
        stroke={dark}
        strokeWidth="2"
        fill="none"
        strokeLinecap="round"
      />
      {/* longer oval face */}
      <ellipse cx="38" cy="55" rx="4" ry="6" fill={look.skin} />
      <ellipse cx="82" cy="55" rx="4" ry="6" fill={look.skin} />
      <path
        d="M38 49 C38 30 47 24 60 24 C73 24 82 30 82 49 C82 66 74 81 60 83 C46 81 38 66 38 49 Z"
        fill={look.skin}
      />
      {/* thick brows, soft eyes */}
      <path
        d="M43 42 Q48.5 37.4 55 40.4 L55 43.2 Q48.5 40.6 43 44.6 Z M77 42 Q71.5 37.4 65 40.4 L65 43.2 Q71.5 40.6 77 44.6 Z"
        fill={shade(look.hair, -0.2)}
      />
      <SoftEyes eyes={look.eyes} />
      <path
        d="M60 56 Q57.5 63 60 64 Q62.5 64.2 63.2 62.6"
        stroke={skinShade}
        strokeWidth="1.5"
        fill="none"
        strokeLinecap="round"
      />
      <Mouth
        talk={talk}
        lip={lip}
        cy={70.5}
        closed={
          <path
            d="M54 70 Q60.5 74 66.5 69.2"
            stroke="#a0524a"
            strokeWidth="1.7"
            fill="none"
            strokeLinecap="round"
          />
        }
      />
      {look.glasses && <Glasses ink="#161616" w={2.9} r={8.2} />}
      {/* tall wave swept across the forehead, ending in a lock at the right temple */}
      <path
        d="M38 50 C35 36 38 22 50 14 C60 6 80 7 88 20 C93 28 91 40 85 50 C84 44 82 40 79 37 C80 41 79 44 76 45 C77 38 73 33 66 31 C58 28 49 30 45 34 C42 37 40 43 38 50 Z"
        fill={look.hair}
      />
      {/* cowlick and the wave's lit ridge */}
      <path d="M50 14 C52 6 62 2 70 5 C64 6 58 9 56 14 Z" fill={look.hair} />
      <path
        d="M46 31 C50 22 62 18 73 22 C66 22 58 25 53 30 Z"
        fill={shade(look.hair, 0.2)}
      />
      <path
        d="M58 12 C66 9 76 11 82 17 M80 24 C84 29 85 35 84 41"
        stroke={shade(look.hair, 0.25)}
        strokeWidth="1.6"
        fill="none"
        strokeLinecap="round"
      />
    </g>
  );
}

/** Relaxed and friendly, as in the reference: side-swept messy fringe, freckles, an orange hoodie, under the scene's sky. */
function Creative({ look, lip, talk, bg, bare }: Part) {
  const skinShade = shade(look.skin, -0.2);
  const rim = shade(look.outfit, 0.22);
  return (
    <g>
      {!bare && <rect width="120" height="120" fill={bg} />}
      {/* rooftops on the horizon */}
      {!bare && <path
        d="M0 96 V80 L9 73 L18 80 V75 H24 V68 L32 61 L40 68 V96 Z M80 96 V71 L89 64 L98 71 V77 H104 V73 L112 66 L120 72 V96 Z"
        style={{ fill: "var(--roof, #6d6a72)" }}
        opacity=".6"
      />}
      {/* hair behind the head */}
      <path
        d="M33 60 C27 40 34 18 56 14 C76 10 92 22 90 44 C90 52 88 58 86 62 L80 46 L40 46 Z"
        fill={look.hair}
      />
      {/* hoodie: lighter hood rim, teal tee, open zip, drawstrings with tips */}
      <path d={BODY} fill={look.outfit} />
      <path
        d="M35 94 C40 81 80 81 85 94 L78 100 C72 89 48 89 42 100 Z"
        fill={rim}
      />
      <path d="M46 93 Q60 101 74 93 L71 124 H49 Z" fill="#3e8a9a" />
      <path
        d="M47 99 L50 124 M73 99 L70 124"
        stroke={shade(look.outfit, -0.25)}
        strokeWidth="1.6"
        fill="none"
      />
      <path
        d="M51 99 L50 112 M69 99 L70 112"
        stroke="#f4f4f4"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        d="M49 111.5 h2.4 v4 h-2.4 Z M68.8 111.5 h2.4 v4 h-2.4 Z"
        fill="#c9c9c9"
      />
      <path d={NECK} fill={look.skin} />
      <path d="M51 70 Q60 80 69 70 L69 77 Q60 84 51 77 Z" fill={skinShade} />
      <ellipse cx="37.5" cy="55" rx="4" ry="6" fill={look.skin} />
      <ellipse cx="82.5" cy="55" rx="4" ry="6" fill={look.skin} />
      <path
        d="M37 50 C37 30 47 23 60 23 C73 23 83 30 83 50 C83 68 74 80 60 81 C46 80 37 68 37 50 Z"
        fill={look.skin}
      />
      <path
        d="M42 45.5 Q48 41.5 55 44.5 L55 47 Q48 44.5 42 48 Z M78 45.5 Q72 41.5 65 44.5 L65 47 Q72 44.5 78 48 Z"
        fill={shade(look.hair, 0.05)}
      />
      <SoftEyes eyes={look.eyes} />
      <g fill={shade(look.skin, -0.28)}>
        {[
          [44, 61],
          [47, 63],
          [50, 61],
          [70, 61],
          [73, 63],
          [76, 61],
        ].map(([x, y]) => (
          <circle key={`${x}${y}`} cx={x} cy={y} r="0.8" />
        ))}
      </g>
      <path
        d="M60 56 Q58.5 61 60.5 62.5"
        stroke={skinShade}
        strokeWidth="1.4"
        fill="none"
        strokeLinecap="round"
      />
      <Mouth
        talk={talk}
        lip={lip}
        cy={70}
        closed={
          <path
            d="M55 69.5 Q60 71.8 65 69.5"
            stroke="#a0524a"
            strokeWidth="1.7"
            fill="none"
            strokeLinecap="round"
          />
        }
      />
      {look.glasses && <Glasses ink="#1a1a1a" />}
      {/* messy fringe swept across the forehead, over the tops of the ears, with a few loose strands */}
      <path
        d="M35 57 C31 38 38 20 56 16 C74 12 89 22 88 42 C88 48 87 53 86 57 C84 49 82 43 79 39 C76 42 70 43 64 41 C66 38 66 36 64 34 C58 39 50 42 43 42 C46 40 48 38 49 35 C45 39 41 45 38 53 Z"
        fill={look.hair}
      />
      <path
        d="M52 17 C50 9 56 5 61 8 C58 10 57 13 57 16 Z M66 15 C70 7 78 7 81 12 C76 12 72 14 70 17 Z M38 27 C33 23 29 25 28 29 C32 28 35 29 37 32 Z"
        fill={look.hair}
      />
    </g>
  );
}

/** Each style's head and shoulders, for drawing Sensei at other sizes (the extension's full-body buddy). */
export const AVATAR_PARTS = { anime: Anime, professional: Professional, creative: Creative };
