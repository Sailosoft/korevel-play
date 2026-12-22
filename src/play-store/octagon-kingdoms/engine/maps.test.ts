import { describe, expect, test } from "bun:test";
import { PRESET_MAPS } from "../data/maps";
import {
  clampRandomMapOptions,
  generateRandomMap,
  terrainAt,
  validateMap,
} from "./maps";
import { makeOpenMap } from "./testUtils";
import type { RandomMapOptions } from "./maps";

const baseOptions: RandomMapOptions = {
  seed: 42,
  width: 12,
  height: 10,
  cityCount: 6,
  roadDensity: 25,
  highlandDensity: 15,
  mountainDensity: 10,
};

describe("preset maps", () => {
  test("every preset validates cleanly and includes capitals, large cities, and towns", () => {
    for (const map of PRESET_MAPS) {
      const result = validateMap(map);
      expect(result.issues.filter((i) => i.severity === "error")).toEqual([]);
      expect(result.valid).toBe(true);
      expect(map.cities.filter((city) => city.tier === "capital").length).toBeGreaterThanOrEqual(6);
      expect(map.cities.some((city) => city.tier === "large")).toBe(true);
      expect(map.cities.some((city) => city.tier === "small")).toBe(true);
    }
  });
});

describe("map validator", () => {
  test("rejects cities on mountains, bad dimensions, and disconnected cities", () => {
    const mountainCity = makeOpenMap(6, 6, [
      { id: "a", x: 1, y: 1 },
      { id: "b", x: 3, y: 3 },
    ]);
    mountainCity.terrain[1 * 6 + 1] = "mountain";
    expect(validateMap(mountainCity).valid).toBe(false);

    const tiny = makeOpenMap(4, 4, [
      { id: "a", x: 1, y: 1 },
      { id: "b", x: 2, y: 2 },
    ]);
    expect(validateMap(tiny).valid).toBe(false);

    const overrides: Record<string, "mountain"> = {};
    // Vertical wall at x=3 isolates the right side.
    for (let y = 0; y < 6; y += 1) overrides[`3,${y}`] = "mountain";
    const cut = makeOpenMap(
      6,
      6,
      [
        { id: "a", x: 1, y: 1 },
        { id: "b", x: 4, y: 1 },
      ],
      overrides,
    );
    expect(validateMap(cut).valid).toBe(false);

    const overlap = makeOpenMap(6, 6, [
      { id: "a", x: 1, y: 1 },
      { id: "b", x: 1, y: 1 },
    ]);
    expect(validateMap(overlap).valid).toBe(false);

    const badTier = makeOpenMap(6, 6, [
      { id: "a", x: 1, y: 1 },
      { id: "b", x: 4, y: 4 },
    ]);
    badTier.cities[0].tier = "mega" as never;
    expect(validateMap(badTier).valid).toBe(false);
  });
});

describe("random map generator", () => {
  test("is deterministic for the same seed and options", () => {
    const left = generateRandomMap({ ...baseOptions });
    const right = generateRandomMap({ ...baseOptions });
    expect(JSON.stringify(left)).toBe(JSON.stringify(right));
    const different = generateRandomMap({ ...baseOptions, seed: 43 });
    expect(JSON.stringify(different)).not.toBe(JSON.stringify(left));
  });

  test("invariants hold across seeds and sizes", () => {
    const cases: RandomMapOptions[] = [
      baseOptions,
      { ...baseOptions, seed: 7, width: 6, height: 6, cityCount: 2 },
      { ...baseOptions, seed: 99, width: 16, height: 12, cityCount: 8 },
      { ...baseOptions, seed: 2024, width: 20, height: 20, cityCount: 10, roadDensity: 40 },
      { ...baseOptions, seed: 5, width: 10, height: 8, cityCount: 4, mountainDensity: 30 },
    ];
    for (const options of cases) {
      const map = generateRandomMap(options);
      const validation = validateMap(map);
      expect(validation.issues.filter((i) => i.severity === "error")).toEqual([]);
      expect(validation.valid).toBe(true);
      expect(map.width).toBe(options.width);
      expect(map.height).toBe(options.height);
      expect(map.cities).toHaveLength(options.cityCount);
      const names = new Set(map.cities.map((c) => c.name));
      expect(names.size).toBe(map.cities.length);
      for (const city of map.cities) {
        expect(terrainAt(map, city.x, city.y)).not.toBe("mountain");
        expect(city.income).toBe(10);
        expect(city.treasury).toBe(20);
      }
    }
  });

  test("assigns capital, large, and small tiers across generated maps", () => {
    const map = generateRandomMap({ ...baseOptions, cityCount: 8, seed: 77 });
    const counts = { capital: 0, large: 0, small: 0 };
    for (const city of map.cities) counts[city.tier] += 1;
    expect(counts).toEqual({ capital: 4, large: 2, small: 2 });
    const pair = generateRandomMap({ ...baseOptions, cityCount: 2, seed: 12 });
    expect(pair.cities.map((city) => city.tier)).toEqual(["capital", "capital"]);
  });

  test("clamps options and rejects nothing silently", () => {
    const clamped = clampRandomMapOptions({
      ...baseOptions,
      width: 1,
      height: 100,
      cityCount: 0,
      roadDensity: -5,
      highlandDensity: 900,
      mountainDensity: 20.4,
    });
    expect(clamped.width).toBe(6);
    expect(clamped.height).toBe(20);
    expect(clamped.cityCount).toBe(2);
    expect(clamped.roadDensity).toBe(0);
    expect(clamped.highlandDensity).toBe(100);
    expect(clamped.mountainDensity).toBe(20);
  });
});
