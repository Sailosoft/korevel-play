import type { EmblemId } from "../../engine/types";

interface EmblemProps {
  emblem: EmblemId;
  color: string;
  accent?: string;
  size?: number;
  className?: string;
}

export function Emblem({
  emblem,
  color,
  accent = "#f4e4bd",
  size = 22,
  className,
}: EmblemProps) {
  const stroke = "#1c130c";
  return (
    <svg
      viewBox="0 0 32 32"
      width={size}
      height={size}
      className={className}
      aria-hidden="true"
    >
      <circle cx="16" cy="16" r="14.5" fill={color} stroke={stroke} strokeWidth="1.5" />
      <g
        fill="none"
        stroke={accent}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {emblem === "crown" ? (
          <>
            <path d="M8 21 L9.5 11.5 L13 15 L16 9 L19 15 L22.5 11.5 L24 21 Z" fill={accent} />
            <path d="M9 24 H23" />
          </>
        ) : null}
        {emblem === "mountain" ? (
          <>
            <path d="M6 23 L12.5 11 L16.5 18 L19.5 14 L26 23 Z" fill={accent} />
            <path d="M10.5 15 L12.5 17 L14.5 14.5" stroke={color} />
          </>
        ) : null}
        {emblem === "eagle" ? (
          <>
            <path d="M6 12 L13 15 L16 10 L19 15 L26 12 L21 18 L24 23 L16 20 L8 23 L11 18 Z" fill={accent} />
          </>
        ) : null}
        {emblem === "scales" ? (
          <>
            <path d="M16 7 V24 M9 24 H23 M8 12 H24" />
            <path d="M8 12 L5 18 H11 Z M24 12 L21 18 H27 Z" fill={accent} />
          </>
        ) : null}
        {emblem === "horse" ? (
          <>
            <path d="M9 24 L10 16 L14 10 L18 12 L15 16 L21 16 L23 20 L19 23 L17 20 L12 22 L11 24 Z" fill={accent} />
          </>
        ) : null}
        {emblem === "leaf" ? (
          <>
            <path d="M10 23 C9 14 16 8 24 8 C24 17 18 24 10 23 Z" fill={accent} />
            <path d="M10 23 L20 12" stroke={color} />
          </>
        ) : null}
      </g>
    </svg>
  );
}

export function CoinIcon({ size = 14, className }: { size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} className={className} aria-hidden="true">
      <circle cx="8" cy="8" r="6.5" fill="#d9a63d" stroke="#5c3d12" strokeWidth="1.2" />
      <circle cx="8" cy="8" r="4" fill="none" stroke="#f6dc95" strokeWidth="0.8" />
      <path d="M8 5 V11 M6.6 6.4 H9.4" stroke="#5c3d12" strokeWidth="1" strokeLinecap="round" />
    </svg>
  );
}

export function HammerIcon({
  size = 14,
  className,
  active = true,
}: {
  size?: number;
  className?: string;
  active?: boolean;
}) {
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} className={className} aria-hidden="true">
      <g
        stroke={active ? "#3a2a17" : "#6d6252"}
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill={active ? "#e6c67a" : "transparent"}
      >
        <path d="M3 4.2 L6.4 2.6 L8.1 4.3 L6.7 5.7 L5.2 6.1 Z" />
        <path d="M6.7 5.7 L12.6 12.4" fill="none" strokeWidth="1.8" />
      </g>
    </svg>
  );
}

export function CrownIcon({ size = 13, className }: { size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} className={className} aria-hidden="true">
      <path
        d="M2 12 L3 5 L6 7.5 L8 3.5 L10 7.5 L13 5 L14 12 Z"
        fill="#f2cd78"
        stroke="#5c3d12"
        strokeWidth="1"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function CartIcon({
  size = 26,
  color = "#3b6fd4",
  className,
}: {
  size?: number;
  color?: string;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} className={className} aria-hidden="true">
      <g stroke="#22160c" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round">
        <path d="M8 23 L32 23 L29 31 L11 31 Z" fill={color} />
        <path d="M13 23 L15 14 L25 14 L27 23 Z" fill="#d7c39a" />
        <path d="M17 14 L17 23 M23 14 L23 23" stroke="#8f774a" strokeWidth="1" />
        <path d="M9 23 L5 17" />
        <circle cx="13" cy="33" r="3.4" fill="#4a3524" />
        <circle cx="27" cy="33" r="3.4" fill="#4a3524" />
      </g>
    </svg>
  );
}

export function ShieldIcon({ size = 12, className }: { size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} className={className} aria-hidden="true">
      <path
        d="M8 1.8 L13.2 3.6 V7.8 C13.2 11 10.8 13.4 8 14.4 C5.2 13.4 2.8 11 2.8 7.8 V3.6 Z"
        fill="#d6c6a2"
        stroke="#3a2a17"
        strokeWidth="1.1"
      />
    </svg>
  );
}

export function SwordsIcon({ size = 14, className }: { size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} className={className} aria-hidden="true">
      <g stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" fill="none">
        <path d="M2.5 13.5 L12.5 3.5 M10.5 2.5 L13.5 2.5 L13.5 5.5" />
        <path d="M13.5 13.5 L3.5 3.5 M5.5 2.5 L2.5 2.5 L2.5 5.5" />
        <path d="M4 9 L7 12 M12 9 L9 12" />
      </g>
    </svg>
  );
}

export function LockIcon({ size = 12, className }: { size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} className={className} aria-hidden="true">
      <rect x="3" y="7" width="10" height="7" rx="1.4" fill="currentColor" opacity="0.85" />
      <path d="M5 7 V5.2 A3 3 0 0 1 11 5.2 V7" fill="none" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

export function ChevronIcon({
  size = 12,
  direction = "right",
  className,
}: {
  size?: number;
  direction?: "left" | "right";
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 16 16"
      width={size}
      height={size}
      className={className}
      aria-hidden="true"
      style={{ transform: direction === "left" ? "rotate(180deg)" : undefined }}
    >
      <path
        d="M6 3.5 L10.5 8 L6 12.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
