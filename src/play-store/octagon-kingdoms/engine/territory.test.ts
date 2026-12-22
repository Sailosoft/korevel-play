import { describe, expect, test } from "bun:test";
import { computeTerritoryControl } from "./territory";
import { cityState, makeFaction, makeGame, makeOpenMap } from "./testUtils";
import type { GameState } from "./types";

const MAP_WIDTH = 12;

function territoryGame(): GameState {
  const map = makeOpenMap(12, 12, [
    { id: "small", x: 1, y: 1, tier: "small" },
    { id: "large", x: 10, y: 10, tier: "large" },
    { id: "capital", x: 6, y: 6, tier: "capital" },
  ]);
  const alpha = makeFaction("alpha", ["levy"], { name: "Alpha" });
  const beta = makeFaction("beta", ["levy"], { name: "Beta" });
  return makeGame({
    map,
    slots: [
      { faction: alpha, controller: "human", teamId: "team-1", startingCityId: "small" },
      { faction: beta, controller: "ai", teamId: "team-2", startingCityId: "large" },
    ],
  });
}

const idx = (x: number, y: number) => y * MAP_WIDTH + x;

describe("territory control", () => {
  test("city tiers project different influence radii", () => {
    const state = territoryGame();
    state.units = [];
    cityState(state, "capital").ownerFactionId = "alpha";
    const control = computeTerritoryControl(state);

    // Small town radius 1.
    expect(control[idx(2, 1)]).toBe("alpha");
    expect(control[idx(3, 1)]).toBeNull();

    // Large city radius 2.
    expect(control[idx(8, 10)]).toBe("beta");
    expect(control[idx(7, 10)]).toBeNull();

    // Main capital radius 3.
    expect(control[idx(3, 6)]).toBe("alpha");
    expect(control[idx(2, 6)]).toBeNull();
  });

  test("units control their tile and extend the border as they travel", () => {
    const state = territoryGame();
    const template = state.units.find((unit) => unit.factionId === "alpha")!;
    state.units = [];
    const before = computeTerritoryControl(state);
    expect(before[idx(0, 10)]).toBeNull();

    state.units.push({ ...template, x: 0, y: 10 });
    const after = computeTerritoryControl(state);
    expect(after[idx(0, 10)]).toBe("alpha");
    expect(after[idx(1, 10)]).toBe("alpha");
  });

  test("a unit occupying an enemy-influenced tile claims that tile", () => {
    const state = territoryGame();
    const template = state.units.find((unit) => unit.factionId === "alpha")!;
    state.units = [{ ...template, x: 8, y: 10 }];
    const control = computeTerritoryControl(state);
    expect(control[idx(8, 10)]).toBe("alpha");
    expect(control[idx(7, 10)]).toBe("alpha"); // adjacent uncontrolled tile
    expect(control[idx(10, 10)]).toBe("beta"); // beta city tile remains
  });
});
