"use client";

import { getCityTierInfo } from "../../data/cities";
import type { FactionDef, MapDef, UnitDef } from "../../engine/types";
import type { Controller } from "../../engine/types";
import UnitModel from "../board/UnitModel";
import { Button } from "../ui";
import { Emblem } from "../ui/icons";

export interface SlotDraft {
  key: string;
  factionDefId: string;
  controller: Controller;
  teamId: string;
  startingCityId: string;
}

export function teamLabel(teamId: string): string {
  const suffix = teamId.replace(/^team-/, "");
  return `Team ${suffix || "?"}`;
}

export const TEAM_IDS = ["team-1", "team-2", "team-3", "team-4", "team-5", "team-6"];

export interface FactionSlotEditorProps {
  slot: SlotDraft;
  index: number;
  slotCount: number;
  factionDefs: FactionDef[];
  unitDefs: UnitDef[];
  map: MapDef;
  usedCities: string[];
  onChange: (patch: Partial<SlotDraft>) => void;
  onRemove: () => void;
  canRemove: boolean;
}

export default function FactionSlotEditor({
  slot,
  index,
  factionDefs,
  unitDefs,
  map,
  usedCities,
  onChange,
  onRemove,
  canRemove,
}: FactionSlotEditorProps) {
  const faction = factionDefs.find((f) => f.id === slot.factionDefId);
  const unitById: Record<string, UnitDef> = {};
  for (const def of unitDefs) unitById[def.id] = def;
  const otherUsed = usedCities.filter((id) => id !== slot.startingCityId);
  const presets = factionDefs.filter((f) => !f.isCustom);
  const customs = factionDefs.filter((f) => f.isCustom);

  return (
    <div
      className="ok-panel p-3"
      style={{
        borderLeft: `4px solid ${faction?.color ?? "#6d5232"}`,
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Emblem
            emblem={faction?.emblem ?? "crown"}
            color={faction?.color ?? "#6d6458"}
            accent={faction?.accent}
            size={24}
          />
          <div>
            <h3 className="text-sm font-bold text-[var(--ok-text)]">
              Slot {index + 1}: {faction?.name ?? "Choose faction"}
            </h3>
            <p className="text-[10px] text-[var(--ok-text-dim)]">
              {faction?.theme || "Pick a preset or custom faction"}
            </p>
          </div>
        </div>
        <Button
          variant="danger"
          className="px-2 py-1 text-[10px]"
          onClick={onRemove}
          disabled={!canRemove}
          aria-label={`Remove slot ${index + 1}`}
        >
          Remove
        </Button>
      </div>

      <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        <label className="text-[11px]">
          <span className="ok-label">Faction</span>
          <select
            className="ok-select"
            value={slot.factionDefId}
            onChange={(event) => onChange({ factionDefId: event.target.value })}
          >
            <optgroup label="Presets">
              {presets.map((def) => (
                <option key={def.id} value={def.id}>
                  {def.name}
                </option>
              ))}
            </optgroup>
            {customs.length > 0 ? (
              <optgroup label="Custom">
                {customs.map((def) => (
                  <option key={def.id} value={def.id}>
                    {def.name}
                  </option>
                ))}
              </optgroup>
            ) : null}
          </select>
        </label>
        <label className="text-[11px]">
          <span className="ok-label">Controller</span>
          <select
            className="ok-select"
            value={slot.controller}
            onChange={(event) =>
              onChange({ controller: event.target.value as Controller })
            }
          >
            <option value="human">Human</option>
            <option value="ai">AI</option>
          </select>
        </label>
        <label className="text-[11px]">
          <span className="ok-label">Team</span>
          <select
            className="ok-select"
            value={slot.teamId}
            onChange={(event) => onChange({ teamId: event.target.value })}
          >
            {TEAM_IDS.map((teamId) => (
              <option key={teamId} value={teamId}>
                {teamLabel(teamId)}
              </option>
            ))}
          </select>
        </label>
        <label className="text-[11px]">
          <span className="ok-label">Starting city (capital)</span>
          <select
            className="ok-select"
            value={slot.startingCityId}
            onChange={(event) =>
              onChange({ startingCityId: event.target.value })
            }
          >
            {slot.startingCityId === "" ? (
              <option value="">No city available</option>
            ) : null}
            {map.cities.map((city) => (
              <option
                key={city.id}
                value={city.id}
                disabled={otherUsed.includes(city.id)}
              >
                {city.name} ({city.x},{city.y}) ·{" "}
                {getCityTierInfo(city.tier ?? "small").label}
                {otherUsed.includes(city.id) ? " — used" : ""}
              </option>
            ))}
          </select>
        </label>
      </div>

      {faction ? (
        <div className="mt-3">
          <p className="ok-label">Roster Preview</p>
          <ul className="flex flex-wrap gap-1.5">
            {faction.roster.map((unitId) => {
              const def = unitById[unitId];
              if (!def) {
                return (
                  <li
                    key={unitId}
                    className="rounded border border-[#a8453c] px-2 py-1 text-[10px] text-[#ffb3a8]"
                  >
                    Missing unit {unitId}
                  </li>
                );
              }
              return (
                <li
                  key={unitId}
                  className="flex items-center gap-1.5 rounded border border-[var(--ok-border)] bg-black/20 px-1.5 py-1 text-[10px]"
                  title={`${def.name}: Atk ${def.atk}, Def ${def.def}, Life ${def.life}, Speed ${def.speed}, Range ${def.range}, Cost ${def.cost}`}
                >
                  <UnitModel
                    model={def.model}
                    color={faction.color}
                    accent={faction.accent}
                    className="h-7 w-7"
                  />
                  <span>
                    <span className="block font-semibold text-[var(--ok-text)]">
                      {def.name}
                    </span>
                    <span className="block text-[var(--ok-text-dim)]">
                      {def.cost}g
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
