import { describe, expect, test } from "bun:test";
import { nextAiCommand } from "./ai";
import { applyCommand, createGame, getReachableTiles } from "./rules";
import { hexDistance } from "./hex";
import {
  cityState,
  makeFaction,
  makeGame,
  makeOpenMap,
  makeSetup,
  makeUnit,
} from "./testUtils";
import type { GameCommand, GameState } from "./types";

function mustApply(state: GameState, command: GameCommand) {
  const result = applyCommand(state, command);
  if (!result.ok) throw new Error(`${command.type} illegal: ${result.error}`);
  return result;
}

function soldier(id: string, atk: number, def: number, life: number) {
  return makeUnit(id, {
    name: id,
    atk,
    def,
    life,
    speed: 4,
    range: 1,
    cost: 1,
  });
}

function addBetaCaravan(state: GameState, x: number, y: number, cargo: number, life: number) {
  const caravan = {
    id: `caravan-${state.nextCaravanId}`,
    factionId: "beta",
    originCityId: "c2",
    destinationCityId: "c2",
    x,
    y,
    cargo,
    life,
    maxLife: 2,
  };
  state.nextCaravanId += 1;
  state.caravans.push(caravan);
  return caravan;
}

describe("AI combat decisions", () => {
  test("prefers a beatable target", () => {
    const strong = soldier("strong", 6, 6, 5);
    const weak = soldier("weak", 1, 1, 1);
    const map = makeOpenMap(6, 6, [
      { id: "c1", x: 1, y: 1 },
      { id: "c2", x: 5, y: 5 },
    ]);
    const alpha = makeFaction("alpha", ["strong"], { name: "Alpha" });
    const beta = makeFaction("beta", ["weak"], { name: "Beta" });
    const state = createGame(
      makeSetup({
        map,
        slots: [
          { faction: alpha, controller: "ai", teamId: "team-1", startingCityId: "c1" },
          { faction: beta, controller: "human", teamId: "team-2", startingCityId: "c2" },
        ],
        unitDefs: [strong, weak],
      }),
    );
    const attacker = state.units.find((u) => u.factionId === "alpha")!;
    const target = state.units.find((u) => u.factionId === "beta")!;
    attacker.x = 3;
    attacker.y = 3;
    target.x = 4;
    target.y = 3;
    const command = nextAiCommand(state, "alpha");
    expect(command).not.toBeNull();
    expect(command!.type).toBe("attack");
    if (command!.type === "attack") {
      expect(command!.attackerId).toBe(attacker.id);
      expect(command!.target).toEqual({ kind: "unit", id: target.id });
    }
    mustApply(state, command!);
  });

  test("skips clearly suicidal attacks", () => {
    const weak = soldier("weak", 1, 1, 1);
    const strong = soldier("strong", 6, 6, 5);
    const map = makeOpenMap(6, 6, [
      { id: "c1", x: 1, y: 1 },
      { id: "c2", x: 5, y: 5 },
    ]);
    const alpha = makeFaction("alpha", ["weak"], { name: "Alpha" });
    const beta = makeFaction("beta", ["strong"], { name: "Beta" });
    const state = createGame(
      makeSetup({
        map,
        slots: [
          { faction: alpha, controller: "ai", teamId: "team-1", startingCityId: "c1" },
          { faction: beta, controller: "human", teamId: "team-2", startingCityId: "c2" },
        ],
        unitDefs: [weak, strong],
      }),
    );
    const attacker = state.units.find((u) => u.factionId === "alpha")!;
    const target = state.units.find((u) => u.factionId === "beta")!;
    attacker.x = 3;
    attacker.y = 3;
    target.x = 4;
    target.y = 3;
    target.life = 5;
    const command = nextAiCommand(state, "alpha");
    expect(command).not.toBeNull();
    expect(command!.type).not.toBe("attack");
    mustApply(state, command!);
  });

  test("intercepts valuable enemy caravans", () => {
    const map = makeOpenMap(6, 6, [
      { id: "c1", x: 1, y: 1 },
      { id: "c2", x: 5, y: 5 },
    ]);
    const alpha = makeFaction("alpha", ["levy"], { name: "Alpha" });
    const beta = makeFaction("beta", ["levy"], { name: "Beta" });
    const state = makeGame({
      map,
      slots: [
        { faction: alpha, controller: "ai", teamId: "team-1", startingCityId: "c1" },
        { faction: beta, controller: "human", teamId: "team-2", startingCityId: "c2" },
      ],
    });
    const attacker = state.units.find((u) => u.factionId === "alpha")!;
    attacker.x = 3;
    attacker.y = 3;
    const caravan = addBetaCaravan(state, 4, 3, 30, 1);
    const command = nextAiCommand(state, "alpha");
    expect(command).not.toBeNull();
    expect(command!.type).toBe("attack");
    if (command!.type === "attack") {
      expect(command!.target).toEqual({ kind: "caravan", id: caravan.id });
    }
    mustApply(state, command!);
  });
});

