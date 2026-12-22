"use client";

import type { CSSProperties } from "react";
import { cellCenter } from "../../engine/hex";
import type { GameEvent, GameState } from "../../engine/types";
import { ShieldIcon } from "../ui/icons";
import UnitModel from "./UnitModel";

export type AttackFxEvent = Extract<GameEvent, { type: "attack" }>;

export default function AttackAnimation({
  state,
  event,
}: {
  state: GameState;
  event: AttackFxEvent;
}) {
  const attackerDef = state.setup.units[event.attackerDefId];
  const attackerFaction = state.setup.factions[event.attackerFactionId];
  const targetFaction = state.setup.factions[event.targetFactionId];
  const targetDef = event.targetDefId
    ? state.setup.units[event.targetDefId]
    : null;
  const from = cellCenter(event.attackerPos.x, event.attackerPos.y);
  const to = cellCenter(event.targetPos.x, event.targetPos.y);
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  const defended = event.outcome === "defender";
  const tie = event.outcome === "tie";
  const targetName = event.targetIsCaravan
    ? "Caravan"
    : (targetDef?.name ?? "Unit");
  const heading = defended
    ? "DEFENDED"
    : tie
      ? "CLASH"
      : "TARGET HIT";
  const defenderColor = targetFaction?.color ?? "#9fd4ff";

  return (
    <div
      className={`ok-attack-fx-layer ${defended ? "ok-attack-defended" : ""}`}
      aria-hidden="true"
    >
      <div
        className="ok-attack-lunge"
        style={
          {
            left: from.x,
            top: from.y,
            "--ok-dx": `${dx}px`,
            "--ok-dy": `${dy}px`,
          } as CSSProperties
        }
      >
        <div
          className="ok-attack-lunge-body"
          style={{ borderColor: attackerFaction?.color ?? "#d6a948" }}
        >
          <UnitModel
            model={attackerDef?.model ?? 1}
            color={attackerFaction?.color}
            accent={attackerFaction?.accent}
            className="h-full w-full"
          />
        </div>
      </div>

      <svg
        className="ok-attack-slash"
        viewBox="0 0 100 100"
        style={
          {
            left: to.x - 48,
            top: to.y - 48,
            "--ok-angle": `${angle}deg`,
          } as CSSProperties
        }
      >
        <path className="ok-attack-slash-main" d="M8 82 Q44 38 92 14" />
        <path className="ok-attack-slash-sub" d="M26 92 Q58 56 90 30" />
      </svg>

      {defended ? (
        <div
          className="ok-attack-shield"
          style={{ left: to.x - 26, top: to.y - 26 }}
        >
          <ShieldIcon size={52} />
        </div>
      ) : (
        <div
          className={`ok-attack-impact ${tie ? "ok-attack-impact-tie" : ""}`}
          style={{ left: to.x - 32, top: to.y - 32 }}
        />
      )}

      <div
        className="ok-attack-label"
        style={{
          left: to.x,
          top: to.y - 46,
          borderColor: defended ? defenderColor : "#ff9a8a",
        }}
      >
        <span className="ok-attack-label-title">
          {heading} · {targetName}
        </span>
        <span className="ok-attack-label-dice">
          d6 {event.attackerDie}×{event.attackMult}={event.attackerTotal} vs d6{" "}
          {event.defenderDie}×{event.defenseMult}={event.defenderTotal}
        </span>
        {event.targetDied ? (
          <span className="ok-attack-label-result">Target destroyed</span>
        ) : null}
        {event.attackerDied ? (
          <span className="ok-attack-label-result">Attacker lost</span>
        ) : null}
      </div>
    </div>
  );
}
