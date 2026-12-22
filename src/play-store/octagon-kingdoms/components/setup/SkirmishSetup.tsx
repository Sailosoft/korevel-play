"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PRESET_FACTIONS } from "../../data/factions";
import { PRESET_MAPS } from "../../data/maps";
import { BUILTIN_UNITS } from "../../data/units";
import { generateRandomMap, validateMap } from "../../engine/maps";
import type { RandomMapOptions } from "../../engine/maps";
import {
  buildSetupSnapshot,
  computeTurnOrder,
  createGame,
  suggestStartingCities,
  validateGameSetup,
} from "../../engine/rules";
import type {
  FactionDef,
  MapDef,
  SkirmishSetupInput,
  UnitDef,
  VictoryMode,
} from "../../engine/types";
import { createPrefixedId, nowMs, randomSeed } from "../../ids";
import {
  useCustomFactions,
  useCustomMaps,
  useCustomUnits,
} from "../../persistence/hooks";
import type {
  CustomFactionRecord,
  CustomMapRecord,
  CustomUnitRecord,
} from "../../persistence/db";
import { createMatch } from "../../persistence/repository";
import { Banner, Button, PageHeader, Panel, SectionTitle } from "../ui";
import FactionSlotEditor, {
  TEAM_IDS,
  teamLabel,
  type SlotDraft,
} from "./FactionSlotEditor";
import MapPicker, { type MapSource } from "./MapPicker";

function toUnitDef(record: CustomUnitRecord): UnitDef {
  return {
    id: record.id,
    name: record.name,
    model: record.model,
    atk: record.atk,
    def: record.def,
    life: record.life,
    speed: record.speed,
    range: record.range,
    traits: [...record.traits],
    cost: record.cost,
    isCustom: true,
  };
}

function toFactionDef(record: CustomFactionRecord): FactionDef {
  return {
    id: record.id,
    name: record.name,
    theme: record.theme,
    color: record.color,
    accent: record.accent,
    emblem: record.emblem,
    roster: [...record.roster],
    isCustom: true,
  };
}

function toMapDef(record: CustomMapRecord): MapDef {
  return {
    id: record.id,
    name: record.name,
    description: record.description,
    width: record.width,
    height: record.height,
    terrain: [...record.terrain],
    cities: record.cities.map((city) => ({
      ...city,
      tier: city.tier ?? "small",
    })),
    isCustom: true,
  };
}

function assignSlotsCities(slots: SlotDraft[], map: MapDef): SlotDraft[] {
  const ids = suggestStartingCities(map, slots.length);
  return slots.map((slot, index) => ({
    ...slot,
    startingCityId: ids[index] ?? "",
  }));
}

function mapSignatureOf(map: MapDef): string {
  return `${map.id}|${map.width}x${map.height}|${map.cities
    .map((c) => `${c.id}:${c.tier ?? "small"}`)
    .join(",")}`;
}

function initialSlotDrafts(): SlotDraft[] {
  return assignSlotsCities(
    [
      {
        key: createPrefixedId("slot"),
        factionDefId: PRESET_FACTIONS[0].id,
        controller: "human",
        teamId: "team-1",
        startingCityId: "",
      },
      {
        key: createPrefixedId("slot"),
        factionDefId: PRESET_FACTIONS[1].id,
        controller: "ai",
        teamId: "team-2",
        startingCityId: "",
      },
    ],
    PRESET_MAPS[0],
  );
}

function modeLabel(mode: VictoryMode): string {
  switch (mode) {
    case "annihilation":
      return "Annihilation";
    case "city-target":
      return "City Target";
    case "priority-city":
      return "Priority City";
  }
}

const MODE_INFO: Record<
  VictoryMode,
  { title: string; description: string }
> = {
  annihilation: {
    title: "Annihilation",
    description:
      "Eliminate every rival faction. A faction falls when it owns no cities and has no living combat units. Last team standing wins.",
  },
  "city-target": {
    title: "City Target",
    description:
      "First team whose living factions hold at least the target number of cities wins immediately.",
  },
  "priority-city": {
    title: "Priority City",
    description:
      "Every faction's starting city is its priority capital. If an enemy captures your capital, your faction is immediately eliminated and your remaining cities become neutral.",
  },
};

