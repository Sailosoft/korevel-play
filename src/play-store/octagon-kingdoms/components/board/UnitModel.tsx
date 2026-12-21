import type { ReactNode } from "react";

export interface UnitModelProps {
  model: number;
  color?: string;
  accent?: string;
  className?: string;
  title?: string;
}

const OUTLINE = "#1e140c";

interface Palette {
  tunic: string;
  accent: string;
  steel: string;
  steelDark: string;
  skin: string;
  wood: string;
  leather: string;
  horse: string;
}

function palette(color: string, accent: string): Palette {
  return {
    tunic: color,
    accent,
    steel: "#c7d0d9",
    steelDark: "#7f8a96",
    skin: "#e2ba8f",
    wood: "#8c5d35",
    leather: "#5d3f26",
    horse: "#7c5b3d",
  };
}

function art(model: number, c: Palette): ReactNode {
  switch (model) {
    case 1:
      return (
        <>
          <ellipse cx="32" cy="56" rx="16" ry="4" fill="rgba(0,0,0,0.28)" />
          <path d="M47 54 V14" stroke={c.wood} strokeWidth="3" strokeLinecap="round" />
          <path d="M42 15 L47 8 L52 15 M44 15 L47 11 L50 15" fill="none" stroke={c.steel} strokeWidth="2" strokeLinejoin="round" />
          <path d="M22 34 C23 28 27 26 32 26 C37 26 41 28 42 34 L44 53 H20 Z" fill={c.tunic} />
          <path d="M22 40 H42" stroke={c.leather} strokeWidth="2" />
          <circle cx="32" cy="21" r="7.5" fill={c.skin} />
          <path d="M23 20 C24 12 40 12 41 20 Z" fill={c.steel} />
          <path d="M22 20 H42" stroke={c.steelDark} strokeWidth="1.5" />
          <path d="M22 32 L15 40 M42 32 L45 39" stroke={c.skin} strokeWidth="3" strokeLinecap="round" />
        </>
      );
    case 2:
      return (
        <>
          <ellipse cx="32" cy="57" rx="17" ry="4" fill="rgba(0,0,0,0.28)" />
          <path d="M15 56 L51 8" stroke={c.wood} strokeWidth="2.6" strokeLinecap="round" />
          <path d="M51 8 L55 3 L52 11 Z" fill={c.steel} stroke={OUTLINE} strokeWidth="1" />
          <path d="M24 33 C26 27 29 26 33 26 C38 26 41 29 42 35 L43 54 H22 Z" fill={c.tunic} />
          <circle cx="33" cy="21" r="7" fill={c.skin} />
          <path d="M25 19 C27 10 40 10 41 19 Z" fill={c.steel} />
          <path d="M33 18 V25" stroke={c.steelDark} strokeWidth="2" />
          <circle cx="20" cy="40" r="10" fill={c.accent} stroke={OUTLINE} strokeWidth="1.5" />
          <circle cx="20" cy="40" r="4" fill={c.tunic} stroke={OUTLINE} strokeWidth="1.2" />
          <path d="M42 34 L47 38" stroke={c.skin} strokeWidth="3" strokeLinecap="round" />
        </>
      );
    case 3:
      return (
        <>
          <ellipse cx="32" cy="57" rx="17" ry="4" fill="rgba(0,0,0,0.28)" />
          <path d="M42 30 L55 13" stroke={c.steel} strokeWidth="4" strokeLinecap="round" />
          <path d="M49 18 L56 12 L57 20 Z" fill={c.steel} stroke={OUTLINE} strokeWidth="1" />
          <path d="M42 28 L47 24" stroke={c.leather} strokeWidth="3" strokeLinecap="round" />
          <path d="M25 34 C27 28 31 26 35 26 C39 26 42 29 43 35 L44 54 H23 Z" fill={c.tunic} />
          <circle cx="34" cy="20" r="7" fill={c.skin} />
          <path d="M25 20 C26 11 41 11 42 20 V26 H25 Z" fill={c.steel} />
          <path d="M29 20 H39 M34 16 V26" stroke={c.steelDark} strokeWidth="1.4" />
          <path d="M16 33 H29 L28 48 L22 55 L17 48 Z" fill={c.accent} stroke={OUTLINE} strokeWidth="1.5" />
          <path d="M22 36 V50 M18 40 H28" stroke={c.tunic} strokeWidth="1.6" />
          <path d="M24 34 L17 38" stroke={c.skin} strokeWidth="3" strokeLinecap="round" />
        </>
      );
    case 4:
      return (
        <>
          <ellipse cx="32" cy="57" rx="18" ry="4" fill="rgba(0,0,0,0.28)" />
          <path d="M50 58 V5" stroke={c.wood} strokeWidth="2.8" strokeLinecap="round" />
          <path d="M50 5 L54 1 L52 10 Z" fill={c.steel} stroke={OUTLINE} strokeWidth="1" />
          <path d="M28 34 C30 28 34 26 38 26 C42 26 45 29 46 35 L46 54 H28 Z" fill={c.tunic} />
          <circle cx="37" cy="20" r="7" fill={c.skin} />
          <path d="M29 19 C31 10 44 10 44 19 Z" fill={c.steel} />
          <path d="M37 17 V25" stroke={c.steelDark} strokeWidth="2" />
          <rect x="12" y="29" width="18" height="27" rx="2" fill={c.accent} stroke={OUTLINE} strokeWidth="1.5" />
          <path d="M15 33 H27 V52 H15 Z" fill="none" stroke={c.tunic} strokeWidth="1.4" />
          <circle cx="21" cy="42" r="4" fill={c.tunic} stroke={OUTLINE} strokeWidth="1" />
          <path d="M45 36 L49 40" stroke={c.skin} strokeWidth="3" strokeLinecap="round" />
        </>
      );
    case 5:
      return (
        <>
          <ellipse cx="32" cy="57" rx="16" ry="4" fill="rgba(0,0,0,0.28)" />
          <path d="M43 34 C45 28 48 27 51 27 C55 27 58 30 58 36 L58 54 H43 Z" fill={c.tunic} />
          <path d="M45 20 C46 12 54 12 55 20 L58 31 H43 Z" fill={c.tunic} />
          <circle cx="49" cy="21" r="6" fill={c.skin} />
          <path d="M43 20 C44 11 55 11 56 20 Z" fill={c.tunic} />
          <path d="M22 18 C11 26 11 42 22 50" fill="none" stroke={c.wood} strokeWidth="3" strokeLinecap="round" />
          <path d="M22 18 L22 50" stroke={c.steelDark} strokeWidth="1" />
          <path d="M22 34 L48 34" stroke={c.wood} strokeWidth="2" strokeLinecap="round" />
          <path d="M48 34 L53 34 M48 34 L45 31 M48 34 L45 37" stroke={c.steel} strokeWidth="1.6" strokeLinecap="round" />
          <path d="M46 40 L50 44" stroke={c.skin} strokeWidth="3" strokeLinecap="round" />
          <path d="M38 30 L42 32" stroke={c.leather} strokeWidth="3" strokeLinecap="round" />
        </>
      );
    case 6:
      return (
        <>
          <ellipse cx="32" cy="57" rx="17" ry="4" fill="rgba(0,0,0,0.28)" />
          <path d="M25 34 C27 28 31 26 35 26 C39 26 42 29 43 35 L44 54 H24 Z" fill={c.tunic} />
          <circle cx="34" cy="20" r="7" fill={c.skin} />
          <path d="M25 19 C26 10 41 10 43 19 L44 25 H25 Z" fill={c.tunic} />
          <path d="M27 17 H41" stroke={c.accent} strokeWidth="1.6" />
          <path d="M12 38 H54" stroke={c.wood} strokeWidth="3.4" strokeLinecap="round" />
          <path d="M30 25 C27 32 27 44 30 51" fill="none" stroke={c.steel} strokeWidth="2.6" strokeLinecap="round" />
          <path d="M30 38 L44 38" stroke={c.steel} strokeWidth="1.6" />
          <path d="M44 38 L49 34 L48 39 Z" fill={c.steel} />
          <path d="M13 38 L18 44" stroke={c.steelDark} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M42 40 L47 43" stroke={c.skin} strokeWidth="3" strokeLinecap="round" />
          <path d="M23 32 L17 45" stroke={c.accent} strokeWidth="5" strokeLinecap="round" opacity="0.8" />
        </>
      );
    case 7:
      return (
        <>
          <ellipse cx="32" cy="58" rx="22" ry="4" fill="rgba(0,0,0,0.28)" />
          <path d="M12 42 C16 36 30 36 42 38 L49 36 L53 25 L59 27 L57 40 L51 46 L45 45 L45 54 H40 L39 45 H24 L21 54 H16 L18 44 Z" fill={c.horse} stroke={OUTLINE} strokeWidth="1.2" />
          <path d="M50 28 L47 24 L52 23 Z" fill={c.horse} />
          <path d="M27 33 C29 27 37 27 39 33 L40 44 H27 Z" fill={c.tunic} />
          <circle cx="34" cy="23" r="6" fill={c.skin} />
          <path d="M27 22 C29 14 40 14 41 22 Z" fill={c.steel} />
          <path d="M38 31 L49 18" stroke={c.steel} strokeWidth="2.6" strokeLinecap="round" />
          <path d="M49 18 L52 14" stroke={c.steel} strokeWidth="2" strokeLinecap="round" />
          <path d="M20 39 L25 41" stroke={c.leather} strokeWidth="1.6" />
        </>
      );
    case 8:
      return (
        <>
          <ellipse cx="32" cy="58" rx="23" ry="4" fill="rgba(0,0,0,0.28)" />
          <path d="M10 42 C15 35 29 35 42 37 L50 34 L54 23 L60 25 L58 39 L51 47 L45 46 L45 54 H40 L39 46 H23 L21 54 H15 L18 44 Z" fill={c.horse} stroke={OUTLINE} strokeWidth="1.2" />
          <path d="M14 40 C20 35 30 35 41 37 L43 45 H18 Z" fill={c.tunic} stroke={OUTLINE} strokeWidth="1.2" />
          <path d="M51 27 L48 23 L53 22 Z" fill={c.horse} />
          <path d="M28 31 C30 26 38 26 40 31 L41 43 H27 Z" fill={c.steel} />
          <circle cx="34" cy="22" r="6" fill={c.skin} />
          <path d="M27 21 C28 12 41 12 42 21 V26 H27 Z" fill={c.steel} />
          <path d="M34 12 C37 7 42 8 44 11 C41 11 39 13 38 15 Z" fill={c.accent} />
          <path d="M39 28 L56 10" stroke={c.wood} strokeWidth="2.6" strokeLinecap="round" />
          <path d="M56 10 L60 5 L57 13 Z" fill={c.steel} />
          <path d="M6 28 H17 L15 44 L10 48 L6 43 Z" fill={c.accent} stroke={OUTLINE} strokeWidth="1.4" />
          <path d="M11 31 V42" stroke={c.tunic} strokeWidth="1.5" />
        </>
      );
    case 9:
      return (
        <>
          <ellipse cx="32" cy="57" rx="22" ry="4" fill="rgba(0,0,0,0.28)" />
          <path d="M12 54 L22 26 L32 54 Z" fill={c.wood} stroke={OUTLINE} strokeWidth="1.4" />
          <path d="M32 54 L42 26 L52 54 Z" fill={c.wood} stroke={OUTLINE} strokeWidth="1.4" />
          <path d="M8 54 H56" stroke={c.leather} strokeWidth="4" strokeLinecap="round" />
          <circle cx="17" cy="54" r="5" fill={c.leather} stroke={OUTLINE} strokeWidth="1.2" />
          <circle cx="47" cy="54" r="5" fill={c.leather} stroke={OUTLINE} strokeWidth="1.2" />
          <path d="M25 26 L50 12" stroke={c.wood} strokeWidth="3.4" strokeLinecap="round" />
          <rect x="16" y="26" width="14" height="11" rx="1.4" fill={c.steelDark} stroke={OUTLINE} strokeWidth="1.2" />
          <path d="M50 12 L49 24" stroke={c.leather} strokeWidth="1.2" />
          <circle cx="49" cy="27" r="4.5" fill={c.leather} stroke={OUTLINE} strokeWidth="1.2" />
          <circle cx="32" cy="28" r="3.4" fill={c.steel} stroke={OUTLINE} strokeWidth="1" />
          <path d="M20 31 H26 M20 34 H26" stroke={c.accent} strokeWidth="1.2" />
        </>
      );
    case 10:
      return (
        <>
          <ellipse cx="32" cy="58" rx="18" ry="4" fill="rgba(0,0,0,0.28)" />
          <path d="M22 35 C24 28 30 26 36 26 C42 26 46 30 47 37 L47 55 H23 Z" fill={c.steel} stroke={OUTLINE} strokeWidth="1.2" />
          <path d="M24 38 H45 L44 50 H25 Z" fill={c.tunic} opacity="0.7" />
          <circle cx="35" cy="20" r="7" fill={c.skin} />
          <path d="M27 19 C28 10 43 10 44 19 V25 H27 Z" fill={c.steel} stroke={OUTLINE} strokeWidth="1.2" />
          <path d="M33 11 C35 4 43 4 45 8 C41 8 39 10 38 13 Z" fill={c.accent} />
          <path d="M29 19 H41 M35 15 V25" stroke={c.steelDark} strokeWidth="1.4" />
          <path d="M54 56 V8" stroke={c.wood} strokeWidth="2.8" strokeLinecap="round" />
          <path d="M54 9 L50 13 C45 14 45 22 50 23 L54 20 Z" fill={c.steel} stroke={OUTLINE} strokeWidth="1.2" />
          <path d="M54 8 L57 4" stroke={c.steel} strokeWidth="2" strokeLinecap="round" />
          <path d="M11 29 H31 L30 50 L21 58 L12 50 Z" fill={c.accent} stroke={OUTLINE} strokeWidth="1.6" />
          <path d="M21 32 V53 M14 39 H28" stroke={c.tunic} strokeWidth="1.8" />
          <circle cx="21" cy="43" r="3.4" fill={c.tunic} stroke={OUTLINE} strokeWidth="1" />
          <path d="M21 32 L14 35" stroke={c.skin} strokeWidth="3" strokeLinecap="round" />
        </>
      );
    default:
      return (
        <>
          <ellipse cx="32" cy="57" rx="16" ry="4" fill="rgba(0,0,0,0.28)" />
          <path d="M24 34 C26 28 30 26 34 26 C38 26 41 29 42 35 L43 54 H23 Z" fill={c.tunic} />
          <circle cx="33" cy="21" r="7" fill={c.skin} />
          <path d="M26 18 H40" stroke={c.steel} strokeWidth="3" strokeLinecap="round" />
        </>
      );
  }
}

export default function UnitModel({
  model,
  color = "#3b6fd4",
  accent = "#f2e3bb",
  className,
  title,
}: UnitModelProps) {
  const colors = palette(color, accent);
  return (
    <svg
      viewBox="0 0 64 64"
      className={className}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      style={{ display: "block" }}
    >
      <g stroke={OUTLINE} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
        {art(model, colors)}
      </g>
    </svg>
  );
}
