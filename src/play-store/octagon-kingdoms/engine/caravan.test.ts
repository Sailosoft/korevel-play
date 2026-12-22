import { describe, expect, test } from "bun:test";
import {
  applyCommand,
  createGame,
  getCaravanRoute,
} from "./rules";
import { rollD6 } from "./rng";
import { resolveAttackRolls } from "./combat";
import {
  cityState,
  makeFaction,
  makeGame,
  makeOpenMap,
  makeSetup,
  makeUnit,
} from "./testUtils";
import type { CaravanState, GameCommand, GameState } from "./types";

function mustApply(state: GameState, command: GameCommand) {
  const result = applyCommand(state, command);
  if (!result.ok) throw new Error(`Command failed: ${result.error}`);
  return result;
}

function reassignCity(state: GameState, cityId: string, factionId: string) {
  const city = cityState(state, cityId);
  city.ownerFactionId = factionId;
  city.productionUsed = false;
}

function makeHighwayGame() {
  const map = makeOpenMap(
    6,
    6,
    [
      { id: "c1", x: 1, y: 1, treasury: 20 },
      { id: "c2", x: 5, y: 1, treasury: 0 },
      { id: "c3", x: 5, y: 5, treasury: 20 },
    ],
    {
      "2,1": "road",
      "3,1": "road",
      "4,1": "road",
      "5,1": "road",
    },
  );
  const alpha = makeFaction("alpha", ["levy"], { name: "Alpha" });
  const beta = makeFaction("beta", ["levy"], { name: "Beta" });
  const state = makeGame({
    map,
    slots: [
      { faction: alpha, controller: "human", teamId: "team-1", startingCityId: "c1" },
      { faction: beta, controller: "ai", teamId: "team-2", startingCityId: "c3" },
    ],
  });
  reassignCity(state, "c2", "alpha");
  return state;
}