export default function SkirmishSetup() {
  const router = useRouter();
  const customUnitRecords = useCustomUnits();
  const customFactionRecords = useCustomFactions();
  const customMapRecords = useCustomMaps();

  const customUnits = useMemo(
    () => customUnitRecords.map(toUnitDef),
    [customUnitRecords],
  );
  const customFactions = useMemo(
    () => customFactionRecords.map(toFactionDef),
    [customFactionRecords],
  );
  const customMaps = useMemo(
    () => customMapRecords.map(toMapDef),
    [customMapRecords],
  );

  const factionDefs = useMemo(
    () => [...PRESET_FACTIONS, ...customFactions],
    [customFactions],
  );
  const allUnitDefs = useMemo(
    () => [...BUILTIN_UNITS, ...customUnits],
    [customUnits],
  );
  const factionById = useMemo(() => {
    const record: Record<string, FactionDef> = {};
    for (const def of factionDefs) record[def.id] = def;
    return record;
  }, [factionDefs]);
  const [mapSource, setMapSource] = useState<MapSource>("presets");
  const [presetId, setPresetId] = useState<string>(PRESET_MAPS[0].id);
  const [customMapId, setCustomMapId] = useState<string>("");
  const [generatedOptions, setGeneratedOptions] = useState<RandomMapOptions>(
    () => ({
      seed: randomSeed(),
      width: 12,
      height: 9,
      cityCount: 6,
      roadDensity: 22,
      highlandDensity: 14,
      mountainDensity: 12,
      name: "Generated Realm",
    }),
  );
  const [mode, setMode] = useState<VictoryMode>("annihilation");
  const [targetCityCount, setTargetCityCount] = useState<number>(4);
  const [matchName, setMatchName] = useState("");
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);

  const effectiveCustomMapId = customMaps.some((m) => m.id === customMapId)
    ? customMapId
    : (customMaps[0]?.id ?? "");

  const generatedMap = useMemo(
    () => generateRandomMap(generatedOptions),
    [generatedOptions],
  );

  const selectedMap: MapDef | null = useMemo(() => {
    if (mapSource === "presets") {
      return PRESET_MAPS.find((map) => map.id === presetId) ?? PRESET_MAPS[0];
    }
    if (mapSource === "generated") return generatedMap;
    return customMaps.find((map) => map.id === effectiveCustomMapId) ?? null;
  }, [mapSource, presetId, generatedMap, customMaps, effectiveCustomMapId]);

  const mapValidation = useMemo(
    () =>
      selectedMap
        ? validateMap(selectedMap)
        : { valid: false, issues: [] as Array<never> },
    [selectedMap],
  );

  const mapSignature = selectedMap ? mapSignatureOf(selectedMap) : "none";
  const [slotsState, setSlotsState] = useState<{
    signature: string;
    slots: SlotDraft[];
  }>(() => ({
    signature: mapSignatureOf(PRESET_MAPS[0]),
    slots: initialSlotDrafts(),
  }));
  const slots =
    slotsState.signature === mapSignature
      ? slotsState.slots
      : selectedMap
        ? assignSlotsCities(slotsState.slots, selectedMap)
        : slotsState.slots;
  const commitSlots = (next: SlotDraft[]) => {
    setSlotsState({ signature: mapSignature, slots: next });
  };

  // Keep the city-target value sane when entering the mode.
  const handleModeChange = (nextMode: VictoryMode) => {
    setMode(nextMode);
    if (nextMode === "city-target" && selectedMap) {
      setTargetCityCount(
        Math.max(2, Math.floor(selectedMap.cities.length / 2) + 1),
      );
    }
  };

  const updateSlot = (key: string, patch: Partial<SlotDraft>) => {
    commitSlots(
      slots.map((slot) => (slot.key === key ? { ...slot, ...patch } : slot)),
    );
  };

  const removeSlot = (key: string) => {
    if (slots.length <= 2) return;
    const remaining = slots.filter((slot) => slot.key !== key);
    const teams = new Set(remaining.map((slot) => slot.teamId));
    if (teams.size < 2) {
      const used = new Set(remaining.map((slot) => slot.teamId));
      const nextTeam = TEAM_IDS.find((id) => !used.has(id)) ?? "team-2";
      remaining[remaining.length - 1] = {
        ...remaining[remaining.length - 1],
        teamId: nextTeam,
      };
    }
    commitSlots(selectedMap ? assignSlotsCities(remaining, selectedMap) : remaining);
  };

  const maxSlots = Math.min(6, selectedMap?.cities.length ?? 0);
  const addSlot = () => {
    if (slots.length >= maxSlots || slots.length >= 6) return;
    const usedFactionIds = slots.map((slot) => slot.factionDefId);
    const nextFaction =
      factionDefs.find((def) => !usedFactionIds.includes(def.id)) ??
      factionDefs[0];
    const usedTeams = slots.map((slot) => slot.teamId);
    const nextTeam =
      TEAM_IDS.find((id) => !usedTeams.includes(id)) ??
      TEAM_IDS[Math.min(TEAM_IDS.length - 1, slots.length)];
    const next: SlotDraft[] = [
      ...slots,
      {
        key: createPrefixedId("slot"),
        factionDefId: nextFaction?.id ?? PRESET_FACTIONS[0].id,
        controller: "ai",
        teamId: nextTeam,
        startingCityId: "",
      },
    ];
    commitSlots(selectedMap ? assignSlotsCities(next, selectedMap) : next);
  };

  const teams = useMemo(() => {
    const unique: string[] = [];
    for (const slot of slots) {
      if (!unique.includes(slot.teamId)) unique.push(slot.teamId);
    }
    return unique.map((id) => ({ id, name: teamLabel(id) }));
  }, [slots]);

  const resolvedSlotInputs = useMemo(() => {
    return slots.map((slot) => {
      const faction = factionById[slot.factionDefId];
      if (!faction) return null;
      return {
        faction,
        controller: slot.controller,
        teamId: slot.teamId,
        startingCityId: slot.startingCityId,
      };
    });
  }, [slots, factionById]);

  const validationErrors = useMemo(() => {
    const errors: string[] = [];
    if (!selectedMap) {
      errors.push("Choose a playable map.");
      return errors;
    }
    if (resolvedSlotInputs.some((slot) => slot === null)) {
      errors.push("Choose a faction for every slot.");
      return errors;
    }
    const slotInputs = resolvedSlotInputs.filter(
      (slot): slot is NonNullable<typeof slot> => slot !== null,
    );
    const input: SkirmishSetupInput = {
      map: selectedMap,
      mode,
      targetCityCount: mode === "city-target" ? targetCityCount : undefined,
      seed: 1,
      createdAt: 0,
      slots: slotInputs,
      unitDefs: allUnitDefs,
      teams,
    };
    try {
      const snapshot = buildSetupSnapshot(input);
      errors.push(...validateGameSetup(snapshot));
    } catch (error) {
      errors.push(
        error instanceof Error ? error.message : "Setup could not be validated.",
      );
    }
    return Array.from(new Set(errors));
  }, [
    selectedMap,
    resolvedSlotInputs,
    mode,
    targetCityCount,
    allUnitDefs,
    teams,
  ]);

  const turnOrderPreview = useMemo(() => {
    const order = computeTurnOrder(
      slots.map((slot) => ({ factionId: slot.key, teamId: slot.teamId })),
    );
    return order
      .map((key) => slots.find((slot) => slot.key === key))
      .filter((slot): slot is SlotDraft => Boolean(slot))
      .map((slot) => {
        const faction = factionById[slot.factionDefId];
        const city = selectedMap?.cities.find(
          (c) => c.id === slot.startingCityId,
        );
        return {
          key: slot.key,
          name: faction?.name ?? slot.factionDefId,
          color: faction?.color ?? "#888",
          team: teamLabel(slot.teamId),
          controller: slot.controller === "human" ? "Human" : "AI",
          city: city?.name ?? "No city",
        };
      });
  }, [slots, factionById, selectedMap]);

  const usedCities = slots.map((slot) => slot.startingCityId);
  const targetsByTeamStart = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const slot of slots) {
      counts[slot.teamId] = (counts[slot.teamId] ?? 0) + 1;
    }
    return counts;
  }, [slots]);

  const handleStart = async () => {
    if (starting || validationErrors.length > 0 || !selectedMap) return;
    setStarting(true);
    setStartError(null);
    try {
      const slotInputs = resolvedSlotInputs.filter(
        (slot): slot is NonNullable<typeof slot> => slot !== null,
      );
      const seed = randomSeed();
      const snapshot = buildSetupSnapshot({
        map: selectedMap,
        mode,
        targetCityCount: mode === "city-target" ? targetCityCount : undefined,
        seed,
        createdAt: nowMs(),
        slots: slotInputs,
        unitDefs: allUnitDefs,
        teams,
      });
      const initialState = createGame(snapshot);
      const name =
        matchName.trim() || `${selectedMap.name} — ${modeLabel(mode)}`;
      const { matchId } = await createMatch({ name, initialState });
      router.push(
        `/play-store/octagon-kingdoms/play?match=${encodeURIComponent(matchId)}`,
      );
    } catch (error) {
      setStartError(
        error instanceof Error ? error.message : "Could not start the skirmish.",
      );
    } finally {
      setStarting(false);
    }
  };

  const currentMapIssues = mapValidation.issues;
  const maxTeamStart = Math.max(0, ...Object.values(targetsByTeamStart));

  return (
    <div className="ok-root flex flex-col gap-5">
      <PageHeader
        eyebrow="War Council"
        title="New Skirmish"
        description="Choose a map, victory condition, factions, controllers, and teams. All custom content is snapshotted into the match."
        actions={
          <Link href="/play-store/octagon-kingdoms" className="ok-btn">
            Back to Hub
          </Link>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="flex flex-col gap-4">
          <Panel>
            <SectionTitle>Map</SectionTitle>
            <div className="mt-3">
              <MapPicker
                source={mapSource}
                onSourceChange={setMapSource}
                presetId={presetId}
                onPresetChange={setPresetId}
                customMapId={effectiveCustomMapId}
                onCustomMapChange={setCustomMapId}
                customMaps={customMapRecords}
                generatedOptions={generatedOptions}
                onGeneratedChange={setGeneratedOptions}
                onReroll={() =>
                  setGeneratedOptions((prev) => ({
                    ...prev,
                    seed: randomSeed(),
                  }))
                }
                selectedMap={selectedMap}
                issues={currentMapIssues}
              />
            </div>
          </Panel>

          <Panel>
            <SectionTitle>Victory Condition</SectionTitle>
            <div className="mt-3 grid gap-2 sm:grid-cols-3">
              {(Object.keys(MODE_INFO) as VictoryMode[]).map((id) => {
                const info = MODE_INFO[id];
                const active = mode === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleModeChange(id)}
                    className={`rounded border p-2.5 text-left transition ${
                      active
                        ? "border-[var(--ok-gold)] bg-[rgba(214,169,72,0.12)]"
                        : "border-[var(--ok-border)] bg-black/15 hover:border-[var(--ok-gold-dim)]"
                    }`}
                  >
                    <span className="block text-xs font-bold text-[var(--ok-gold-bright)]">
                      {info.title}
                    </span>
                    <span className="mt-1 block text-[10px] leading-4 text-[var(--ok-text-dim)]">
                      {info.description}
                    </span>
                  </button>
                );
              })}
            </div>
            {mode === "city-target" ? (
              <div className="mt-3 flex flex-wrap items-end gap-3 rounded border border-[var(--ok-border)] bg-black/20 p-3">
                <label className="text-[11px]">
                  <span className="ok-label">Target city count</span>
                  <input
                    className="ok-input w-28"
                    type="number"
                    min={2}
                    value={Number.isFinite(targetCityCount) ? targetCityCount : ""}
                    onChange={(event) =>
                      setTargetCityCount(Number(event.target.value))
                    }
                  />
                </label>
                <p className="max-w-md text-[10px] leading-4 text-[var(--ok-text-dim)]">
                  Default majority is {selectedMap ? Math.floor(selectedMap.cities.length / 2) + 1 : "—"}.
                  Must be at least 2 and greater than the largest team&apos;s
                  starting city count ({maxTeamStart}).
                </p>
              </div>
            ) : null}
            {mode === "priority-city" ? (
              <p className="mt-3 text-[10px] leading-4 text-[var(--ok-text-dim)]">
                Each starting city is marked as its faction&apos;s priority
                capital (crown badge). Capturing an enemy capital eliminates
                that faction immediately.
              </p>
            ) : null}
          </Panel>

          <div className="flex flex-col gap-3">
            <Panel>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <SectionTitle>Faction Slots</SectionTitle>
                  <p className="mt-1 text-[10px] text-[var(--ok-text-dim)]">
                    {slots.length} of {Math.max(2, maxSlots)} slots · at least
                    two teams required. All-AI matches are allowed and run
                    automatically for spectating. Teammates share victory and
                    treat each other as friendly.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    onClick={() =>
                      selectedMap &&
                      commitSlots(assignSlotsCities(slots, selectedMap))
                    }
                    disabled={!selectedMap}
                  >
                    Auto-assign cities
                  </Button>
                  <Button
                    variant="primary"
                    onClick={addSlot}
                    disabled={slots.length >= maxSlots || slots.length >= 6}
                  >
                    Add Slot
                  </Button>
                </div>
              </div>
              {slots.length >= maxSlots && slots.length < 6 ? (
                <p className="mt-2 text-[10px] text-[#ffeab8]">
                  This map has only {selectedMap?.cities.length ?? 0} cities, so
                  it supports at most {maxSlots} starting slots.
                </p>
              ) : null}
            </Panel>

            <div className="flex flex-col gap-3">
              {slots.map((slot, index) => (
                <FactionSlotEditor
                  key={slot.key}
                  slot={slot}
                  index={index}
                  slotCount={slots.length}
                  factionDefs={factionDefs}
                  unitDefs={allUnitDefs}
                  map={selectedMap ?? PRESET_MAPS[0]}
                  usedCities={usedCities}
                  onChange={(patch) => updateSlot(slot.key, patch)}
                  onRemove={() => removeSlot(slot.key)}
                  canRemove={slots.length > 2}
                />
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-4">
          <Panel className="sticky top-4 flex flex-col gap-3">
            <SectionTitle>Campaign</SectionTitle>
            <label className="text-[11px]">
              <span className="ok-label">Match name (optional)</span>
              <input
                className="ok-input"
                value={matchName}
                placeholder={
                  selectedMap
                    ? `${selectedMap.name} — ${modeLabel(mode)}`
                    : "Skirmish"
                }
                onChange={(event) => setMatchName(event.target.value)}
              />
            </label>

            <div>
              <p className="ok-label">Turn Order</p>
              <ol className="flex flex-col gap-1">
                {turnOrderPreview.map((entry, index) => (
                  <li
                    key={entry.key}
                    className="flex items-center justify-between gap-2 rounded border border-[var(--ok-border)] bg-black/20 px-2 py-1 text-[10px]"
                  >
                    <span className="flex items-center gap-1.5">
                      <span className="text-[var(--ok-text-dim)]">
                        {index + 1}.
                      </span>
                      <span
                        className="inline-block h-2 w-2 rounded-full"
                        style={{ backgroundColor: entry.color }}
                      />
                      <span className="font-semibold text-[var(--ok-text)]">
                        {entry.name}
                      </span>
                    </span>
                    <span className="text-[var(--ok-text-dim)]">
                      {entry.team} · {entry.controller} · {entry.city}
                    </span>
                  </li>
                ))}
              </ol>
              <p className="mt-1 text-[9px] leading-4 text-[var(--ok-text-dim)]">
                Team games alternate teams as evenly as possible; solo games keep
                slot order.
              </p>
            </div>

            {validationErrors.length > 0 ? (
              <ul className="flex flex-col gap-1 text-[10px] text-[#ffb3a8]">
                {validationErrors.map((error) => (
                  <li
                    key={error}
                    className="rounded border border-[#a8453c] bg-[rgba(150,40,32,0.2)] px-2 py-1"
                  >
                    {error}
                  </li>
                ))}
              </ul>
            ) : (
              <Banner kind="success">Setup is ready. The first faction begins.</Banner>
            )}

            {startError ? (
              <Banner kind="error" role="alert">
                {startError}
              </Banner>
            ) : null}

            <Button
              variant="primary"
              onClick={() => {
                void handleStart();
              }}
              disabled={starting || validationErrors.length > 0 || !selectedMap}
            >
              {starting ? "Starting…" : "Start Skirmish"}
            </Button>

            <p className="text-[10px] leading-4 text-[var(--ok-text-dim)]">
              Each faction starts with the cheapest unit in its roster on its
              starting city. Starting-city defaults prefer map Main Capitals,
              then large cities, then small towns. City tiers set economy,
              fortification defense, and territory radius. A match id is created
              so you can resume or replay it.
            </p>
          </Panel>
        </div>
      </div>
    </div>
  );
}