describe("AI movement and objectives", () => {
  test("moves toward a nearby neutral city", () => {
    const map = makeOpenMap(6, 6, [
      { id: "c1", x: 1, y: 1, treasury: 0 },
      { id: "c2", x: 5, y: 5, treasury: 0 },
      { id: "c3", x: 4, y: 1, treasury: 0 },
    ]);
    const alpha = makeFaction("alpha", ["levy"], { name: "Alpha" });
    const beta = makeFaction("beta", ["levy"], { name: "Beta" });
    const state = makeGame({
      map,
      slots: [
        { faction: alpha, controller: "ai", teamId: "team-1", startingCityId: "c1" },
        { faction: beta, controller: "human", teamId: "team-2", startingCityId: "c2" },
      ],
    });
    const unit = state.units.find((u) => u.factionId === "alpha")!;
    const command = nextAiCommand(state, "alpha");
    expect(command).not.toBeNull();
    expect(command!.type).toBe("move");
    const neutral = cityState(state, "c3");
    if (command!.type === "move") {
      expect(hexDistance(command!.to, neutral)).toBeLessThan(
        hexDistance({ x: unit.x, y: unit.y }, neutral),
      );
      // It should be a reachable tile for the unit.
      expect(
        getReachableTiles(state, unit.id).some(
          (t) => t.x === command!.to.x && t.y === command!.to.y,
        ),
      ).toBe(true);
    }
    mustApply(state, command!);
  });

  test("values and advances toward enemy priority capitals", () => {
    const map = makeOpenMap(6, 6, [
      { id: "c1", x: 1, y: 1 },
      { id: "c2", x: 4, y: 1 },
    ]);
    const alpha = makeFaction("alpha", ["levy"], { name: "Alpha" });
    const beta = makeFaction("beta", ["levy"], { name: "Beta" });
    const state = makeGame({
      map,
      mode: "priority-city",
      slots: [
        { faction: alpha, controller: "ai", teamId: "team-1", startingCityId: "c1" },
        { faction: beta, controller: "human", teamId: "team-2", startingCityId: "c2" },
      ],
    });
    const unit = state.units.find((u) => u.factionId === "alpha")!;
    const betaUnit = state.units.find((u) => u.factionId === "beta")!;
    betaUnit.x = 5;
    betaUnit.y = 5;
    const target = cityState(state, "c2");
    const command = nextAiCommand(state, "alpha");
    expect(command).not.toBeNull();
    expect(command!.type).toBe("move");
    if (command!.type === "move") {
      expect(hexDistance(command!.to, target)).toBeLessThan(
        hexDistance({ x: unit.x, y: unit.y }, target),
      );
    }
    mustApply(state, command!);
  });

  test("defends its priority capital when threatened", () => {
    const map = makeOpenMap(8, 8, [
      { id: "c1", x: 1, y: 1 },
      { id: "c2", x: 6, y: 6 },
    ]);
    const alpha = makeFaction("alpha", ["levy"], { name: "Alpha" });
    const beta = makeFaction("beta", ["levy"], { name: "Beta" });
    const state = makeGame({
      map,
      mode: "priority-city",
      slots: [
        { faction: alpha, controller: "ai", teamId: "team-1", startingCityId: "c1" },
        { faction: beta, controller: "human", teamId: "team-2", startingCityId: "c2" },
      ],
    });
    const alphaUnit = state.units.find((u) => u.factionId === "alpha")!;
    const betaUnit = state.units.find((u) => u.factionId === "beta")!;
    alphaUnit.x = 1;
    alphaUnit.y = 4;
    betaUnit.x = 2;
    betaUnit.y = 1; // approaching the capital at (1,1)
    const capital = cityState(state, "c1");
    const command = nextAiCommand(state, "alpha");
    expect(command).not.toBeNull();
    expect(command!.type).not.toBe("endTurn");
    if (command!.type === "move") {
      expect(hexDistance(command!.to, capital)).toBeLessThan(
        hexDistance({ x: alphaUnit.x, y: alphaUnit.y }, capital),
      );
    }
    mustApply(state, command!);
  });
});

