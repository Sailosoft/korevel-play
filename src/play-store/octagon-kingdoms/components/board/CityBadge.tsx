"use client";

import { getCityTierInfo } from "../../data/cities";
import { cellCenter } from "../../engine/hex";
import type { CityState, FactionDef } from "../../engine/types";
import { CoinIcon, CrownIcon, Emblem, HammerIcon, ShieldIcon } from "../ui/icons";

export interface CityBadgeProps {
  city: CityState;
  owner: FactionDef | undefined;
  selected: boolean;
  garrisonLife: number | null;
  onClick?: (cityId: string) => void;
}

export default function CityBadge({
  city,
  owner,
  selected,
  garrisonLife,
  onClick,
}: CityBadgeProps) {
  const center = cellCenter(city.x, city.y);
  const ownerName = owner?.name ?? "Neutral";
  const color = owner?.color ?? "#6d6458";
  const accent = owner?.accent ?? "#d6cdbb";
  const tier = getCityTierInfo(city.tier ?? "small");
  const isCapital = tier.id === "capital";
  const label = `${city.name}, ${tier.label}, ${ownerName}. Treasury ${city.treasury} gold, income +${city.income} (×${tier.incomeMultiplier} economy), defenders +${tier.defenseBonus} defense. Production ${
    city.productionUsed ? "spent" : "available"
  }. ${garrisonLife !== null ? `Garrison life ${garrisonLife}.` : "No garrison."}${
    city.priorityFactionId ? " Priority capital." : ""
  }`;
  return (
    <button
      type="button"
      className="ok-token"
      onClick={(event) => {
        event.stopPropagation();
        onClick?.(city.id);
      }}
      aria-label={label}
      aria-pressed={selected}
      title={label}
      style={{
        left: center.x - 30,
        top: center.y - 36,
        width: 60,
        height: 34,
        zIndex: 22,
      }}
    >
      <span
        className="flex h-full w-full flex-col justify-center gap-0.5 rounded px-1 py-0.5 text-left"
        style={{
          background:
            "linear-gradient(180deg, rgba(48,33,20,0.94) 0%, rgba(16,11,7,0.96) 100%)",
          border: `1.5px solid ${selected ? "#f4d485" : color}`,
          boxShadow: selected
            ? "0 0 0 1px #f4d485, 0 0 12px rgba(244,212,133,0.6), inset 0 1px 0 rgba(255,232,180,0.15)"
            : "0 2px 6px rgba(0,0,0,0.65), inset 0 1px 0 rgba(255,232,180,0.12)",
        }}
      >
        <span className="flex items-center gap-0.5 leading-none">
          <Emblem emblem={owner?.emblem ?? "scales"} color={color} accent={accent} size={15} />
          <CoinIcon size={10} />
          <span className="text-[10px] font-bold text-[var(--ok-gold-bright)]">
            {city.treasury}
          </span>
          <span className="text-[8px] text-[var(--ok-text-dim)]">+{city.income}</span>
          {city.priorityFactionId || isCapital ? (
            <span
              className="ml-auto"
              title={city.priorityFactionId ? "Priority capital" : "Main Capital"}
            >
              <CrownIcon size={10} />
            </span>
          ) : null}
        </span>
        <span className="flex items-center gap-0.5 leading-none">
          <span title={city.productionUsed ? "Production spent" : "Production available"}>
            <HammerIcon size={10} active={!city.productionUsed} />
          </span>
          {garrisonLife !== null ? (
            <span className="flex items-center gap-0.5" title="Garrison life">
              <ShieldIcon size={9} />
              <span className="text-[8px] font-semibold text-[var(--ok-text)]">
                {garrisonLife}
              </span>
            </span>
          ) : null}
          <span
            className="inline-block h-1.5 w-1.5 flex-none rounded-full border border-black/40"
            style={{ backgroundColor: tier.accent }}
            title={tier.label}
          />
          <span
            className="min-w-0 flex-1 truncate text-[7px]"
            style={{ color: owner ? accent : "#a89d8a" }}
          >
            {ownerName}
          </span>
        </span>
      </span>
    </button>
  );
}
