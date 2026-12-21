"use client";

import { unitDefOf } from "../../engine/movement";
import { unitTraitLabels } from "../../data/units";
import type { GameState, UnitState } from "../../engine/types";
import { Button, SectionTitle, StatPips } from "../ui";
import UnitModel from "../board/UnitModel";

export default function UnitPanel({
  state,
  unit,
  canCommand,
  onWait,
  onClear,
  readOnly = false,
}: {
  state: GameState;
  unit: UnitState;
  canCommand: boolean;
  onWait: () => void;
  onClear: () => void;
  readOnly?: boolean;
}) {
  const def = unitDefOf(state, unit);
  const faction = state.setup.factions[unit.factionId];
  const traits = unitTraitLabels(def);
  const done = unit.hasActed;
  const canWait = canCommand && !done;
  return (
    <section className="ok-panel p-4">
      <div className="flex items-center justify-between gap-2">
        <SectionTitle>Unit</SectionTitle>
        <Button variant="ghost" onClick={onClear}>
          Close
        </Button>
      </div>
      <div className="mt-2 flex items-start gap-3">
        <div
          className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border-2"
          style={{
            borderColor: faction?.color ?? "#888",
            backgroundColor: "rgba(0,0,0,0.35)",
          }}
        >
          <UnitModel
            model={def.model}
            color={faction?.color}
            accent={faction?.accent}
            className="h-14 w-14"
            title={def.name}
          />
        </div>
        <div className="min-w-0 flex-1 text-xs">
          <p className="text-sm font-bold text-[var(--ok-text)]">{def.name}</p>
          <p className="text-[11px]" style={{ color: faction?.accent ?? "#bbb" }}>
            {faction?.name ?? unit.factionId}
          </p>
          <div className="mt-1 flex items-center gap-2">
            <StatPips value={unit.life} max={unit.maxLife} />
            <span className="text-[11px] text-[var(--ok-text-dim)]">
              Life {unit.life}/{unit.maxLife}
            </span>
          </div>
          <p className="mt-1 text-[11px] text-[var(--ok-text-dim)]">
            Atk {def.atk} · Def {def.def} · Speed {def.speed} · Range {def.range} · Cost{" "}
            {def.cost}
          </p>
          {traits.length > 0 ? (
            <div className="mt-1 flex flex-wrap gap-1">
              {traits.map((trait) => (
                <span key={trait} className="ok-chip">
                  {trait}
                </span>
              ))}
            </div>
          ) : null}
        </div>
      </div>
      <p className="mt-2 text-[11px] text-[var(--ok-text-dim)]">
        Position ({unit.x},{unit.y}) ·{" "}
        {done
          ? "Finished acting this turn"
          : unit.hasMoved
            ? "Moved this turn · may still attack"
            : "Ready to move and attack"}
      </p>
      {readOnly ? (
        <p className="mt-2 text-[11px] text-[var(--ok-text-dim)]">
          Replay is read-only. Use the timeline controls to move through
          recorded commands.
        </p>
      ) : canCommand ? (
        <div className="mt-3 flex flex-wrap gap-2">
          <Button onClick={onWait} disabled={!canWait}>
            Wait
          </Button>
          <span className="self-center text-[10px] text-[var(--ok-text-dim)]">
            {done
              ? "This unit is done for the turn."
              : "Click a blue tile to move or a red target to attack."}
          </span>
        </div>
      ) : (
        <p className="mt-2 text-[11px] text-[var(--ok-text-dim)]">
          {unit.factionId === state.activeFactionId
            ? "Orders are disabled during AI turns."
            : "Enemy or allied unit. Select one of your units to attack."}
        </p>
      )}
    </section>
  );
}