describe("AI city economy", () => {
  test("recruits from the correct city treasury", () => {
    const map = makeOpenMap(6, 6, [
      { id: "c1", x: 1, y: 1, treasury: 100 },
      { id: "c2", x: 1, y: 5, treasury: 5 },
      { id: "c3", x: 5, y: 5, treasury: 20 },
    ]);
    const alpha = makeFaction("alpha", ["levy", "knight", "foot-guard"], {
      name: "Alpha",
    });
    const beta = makeFaction("beta", ["levy"], { name: "Beta" });
    const state = makeGame({
      map,
      slots: [
        { faction: alpha, controller: "ai", teamId: "team-1", startingCityId: "c1" },
        { faction: beta, controller: "human", teamId: "team-2", startingCityId: "c3" },
      ],
    });
    const c2 = cityState(state, "c2");
    c2.ownerFactionId = "alpha";
    const alphaUnit = state.units.find((u) => u.factionId === "alpha")!;
    alphaUnit.x = 2;
    alphaUnit.y = 1;
    alphaUnit.hasMoved = true;
    alphaUnit.hasActed = true;

    const command = nextAiCommand(state, "alpha");
    expect(command).not.toBeNull();
    expect(command!.type).toBe("recruit");
    if (command!.type === "recruit") {
      expect(command!.cityId).toBe("c1");
      expect(command!.unitDefId).toBe("foot-guard");
    }
    const applied = mustApply(state, command!);
    expect(cityState(applied.state, "c1").treasury).toBe(75);
    expect(cityState(applied.state, "c2").treasury).toBe(5);
  });

  test("dispatches a safe surplus caravan to a needy city", () => {
    const map = makeOpenMap(8, 8, [
      { id: "c1", x: 1, y: 1, treasury: 60 },
      { id: "c2", x: 5, y: 1, treasury: 0 },
      { id: "c3", x: 7, y: 7, treasury: 20 },
    ]);
    const alpha = makeFaction("alpha", ["levy", "knight"], { name: "Alpha" });
    const beta = makeFaction("beta", ["levy", "knight"], { name: "Beta" });
    const state = makeGame({
      map,
      slots: [
        { faction: alpha, controller: "ai", teamId: "team-1", startingCityId: "c1" },
        { faction: beta, controller: "human", teamId: "team-2", startingCityId: "c3" },
      ],
    });
    cityState(state, "c2").ownerFactionId = "alpha";
    cityState(state, "c2").productionUsed = false;
    const garrison = state.units.find((u) => u.factionId === "alpha")!;
    garrison.hasMoved = true;
    garrison.hasActed = true;
    const command = nextAiCommand(state, "alpha");
    expect(command).not.toBeNull();
    expect(command!.type).toBe("dispatchCaravan");
    if (command!.type === "dispatchCaravan") {
      expect(command!.fromCityId).toBe("c1");
      expect(command!.toCityId).toBe("c2");
      expect(command!.amount).toBeGreaterThanOrEqual(3);
      expect(command!.amount).toBeLessThanOrEqual(60);
    }
    const applied = mustApply(state, command!);
    expect(cityState(applied.state, "c1").productionUsed).toBe(true);
    expect(applied.state.caravans).toHaveLength(1);
  });
});

