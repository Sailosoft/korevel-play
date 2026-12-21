"use client";

import type { CaravanState, FactionDef } from "../../engine/types";
import { CartIcon, CoinIcon } from "../ui/icons";

export interface CaravanTokenProps {
  caravans: CaravanState[];
  faction: FactionDef | undefined;
  selected: boolean;
  left: number;
  top: number;
  onClick?: (caravanId: string) => void;
}

export default function CaravanToken({
  caravans,
  faction,
  selected,
  left,
  top,
  onClick,
}: CaravanTokenProps) {
  if (caravans.length === 0) return null;
  const color = faction?.color ?? "#888888";
  const cargo = caravans.reduce((total, caravan) => total + caravan.cargo, 0);
  const first = caravans[0];
  const ownerName = faction?.name ?? "Unknown faction";
  const label = `${caravans.length} ${ownerName} caravan${caravans.length === 1 ? "" : "s"} at (${first.x}, ${first.y}), ${cargo} gold total, life ${caravans
    .map((caravan) => caravan.life)
    .join(", ")}`;
  return (
    <button
      type="button"
      className="ok-token"
      onClick={(event) => {
        event.stopPropagation();
        onClick?.(first.id);
      }}
      aria-label={label}
      aria-pressed={selected}
      title={label}
      style={{
        left,
        top,
        width: 36,
        height: 34,
        zIndex: selected ? 33 : 24,
      }}
    >
      <span
        className="relative flex h-full w-full items-center justify-center rounded"
        style={{
          background:
            "linear-gradient(180deg, rgba(48,33,20,0.94) 0%, rgba(16,11,7,0.96) 100%)",
          border: `1.5px solid ${selected ? "#f4d485" : color}`,
          boxShadow: selected
            ? "0 0 0 1px #f4d485, 0 0 12px rgba(244,212,133,0.55), inset 0 1px 0 rgba(255,232,180,0.15)"
            : "0 2px 6px rgba(0,0,0,0.65), inset 0 1px 0 rgba(255,232,180,0.12)",
        }}
      >
        <CartIcon size={27} color={color} />
        <span className="absolute -right-1 -top-1 flex items-center gap-0.5 rounded-full bg-black/80 px-1 text-[8px] font-bold text-[var(--ok-gold-bright)]">
          <CoinIcon size={8} />
          {cargo}
        </span>
        {caravans.length > 1 ? (
          <span className="absolute -left-1 -top-1 rounded-full bg-black/85 px-1 text-[8px] font-bold text-white">
            ×{caravans.length}
          </span>
        ) : null}
        <span className="absolute -bottom-1 left-1/2 flex -translate-x-1/2 gap-0.5 rounded-full bg-black/80 px-1 py-0.5">
          {Array.from({ length: first.maxLife }, (_, index) => (
            <span
              key={index}
              className="inline-block h-1 w-1 rounded-full"
              style={{
                backgroundColor:
                  index < first.life ? "#8fe07b" : "rgba(255,255,255,0.2)",
              }}
            />
          ))}
        </span>
      </span>
    </button>
  );
}
