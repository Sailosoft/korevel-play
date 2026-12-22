"use client";

import type { CSSProperties } from "react";
import { MOVE_ANIMATION_MS } from "../../animation";
import { cellCenter } from "../../engine/hex";
import type { GameEvent, GameState } from "../../engine/types";
import UnitModel from "./UnitModel";

export type MoveFxEvent = Extract<GameEvent, { type: "move" }>;

export default function MoveAnimation({
  seq,
  state,
  event,
}: {
  seq: number;
  state: GameState;
  event: MoveFxEvent;
}) {
  const unit = state.units.find((candidate) => candidate.id === event.unitId);
  if (!unit) return null;
  const def = state.setup.units[unit.defId];
  const faction = state.setup.factions[unit.factionId];
  const rawPath =
    event.path && event.path.length > 1
      ? event.path
      : [event.from, event.to];
  const points = rawPath.map((coord) => cellCenter(coord.x, coord.y));
  const size = 40;
  const animationName = `ok-move-path-${seq}`;
  const keyframes = points
    .map((point, index) => {
      const pct = Math.round((index / Math.max(1, points.length - 1)) * 100);
      return `${pct}% { transform: translate(${(point.x - size / 2).toFixed(2)}px, ${(point.y - size / 2).toFixed(2)}px); }`;
    })
    .join("\n");
  const color = faction?.color ?? "#d6a948";
  const accent = faction?.accent ?? "#f1e5cd";

  return (
    <div className="ok-move-fx-layer" aria-hidden="true">
      <style>{`@keyframes ${animationName} { ${keyframes} }`}</style>
      <div
        className="ok-move-clone"
        style={
          {
            width: size,
            height: size,
            animation: `${animationName} ${MOVE_ANIMATION_MS}ms cubic-bezier(0.35, 0.05, 0.3, 1) both`,
          } as CSSProperties
        }
      >
        <div
          className="ok-move-clone-body"
          style={{ borderColor: color }}
        >
          <UnitModel
            model={def?.model ?? 1}
            color={color}
            accent={accent}
            className="h-[86%] w-[86%]"
          />
          <span className="ok-move-life-pips">
            {Array.from({ length: unit.maxLife }, (_, index) => (
              <span
                key={index}
                className="ok-move-life-pip"
                style={{
                  backgroundColor:
                    index < unit.life ? "#8fe07b" : "rgba(255,255,255,0.2)",
                }}
              />
            ))}
          </span>
        </div>
      </div>
    </div>
  );
}