describe("AI city defense priority", () => {
  test("buys the highest-defense defender for an undefended city under threat", () => {
    const map = makeOpenMap(8, 8, [
      { id: "c1", x: 1, y: 1, tier: "capital" },
      { id: "c2", x: 5, y: 1, tier: "large" },
      { id: "c3", x: 7, y: 7, tier: "capital" },
    ]);
    const bulwark = makeUnit("bulwark", {
      name: "Bulwark",
      atk: 1,
      def: 6,
      life: 3,
      speed: 3,
      range: 1,
      cost: 15,
    });
    const alpha = makeFaction(
      "alpha",
      ["levy", "spearman", "knight", "foot-guard", "bulwark"],
      { name: "Alpha" },
    );
    const beta = makeFaction("beta", ["levy"], { name: "Beta" });
    const state = createGame(
      makeSetup({
        map,
        slots: [
          { faction: alpha, controller: "ai", teamId: "team-1", startingCityId: "c1" },
          { faction: beta, controller: "human", teamId: "team-2", startingCityId: "c3" },
        ],
        unitDefs: [bulwark],
      }),
    );
    const c2 = cityState(state, "c2");
    c2.ownerFactionId = "alpha";
    c2.productionUsed = false;
    c2.treasury = 100;
    const alphaUnit = state.units.find((u) => u.factionId === "alpha")!;
    const betaUnit = state.units.find((u) => u.factionId === "beta")!;
    alphaUnit.x = 5;
    alphaUnit.y = 4;
    betaUnit.x = 5;
    betaUnit.y = 3;

    const command = nextAiCommand(state, "alpha");
    expect(command).not.toBeNull();
    expect(command!.type).toBe("recruit");
    if (command!.type === "recruit") {
      expect(command!.cityId).toBe("c2");
      expect(command!.unitDefId).toBe("bulwark");
    }
    const applied = mustApply(state, command!);
    expect(cityState(applied.state, "c2").treasury).toBe(85);
    expect(cityState(applied.state, "c2").productionUsed).toBe(true);
  });

  test("holds a threatened garrison when no replacement defender is affordable", () => {
    const map = makeOpenMap(8, 8, [
      { id: "c1", x: 1, y: 1 },
      { id: "c2", x: 6, y: 6 },
    ]);
    const alpha = makeFaction("alpha", ["levy"], { name: "Alpha" });
    const beta = makeFaction("beta", ["levy"], { name: "Beta" });
    const state = makeGame({
      map,
      slots: [
        { faction: alpha, controller: "ai", teamId: "team-1", startingCityId: "c1" },
        { faction: beta, controller: "human", teamId: "team-2", startingCityId: "c2" },
      ],
    });
    const alphaUnit = state.units.find((u) => u.factionId === "alpha")!;
    const betaUnit = state.units.find((u) => u.factionId === "beta")!;
    betaUnit.x = 3;
    betaUnit.y = 2;
    cityState(state, "c1").treasury = 0;

    const command = nextAiCommand(state, "alpha");
    expect(command).not.toBeNull();
    expect(command!.type).not.toBe("move");
    const applied = mustApply(state, command!);
    expect(
      applied.state.units.find((u) => u.id === alphaUnit.id),
    ).toMatchObject({ x: 1, y: 1 });
  });

  test("moves a unit to reinforce an undefended city when no defender is affordable", () => {
    const map = makeOpenMap(8, 8, [
      { id: "c1", x: 1, y: 1 },
      { id: "c2", x: 5, y: 5 },
      { id: "c3", x: 7, y: 7 },
    ]);
    const alpha = makeFaction("alpha", ["levy"], { name: "Alpha" });
    const beta = makeFaction("beta", ["levy"], { name: "Beta" });
    const state = makeGame({
      map,
      slots: [
        { faction: alpha, controller: "ai", teamId: "team-1", startingCityId: "c1" },
        { faction: beta, controller: "human", teamId: "team-2", startingCityId: "c3" },
      ],
    });
    const c2 = cityState(state, "c2");
    c2.ownerFactionId = "alpha";
    c2.treasury = 0;
    c2.productionUsed = false;
    const alphaUnit = state.units.find((u) => u.factionId === "alpha")!;
    const betaUnit = state.units.find((u) => u.factionId === "beta")!;
    betaUnit.x = 5;
    betaUnit.y = 3;

    const command = nextAiCommand(state, "alpha");
    expect(command).not.toBeNull();
    expect(command!.type).toBe("move");
    if (command!.type === "move") {
      expect(hexDistance(command!.to, c2)).toBeLessThan(
        hexDistance({ x: alphaUnit.x, y: alphaUnit.y }, c2),
      );
    }
    mustApply(state, command!);
  });
});

