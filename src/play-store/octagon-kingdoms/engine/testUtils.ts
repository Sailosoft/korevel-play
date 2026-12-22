import { BUILTIN_UNITS } from "../data/units";
import {
  buildSetupSnapshot,
  createGame,
} from "./rules";
import type {
  CityDef,
  FactionDef,
  GameSetupSnapshot,
  GameState,
  MapDef,
  SkirmishSetupInput,
  TerrainType,
  UnitDef,
} from "./types";

export function makeOpenMap(
  width: number,
  height: number,
  cities: Array<Partial<CityDef> & { id: string; x: number; y: number }>,
  terrainOverrides?: Record<string, TerrainType>,
): MapDef {
  const terrain: TerrainType[] = new Array(width * height).fill("plain");
  for (const [key, value] of Object.entries(terrainOverrides ?? {})) {
    const [x, y] = key.split(",").map(Number);
    if (x >= 0 && y >= 0 && x < width && y < height) {
      terrain[y * width + x] = value;
    }
  }
  return {
    id: "test-map",
    name: "Test Map",
    description: "Test map",
    width,
    height,
    terrain,
    cities: cities.map((city, index) => ({
      id: city.id,
      name: city.name ?? `City ${index + 1}`,
      x: city.x,
      y: city.y,
      tier: city.tier ?? "small",
      income: city.income ?? 10,
      treasury: city.treasury ?? 20,
    })),
  };
}

export function makeFaction(
  id: string,
  roster: string[],
  overrides: Partial<FactionDef> = {},
): FactionDef {
  return {
    id,
    name: overrides.name ?? id,
    theme: overrides.theme ?? "test",
    color: overrides.color ?? "#3b6fd4",
    accent: overrides.accent ?? "#ffffff",
    emblem: overrides.emblem ?? "crown",
    roster,
    ...overrides,
  };
}

export function makeUnit(id: string, overrides: Partial<UnitDef> = {}): UnitDef {
  return {
    id,
    name: overrides.name ?? id,
    model: overrides.model ?? 1,
    atk: overrides.atk ?? 2,
    def: overrides.def ?? 1,
    life: overrides.life ?? 3,
    speed: overrides.speed ?? 4,
    range: overrides.range ?? 1,
    traits: overrides.traits ?? [],
    cost: overrides.cost ?? 8,
    ...overrides,
  };
}

export function makeSetup(
  overrides: Partial<SkirmishSetupInput> & {
    map: MapDef;
    slots: SkirmishSetupInput["slots"];
  },
): GameSetupSnapshot {
  const teams = overrides.teams ?? [];
  const input: SkirmishSetupInput = {
    map: overrides.map,
    mode: overrides.mode ?? "annihilation",
    targetCityCount: overrides.targetCityCount,
    seed: overrides.seed ?? 12345,
    createdAt: overrides.createdAt ?? 1000,
    slots: overrides.slots,
    unitDefs: overrides.unitDefs ?? BUILTIN_UNITS,
    teams,
  };
  return buildSetupSnapshot(input);
}

export function makeGame(
  overrides: Partial<SkirmishSetupInput> & {
    map: MapDef;
    slots: SkirmishSetupInput["slots"];
  },
): GameState {
  return createGame(makeSetup(overrides));
}

export function cityState(state: GameState, id: string) {
  const city = state.cities.find((c) => c.id === id);
  if (!city) throw new Error(`Missing city ${id}`);
  return city;
}

export function unitState(state: GameState, id: string) {
  const unit = state.units.find((u) => u.id === id);
  if (!unit) throw new Error(`Missing unit ${id}`);
  return unit;
}
