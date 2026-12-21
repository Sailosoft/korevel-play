"use client";

import type { FactionDef, UnitDef, UnitState } from "../../engine/types";
import { cx } from "../ui";
import UnitModel from "./UnitModel";

export interface UnitTokenProps {
  unit: UnitState;
  def: UnitDef;
  faction: FactionDef | undefined;
  selected: boolean;
  left: number;
  top: number;
  size?: number;
  onClick?: (unitId: string) => void;
}

export default function UnitToken({
  unit,
  def,
  faction,
  selected,
  left,
  top,
  size = 42,
  onClick,
}: UnitTokenProps) {
  const color = faction?.color ?? "#888888";
  const accent = faction?.accent ?? "#f0e3c8";
  const done = unit.hasActed;
  const label = `${def.name}, ${faction?.name ?? "Unknown faction"}, life ${unit.life} of ${unit.maxLife}, at (${unit.x}, ${unit.y})${
    done ? ", finished acting this turn" : unit.hasMoved ? ", moved this turn" : ""
  }`;
  return (
    <button
      type="button"
      className={cx("ok-token", selected && "ok-token-selected")}
      onClick={(event) => {
        event.stopPropagation();
        onClick?.(unit.id);
      }}
      aria-label={label}
      aria-pressed={selected}
      title={label}
      style={{
        left,
        top,
        width: size,
        height: size,
        zIndex: selected ? 34 : 30,
        opacity: done ? 0.55 : 1,
      }}
    >
      <span
        className="relative flex h-full w-full items-center justify-center rounded-full"
        style={{
          background:
            "radial-gradient(circle at 35% 28%, rgba(255,235,190,0.16), transparent 55%), linear-gradient(180deg, rgba(42,29,18,0.95) 0%, rgba(13,9,6,0.96) 100%)",
          border: `2px solid ${color}`,
          boxShadow: selected
            ? "0 0 0 2px #f4d485, 0 0 14px rgba(244,212,133,0.7), inset 0 1px 0 rgba(255,232,180,0.16)"
            : "0 2px 6px rgba(0,0,0,0.7), inset 0 1px 0 rgba(255,232,180,0.12)",
        }}
      >
        <UnitModel
          model={def.model}
          color={color}
          accent={accent}
          className="h-[86%] w-[86%]"
        />
        <span
          className="absolute -bottom-1 left-1/2 flex -translate-x-1/2 items-center gap-0.5 rounded-full px-1 py-0.5"
          style={{ backgroundColor: "rgba(0,0,0,0.75)" }}
        >
          {Array.from({ length: unit.maxLife }, (_, index) => (
            <span
              key={index}
              className="inline-block h-1 w-1 rounded-full"
              style={{
                backgroundColor:
                  index < unit.life ? "#8fe07b" : "rgba(255,255,255,0.2)",
              }}
            />
          ))}
        </span>
      </span>
    </button>
  );
}