describe("AI turn loop", () => {
  test("every command is legal and a turn terminates with endTurn", () => {
    const map = makeOpenMap(6, 6, [
      { id: "c1", x: 1, y: 1 },
      { id: "c2", x: 5, y: 5 },
    ]);
    const alpha = makeFaction("alpha", ["levy", "spearman", "archer"], {
      name: "Alpha",
    });
    const beta = makeFaction("beta", ["levy"], { name: "Beta" });
    let state = makeGame({
      map,
      slots: [
        { faction: alpha, controller: "ai", teamId: "team-1", startingCityId: "c1" },
        { faction: beta, controller: "human", teamId: "team-2", startingCityId: "c2" },
      ],
    });
    let commands = 0;
    let lastType: string | null = null;
    while (state.activeFactionId === "alpha" && state.status === "active") {
      const command = nextAiCommand(state, "alpha");
      expect(command).not.toBeNull();
      if (!command) break;
      const result = applyCommand(state, command);
      expect(result.ok).toBe(true);
      if (!result.ok) break;
      state = result.state;
      lastType = command.type;
      commands += 1;
      if (command.type === "endTurn") break;
      if (commands > 60) break;
    }
    expect(commands).toBeLessThanOrEqual(60);
    expect(lastType).toBe("endTurn");
    expect(state.activeFactionId).not.toBe("alpha");
  });

  test("two AI-driven factions play a decisive match without illegal commands", () => {
    const blitz = makeUnit("blitz", {
      name: "blitz",
      atk: 6,
      def: 1,
      life: 2,
      speed: 4,
      range: 1,
      cost: 50,
    });
    const glass = makeUnit("glass", {
      name: "glass",
      atk: 6,
      def: 1,
      life: 1,
      speed: 4,
      range: 1,
      cost: 50,
    });
    const map = makeOpenMap(6, 6, [
      { id: "c1", x: 1, y: 1 },
      { id: "c2", x: 2, y: 1 },
    ]);
    const alpha = makeFaction("alpha", ["blitz"], { name: "Alpha" });
    const beta = makeFaction("beta", ["glass"], { name: "Beta" });
    let state = createGame(
      makeSetup({
        map,
        slots: [
          { faction: alpha, controller: "ai", teamId: "team-1", startingCityId: "c1" },
          { faction: beta, controller: "ai", teamId: "team-2", startingCityId: "c2" },
        ],
        unitDefs: [blitz, glass],
      }),
    );
    let steps = 0;
    while (state.status === "active" && steps < 400) {
      const active = state.activeFactionId!;
      const command = nextAiCommand(state, active);
      expect(command).not.toBeNull();
      if (!command) break;
      const result = applyCommand(state, command);
      expect(result.ok).toBe(true);
      if (!result.ok) break;
      state = result.state;
      steps += 1;
    }
    expect(steps).toBeLessThan(400);
    expect(state.status).toBe("finished");
    expect(state.outcome).not.toBeNull();
    expect(state.setup.victory.mode).toBe("annihilation");
  });
});