function addBetaCaravan(
  state: GameState,
  x: number,
  y: number,
  cargo: number,
  life: number,
): CaravanState {
  const caravan: CaravanState = {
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

function findTieSeed(attackMult: number, defenseMult: number): number {
  for (let seed = 0; seed < 200000; seed += 1) {
    const a = rollD6(seed);
    const b = rollD6(a.state);
    if (resolveAttackRolls(attackMult, defenseMult, a.die, b.die).outcome === "tie") {
      return seed;
    }
  }
  throw new Error("no tie seed found");
}

describe("caravan dispatch and route preview", () => {
  test("previews a road-favored route and validates dispatch rules", () => {
    let state = makeHighwayGame();
    const route = getCaravanRoute(state, "alpha", "c1", "c2");
    expect(route).not.toBeNull();
    expect(route!.cost).toBe(8);
    expect(route!.estimatedTurns).toBe(2);
    expect(route!.path.length).toBe(5);

    const invalidDestination = applyCommand(state, {
      type: "dispatchCaravan",
      factionId: "alpha",
      fromCityId: "c1",
      toCityId: "c3",
      amount: 10,
    });
    expect(invalidDestination.ok).toBe(false);

    const invalidSource = applyCommand(state, {
      type: "dispatchCaravan",
      factionId: "alpha",
      fromCityId: "c3",
      toCityId: "c1",
      amount: 10,
    });
    expect(invalidSource.ok).toBe(false);

    const sameCity = applyCommand(state, {
      type: "dispatchCaravan",
      factionId: "alpha",
      fromCityId: "c1",
      toCityId: "c1",
      amount: 10,
    });
    expect(sameCity.ok).toBe(false);

    const tooMuch = applyCommand(state, {
      type: "dispatchCaravan",
      factionId: "alpha",
      fromCityId: "c1",
      toCityId: "c2",
      amount: 999,
    });
    expect(tooMuch.ok).toBe(false);

    const result = mustApply(state, {
      type: "dispatchCaravan",
      factionId: "alpha",
      fromCityId: "c1",
      toCityId: "c2",
      amount: 10,
    });
    state = result.state;
    expect(cityState(state, "c1").treasury).toBe(25);
    expect(cityState(state, "c1").productionUsed).toBe(true);
    expect(state.caravans).toHaveLength(1);
    expect(state.caravans[0]).toMatchObject({
      factionId: "alpha",
      x: 1,
      y: 1,
      cargo: 10,
      life: 2,
      maxLife: 2,
      destinationCityId: "c2",
    });
    expect(result.events.some((e) => e.type === "dispatch")).toBe(true);

    const again = applyCommand(state, {
      type: "dispatchCaravan",
      factionId: "alpha",
      fromCityId: "c1",
      toCityId: "c2",
      amount: 1,
    });
    expect(again.ok).toBe(false);
  });
});

describe("caravan travel and delivery", () => {
  test("delivers cargo on arrival and credits the destination treasury", () => {
    let state = makeHighwayGame();
    cityState(state, "c2").treasury = 5;
    const result = mustApply(state, {
      type: "dispatchCaravan",
      factionId: "alpha",
      fromCityId: "c1",
      toCityId: "c2",
      amount: 10,
    });
    state = result.state;
    // Roads do not exceed movement speed: 8 cost means two turns for speed 4.
    state = mustApply(state, { type: "endTurn", factionId: "alpha" }).state;
    expect(state.caravans).toHaveLength(1);
    expect(state.caravans[0]).toMatchObject({ x: 3, y: 1, cargo: 10 });
    expect(cityState(state, "c2").treasury).toBe(5);
    state = mustApply(state, { type: "endTurn", factionId: "beta" }).state;
    const ended = mustApply(state, { type: "endTurn", factionId: "alpha" });
    state = ended.state;
    expect(state.caravans).toHaveLength(0);
    expect(cityState(state, "c2").treasury).toBe(30);
    expect(cityState(state, "c1").treasury).toBe(40);
    expect(state.stats.caravansDelivered.alpha).toBe(1);
    expect(state.stats.goldDelivered.alpha).toBe(10);
    expect(ended.events.some((e) => e.type === "caravanDelivered")).toBe(true);
    expect(state.log.some((entry) => entry.text.includes("arrives at"))).toBe(true);
    expect(state.activeFactionId).toBe("beta");
  });

  test("road travel takes multiple turns and uses terrain costs", () => {
    const map = makeOpenMap(
      6,
      6,
      [
        { id: "c1", x: 1, y: 1, treasury: 20 },
        { id: "c2", x: 5, y: 3, treasury: 0 },
        { id: "c3", x: 5, y: 5, treasury: 20 },
      ],
      {
        "2,1": "road",
        "3,1": "road",
        "4,1": "road",
        "4,2": "highland",
        "5,2": "road",
        "5,3": "road",
      },
    );
    const alpha = makeFaction("alpha", ["levy"], { name: "Alpha" });
    const beta = makeFaction("beta", ["levy"], { name: "Beta" });
    let state = makeGame({
      map,
      slots: [
        { faction: alpha, controller: "human", teamId: "team-1", startingCityId: "c1" },
        { faction: beta, controller: "ai", teamId: "team-2", startingCityId: "c3" },
      ],
    });
    reassignCity(state, "c2", "alpha");
    const preview = getCaravanRoute(state, "alpha", "c1", "c2")!;
    expect(preview.cost).toBe(10);
    expect(preview.estimatedTurns).toBe(3);
    state = mustApply(state, {
      type: "dispatchCaravan",
      factionId: "alpha",
      fromCityId: "c1",
      toCityId: "c2",
      amount: 10,
    }).state;
    state = mustApply(state, { type: "endTurn", factionId: "alpha" }).state;
    expect(state.caravans).toHaveLength(1);
    expect(state.caravans[0]).toMatchObject({
      x: preview.path[2].x,
      y: preview.path[2].y,
      cargo: 10,
    });
    expect(cityState(state, "c2").treasury).toBe(0);
    state = mustApply(state, { type: "endTurn", factionId: "beta" }).state;
    state = mustApply(state, { type: "endTurn", factionId: "alpha" }).state;
    expect(state.caravans).toHaveLength(1);
    expect(state.caravans[0]).toMatchObject({
      x: preview.path[4].x,
      y: preview.path[4].y,
    });
    state = mustApply(state, { type: "endTurn", factionId: "beta" }).state;
    state = mustApply(state, { type: "endTurn", factionId: "alpha" }).state;
    expect(state.caravans).toHaveLength(0);
    expect(cityState(state, "c2").treasury).toBe(40);
  });

  test("waits when the route is temporarily blocked", () => {
    const terrain: Array<"plain" | "mountain"> = [];
    for (let y = 0; y < 6; y += 1) {
      for (let x = 0; x < 6; x += 1) {
        const passable = y === 2 || (x === 5 && (y === 0 || y === 1));
        terrain.push(passable ? "plain" : "mountain");
      }
    }
    const map = makeOpenMap(6, 6, [
      { id: "c1", x: 0, y: 2, treasury: 20 },
      { id: "c2", x: 5, y: 1, treasury: 0 },
    ]);
    map.terrain = terrain;
    const alpha = makeFaction("alpha", ["levy"], { name: "Alpha" });
    const beta = makeFaction("beta", ["levy"], { name: "Beta" });
    let state = makeGame({
      map,
      slots: [
        { faction: alpha, controller: "human", teamId: "team-1", startingCityId: "c1" },
        { faction: beta, controller: "ai", teamId: "team-2", startingCityId: "c2" },
      ],
    });
    reassignCity(state, "c2", "alpha");
    const moveBeta = (x: number, y: number) => {
      const live = state.units.find((u) => u.factionId === "beta")!;
      live.x = x;
      live.y = y;
    };
    moveBeta(5, 0);

    const preview = getCaravanRoute(state, "alpha", "c1", "c2")!;
    expect(preview.path.length).toBe(7);
    expect(preview.cost).toBe(12);

    moveBeta(3, 2);
    const blockedDispatch = applyCommand(state, {
      type: "dispatchCaravan",
      factionId: "alpha",
      fromCityId: "c1",
      toCityId: "c2",
      amount: 10,
    });
    expect(blockedDispatch.ok).toBe(false);

    moveBeta(5, 0);
    state = mustApply(state, {
      type: "dispatchCaravan",
      factionId: "alpha",
      fromCityId: "c1",
      toCityId: "c2",
      amount: 10,
    }).state;

    moveBeta(3, 2);
    const ended = mustApply(state, { type: "endTurn", factionId: "alpha" });
    state = ended.state;
    expect(state.caravans).toHaveLength(1);
    expect(state.caravans[0]).toMatchObject({ x: 0, y: 2, cargo: 10 });
    expect(cityState(state, "c2").treasury).toBe(0);
    expect(state.log.some((entry) => entry.text.includes("blocked and waits"))).toBe(true);

    moveBeta(5, 0);
    state = mustApply(state, { type: "endTurn", factionId: "beta" }).state;
    moveBeta(5, 0);
    state = mustApply(state, { type: "endTurn", factionId: "alpha" }).state;
    expect(state.caravans[0]).toMatchObject({ x: 2, y: 2, cargo: 10 });
  });
});

describe("caravan rerouting and loss", () => {
  test("retargets to the nearest owned city when the destination is lost", () => {
    let state = makeHighwayGame();
    state = mustApply(state, {
      type: "dispatchCaravan",
      factionId: "alpha",
      fromCityId: "c1",
      toCityId: "c2",
      amount: 10,
    }).state;
    cityState(state, "c2").ownerFactionId = null; // destination lost before turn end
    const ended = mustApply(state, { type: "endTurn", factionId: "alpha" });
    state = ended.state;
    expect(state.caravans).toHaveLength(0);
    expect(cityState(state, "c1").treasury).toBe(35);
    expect(ended.events.some((e) => e.type === "caravanRerouted")).toBe(true);
    expect(state.log.some((entry) => entry.text.includes("retargeted"))).toBe(true);
    expect(state.stats.goldDelivered.alpha).toBe(10);
  });

  test("removes the caravan and loses cargo when no owned city remains", () => {
    let state = makeHighwayGame();
    state = mustApply(state, {
      type: "dispatchCaravan",
      factionId: "alpha",
      fromCityId: "c1",
      toCityId: "c2",
      amount: 10,
    }).state;
    cityState(state, "c1").ownerFactionId = null;
    cityState(state, "c2").ownerFactionId = null;
    const ended = mustApply(state, { type: "endTurn", factionId: "alpha" });
    state = ended.state;
    expect(state.caravans).toHaveLength(0);
    expect(state.stats.caravansLost.alpha).toBe(1);
    expect(ended.events.some((e) => e.type === "caravanLost")).toBe(true);
    expect(state.log.some((entry) => entry.text.includes("no friendly city"))).toBe(true);
    expect(state.status).toBe("active");
  });
});

describe("caravan interception and plunder", () => {
  test("destroying a caravan plunders cargo into the nearest owned city", () => {
    const map = makeOpenMap(6, 6, [
      { id: "c1", x: 1, y: 1, treasury: 20 },
      { id: "c2", x: 5, y: 5, treasury: 20 },
    ]);
    const guard = makeUnit("guard", {
      name: "Guard",
      atk: 6,
      def: 6,
      life: 5,
      speed: 4,
      range: 1,
      cost: 1,
    });
    const alpha = makeFaction("alpha", ["guard"], { name: "Alpha" });
    const beta = makeFaction("beta", ["levy"], { name: "Beta" });
    let state = createGame(
      makeSetup({
        map,
        slots: [
          { faction: alpha, controller: "human", teamId: "team-1", startingCityId: "c1" },
          { faction: beta, controller: "ai", teamId: "team-2", startingCityId: "c2" },
        ],
        unitDefs: [guard],
      }),
    );
    const attacker = state.units.find((u) => u.factionId === "alpha")!;
    attacker.x = 2;
    attacker.y = 3;
    const caravan = addBetaCaravan(state, 3, 3, 25, 1);
    const treasuryBefore = cityState(state, "c1").treasury;
    const result = mustApply(state, {
      type: "attack",
      factionId: "alpha",
      attackerId: attacker.id,
      target: { kind: "caravan", id: caravan.id },
    });
    state = result.state;
    expect(state.caravans.some((c) => c.id === caravan.id)).toBe(false);
    expect(cityState(state, "c1").treasury).toBe(treasuryBefore + 25);
    expect(state.stats.goldPlundered.alpha).toBe(25);
    const attackEvent = result.events.find((e) => e.type === "attack")!;
    expect(attackEvent.type).toBe("attack");
    if (attackEvent.type === "attack") {
      expect(attackEvent.targetDied).toBe(true);
      expect(attackEvent.plunder).toEqual({ amount: 25, cityId: "c1" });
    }
    expect(state.log.some((entry) => entry.text.includes("plunders 25 gold"))).toBe(true);
  });

  test("a tie that destroys both still plunders cargo", () => {
    const map = makeOpenMap(6, 6, [
      { id: "c1", x: 1, y: 1, treasury: 20 },
      { id: "c2", x: 5, y: 5, treasury: 20 },
    ]);
    const alpha = makeFaction("alpha", ["levy"], { name: "Alpha" });
    const beta = makeFaction("beta", ["levy"], { name: "Beta" });
    let state = makeGame({
      map,
      slots: [
        { faction: alpha, controller: "human", teamId: "team-1", startingCityId: "c1" },
        { faction: beta, controller: "ai", teamId: "team-2", startingCityId: "c2" },
      ],
    });
    const attacker = state.units.find((u) => u.factionId === "alpha")!;
    attacker.x = 2;
    attacker.y = 3;
    attacker.life = 1;
    const caravan = addBetaCaravan(state, 3, 3, 30, 1);
    const tieSeed = findTieSeed(2, 1);
    state.rngState = tieSeed;
    const treasuryBefore = cityState(state, "c1").treasury;
    const result = mustApply(state, {
      type: "attack",
      factionId: "alpha",
      attackerId: attacker.id,
      target: { kind: "caravan", id: caravan.id },
    });
    state = result.state;
    expect(state.units.some((u) => u.id === attacker.id)).toBe(false);
    expect(state.caravans.some((c) => c.id === caravan.id)).toBe(false);
    expect(cityState(state, "c1").treasury).toBe(treasuryBefore + 30);
    expect(state.stats.unitsLost.alpha).toBe(1);
    const attackEvent = result.events.find((e) => e.type === "attack")!;
    if (attackEvent.type === "attack") {
      expect(attackEvent.outcome).toBe("tie");
      expect(attackEvent.attackerDied).toBe(true);
      expect(attackEvent.targetDied).toBe(true);
      expect(attackEvent.plunder).toEqual({ amount: 30, cityId: "c1" });
    }
    expect(state.status).toBe("active");
  });
});
