import { describe, expect, test } from "bun:test";
import { rollD6 } from "./rng";
import { resolveAttackRolls } from "./combat";
import {
  applyCommand,
  beginTurn,
  buildMatchSummary,
  computeTurnOrder,
  evaluateVictory,
  getAttackPreview,
  getAttackableTargets,
  getCitySummary,
  getLegalRecruitOptions,
  getReachableTiles,
  isFriendlyFaction,
  suggestStartingCities,
} from "./rules";
import { cloneGameState } from "./stateUtils";
import { cityState, makeFaction, makeGame, makeOpenMap } from "./testUtils";
import type { GameCommand, GameState } from "./types";

function mustApply(state: GameState, command: GameCommand) {
  const result = applyCommand(state, command);
  if (!result.ok) throw new Error(`Command failed: ${result.error}`);
  return result;
}

function twoFactionGame() {
  const map = makeOpenMap(8, 8, [
    { id: "c1", x: 1, y: 1, treasury: 20, income: 10 },
    { id: "c2", x: 6, y: 6, treasury: 20, income: 10 },
  ]);
  const alpha = makeFaction("alpha", ["levy", "spearman", "swordsman"], {
    name: "Alpha",
  });
  const beta = makeFaction("beta", ["levy", "spearman"], { name: "Beta" });
  return makeGame({
    map,
    slots: [
      { faction: alpha, controller: "human", teamId: "team-1", startingCityId: "c1" },
      { faction: beta, controller: "ai", teamId: "team-2", startingCityId: "c2" },
    ],
  });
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

describe("game creation and turn start", () => {
  test("all-AI skirmishes are allowed", () => {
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
        { faction: beta, controller: "ai", teamId: "team-2", startingCityId: "c2" },
      ],
    });
    expect(state.status).toBe("active");
    expect(state.activeFactionId).toBe("alpha");
    expect(state.setup.slots.every((slot) => slot.controller === "ai")).toBe(true);
  });

  test("places one cheapest starting unit per faction and collects first income", () => {
    const state = twoFactionGame();
    expect(state.units).toHaveLength(2);
    const alphaUnit = state.units.find((u) => u.factionId === "alpha")!;
    const betaUnit = state.units.find((u) => u.factionId === "beta")!;
    expect(alphaUnit.defId).toBe("levy");
    expect(betaUnit.defId).toBe("levy");
    expect(alphaUnit).toMatchObject({ x: 1, y: 1, hasMoved: false, hasActed: false });
    expect(betaUnit).toMatchObject({ x: 6, y: 6, hasMoved: true, hasActed: true });
    expect(cityState(state, "c1").treasury).toBe(35);
    expect(cityState(state, "c2").treasury).toBe(20);
    expect(state.activeFactionId).toBe("alpha");
    expect(state.round).toBe(1);
  });

  test("turn order alternates teams as evenly as possible", () => {
    expect(
      computeTurnOrder([
        { factionId: "a", teamId: "t1" },
        { factionId: "b", teamId: "t1" },
        { factionId: "c", teamId: "t2" },
      ]),
    ).toEqual(["a", "c", "b"]);
    expect(
      computeTurnOrder([
        { factionId: "a", teamId: "t1" },
        { factionId: "b", teamId: "t2" },
        { factionId: "c", teamId: "t3" },
        { factionId: "d", teamId: "t1" },
      ]),
    ).toEqual(["a", "b", "c", "d"]);
  });
});

describe("per-city economy, production, and recruitment", () => {
  test("treasuries are isolated, production resets, and restrictions apply", () => {
    let state = twoFactionGame();
    const alphaUnit = state.units.find((u) => u.factionId === "alpha")!;
    const moved = mustApply(state, {
      type: "move",
      factionId: "alpha",
      unitId: alphaUnit.id,
      to: { x: 2, y: 1 },
    });
    state = moved.state;
    expect(getReachableTiles(state, alphaUnit.id)).toEqual([]);

    const beforeOpponent = cityState(state, "c2").treasury;
    const recruited = mustApply(state, {
      type: "recruit",
      factionId: "alpha",
      cityId: "c1",
      unitDefId: "spearman",
    });
    state = recruited.state;
    expect(cityState(state, "c1").treasury).toBe(23);
    expect(cityState(state, "c2").treasury).toBe(beforeOpponent);
    expect(cityState(state, "c1").productionUsed).toBe(true);
    expect(state.units.filter((u) => u.factionId === "alpha")).toHaveLength(2);
    const newUnit = state.units.find(
      (u) => u.factionId === "alpha" && u.defId === "spearman",
    )!;
    expect(newUnit).toMatchObject({ hasMoved: true, hasActed: true });

    const again = applyCommand(state, {
      type: "recruit",
      factionId: "alpha",
      cityId: "c1",
      unitDefId: "levy",
    });
    expect(again.ok).toBe(false);

    const notInRoster = applyCommand(state, {
      type: "recruit",
      factionId: "alpha",
      cityId: "c1",
      unitDefId: "knight",
    });
    expect(notInRoster.ok).toBe(false);

    const wrongTurn = applyCommand(state, {
      type: "endTurn",
      factionId: "beta",
    });
    expect(wrongTurn.ok).toBe(false);

    const options = getLegalRecruitOptions(state, "c1");
    expect(options.every((o) => !o.enabled)).toBe(true);
    expect(options.find((o) => o.unitDef.id === "spearman")?.reason).toContain(
      "Production",
    );

    // End alpha turn -> beta collects income in its own city only.
    state = mustApply(state, { type: "endTurn", factionId: "alpha" }).state;
    expect(cityState(state, "c2").treasury).toBe(35);
    expect(cityState(state, "c1").treasury).toBe(23);
    expect(state.activeFactionId).toBe("beta");
    expect(state.round).toBe(1);

    // End beta turn -> round wraps and alpha production resets.
    state = mustApply(state, { type: "endTurn", factionId: "beta" }).state;
    expect(state.activeFactionId).toBe("alpha");
    expect(state.round).toBe(2);
    expect(cityState(state, "c1").treasury).toBe(38);
    expect(cityState(state, "c1").productionUsed).toBe(false);
    expect(cityState(state, "c2").treasury).toBe(35);
  });

  test("recruit requires an empty city tile and sufficient gold", () => {
    let state = twoFactionGame();
    const occupied = applyCommand(state, {
      type: "recruit",
      factionId: "alpha",
      cityId: "c1",
      unitDefId: "levy",
    });
    expect(occupied.ok).toBe(false);

    const unit = state.units.find((u) => u.factionId === "alpha")!;
    state = mustApply(state, {
      type: "move",
      factionId: "alpha",
      unitId: unit.id,
      to: { x: 3, y: 1 },
    }).state;
    cityState(state, "c1").treasury = 5;
    const poor = applyCommand(state, {
      type: "recruit",
      factionId: "alpha",
      cityId: "c1",
      unitDefId: "levy",
    });
    expect(poor.ok).toBe(false);
    const option = getLegalRecruitOptions(state, "c1").find(
      (o) => o.unitDef.id === "levy",
    )!;
    expect(option.enabled).toBe(false);
    expect(option.reason).toContain("more gold");
  });
});

describe("healing, capture, and combat", () => {
  test("units heal in own and allied cities at turn start", () => {
    let state = twoFactionGame();
    const alphaUnit = state.units.find((u) => u.factionId === "alpha")!;
    const betaUnit = state.units.find((u) => u.factionId === "beta")!;
    alphaUnit.life = 1;
    betaUnit.life = 1;

    state = mustApply(state, { type: "endTurn", factionId: "alpha" }).state;
    // Beta's turn start heals its unit in its own city.
    expect(state.units.find((u) => u.id === betaUnit.id)!.life).toBe(2);
    // Alpha's unit waits for alpha's next turn start.
    expect(state.units.find((u) => u.id === alphaUnit.id)!.life).toBe(1);

    state = mustApply(state, { type: "endTurn", factionId: "beta" }).state;
    expect(state.units.find((u) => u.id === alphaUnit.id)!.life).toBe(2);
  });

  test("unit heals in an allied city", () => {
    const map = makeOpenMap(6, 6, [
      { id: "c1", x: 1, y: 1 },
      { id: "c2", x: 3, y: 4 },
      { id: "c3", x: 5, y: 5 },
    ]);
    const alpha = makeFaction("alpha", ["levy"], { name: "Alpha" });
    const ally = makeFaction("ally", ["levy"], { name: "Ally" });
    const foe = makeFaction("foe", ["levy"], { name: "Foe" });
    const state = makeGame({
      map,
      slots: [
        { faction: alpha, controller: "human", teamId: "team-1", startingCityId: "c1" },
        { faction: ally, controller: "ai", teamId: "team-1", startingCityId: "c2" },
        { faction: foe, controller: "ai", teamId: "team-2", startingCityId: "c3" },
      ],
    });
    const unit = state.units.find((u) => u.factionId === "alpha")!;
    unit.x = 3;
    unit.y = 4;
    unit.life = 1;
    beginTurn(state, "alpha");
    expect(unit.life).toBe(2);
    expect(isFriendlyFaction(state, "alpha", "ally")).toBe(true);
    expect(isFriendlyFaction(state, "alpha", "foe")).toBe(false);
  });

  test("capturing retains the city treasury and ends the unit's turn", () => {
    const map = makeOpenMap(6, 6, [
      { id: "c1", x: 1, y: 1, treasury: 20 },
      { id: "c2", x: 2, y: 1, treasury: 20 },
    ]);
    const alpha = makeFaction("alpha", ["levy"], { name: "Alpha" });
    const beta = makeFaction("beta", ["levy"], { name: "Beta" });
    const state = makeGame({
      map,
      slots: [
        { faction: alpha, controller: "human", teamId: "team-1", startingCityId: "c1" },
        { faction: beta, controller: "ai", teamId: "team-2", startingCityId: "c2" },
      ],
    });
    const alphaUnit = state.units.find((u) => u.factionId === "alpha")!;
    const betaUnit = state.units.find((u) => u.factionId === "beta")!;
    betaUnit.x = 5;
    betaUnit.y = 5;
    cityState(state, "c2").treasury = 33;

    const result = mustApply(state, {
      type: "move",
      factionId: "alpha",
      unitId: alphaUnit.id,
      to: { x: 2, y: 1 },
    });
    const next = result.state;
    const captured = cityState(next, "c2");
    expect(captured.ownerFactionId).toBe("alpha");
    expect(captured.treasury).toBe(33);
    expect(captured.productionUsed).toBe(true);
    const moved = next.units.find((u) => u.id === alphaUnit.id)!;
    expect(moved).toMatchObject({ x: 2, y: 1, hasMoved: true, hasActed: true });
    expect(result.events.some((e) => e.type === "capture")).toBe(true);
    expect(cityState(next, "c1").treasury).toBe(35);
    expect(next.stats.citiesCaptured.alpha).toBe(1);
    expect(next.status).toBe("active");
  });

  test("attack resolution draws dice, applies flags, and never captures by attack", () => {
    let state = twoFactionGame();
    const alphaUnit = state.units.find((u) => u.factionId === "alpha")!;
    const betaUnit = state.units.find((u) => u.factionId === "beta")!;
    alphaUnit.x = 3;
    alphaUnit.y = 3;
    betaUnit.x = 4;
    betaUnit.y = 3;
    const tieSeed = findTieSeed(2, 1);
    state.rngState = tieSeed;

    const preview = getAttackPreview(state, alphaUnit.id, {
      kind: "unit",
      id: betaUnit.id,
    });
    expect(preview).not.toBeNull();
    expect(preview!.breakdown.attackMult).toBe(2);
    expect(preview!.breakdown.defenseMult).toBe(1);
    expect(
      preview!.probabilities.win +
        preview!.probabilities.tie +
        preview!.probabilities.loss,
    ).toBe(36);

    const targets = getAttackableTargets(state, alphaUnit.id);
    expect(targets.map((t) => t.target)).toEqual([
      { kind: "unit", id: betaUnit.id },
    ]);

    const result = mustApply(state, {
      type: "attack",
      factionId: "alpha",
      attackerId: alphaUnit.id,
      target: { kind: "unit", id: betaUnit.id },
    });
    state = result.state;
    expect(result.events[0].type).toBe("attack");
    const nextAlpha = state.units.find((u) => u.id === alphaUnit.id)!;
    const nextBeta = state.units.find((u) => u.id === betaUnit.id)!;
    expect(nextAlpha.life).toBe(2);
    expect(nextBeta.life).toBe(2);
    expect(nextAlpha).toMatchObject({ hasMoved: true, hasActed: true });
    expect(state.round).toBe(1);
  });

  test("attack can destroy a unit and removes it", () => {
    let state = twoFactionGame();
    const alphaUnit = state.units.find((u) => u.factionId === "alpha")!;
    const betaUnit = state.units.find((u) => u.factionId === "beta")!;
    alphaUnit.x = 3;
    alphaUnit.y = 3;
    betaUnit.x = 4;
    betaUnit.y = 3;
    betaUnit.life = 1;
    state.rngState = findTieSeed(2, 1);
    const result = mustApply(state, {
      type: "attack",
      factionId: "alpha",
      attackerId: alphaUnit.id,
      target: { kind: "unit", id: betaUnit.id },
    });
    state = result.state;
    expect(state.units.some((u) => u.id === betaUnit.id)).toBe(false);
    expect(state.stats.unitsLost.beta).toBe(1);
    expect(state.units.find((u) => u.id === alphaUnit.id)!.life).toBe(2);
  });

  test("units cannot attack allied targets or out-of-range targets", () => {
    const map = makeOpenMap(6, 6, [
      { id: "c1", x: 1, y: 1 },
      { id: "c2", x: 5, y: 1 },
      { id: "c3", x: 5, y: 5 },
    ]);
    const alpha = makeFaction("alpha", ["levy"], { name: "Alpha" });
    const ally = makeFaction("ally", ["levy"], { name: "Ally" });
    const foe = makeFaction("foe", ["levy"], { name: "Foe" });
    const state = makeGame({
      map,
      slots: [
        { faction: alpha, controller: "human", teamId: "team-1", startingCityId: "c1" },
        { faction: ally, controller: "ai", teamId: "team-1", startingCityId: "c2" },
        { faction: foe, controller: "ai", teamId: "team-2", startingCityId: "c3" },
      ],
    });
    const alphaUnit = state.units.find((u) => u.factionId === "alpha")!;
    const allyUnit = state.units.find((u) => u.factionId === "ally")!;
    const foeUnit = state.units.find((u) => u.factionId === "foe")!;
    alphaUnit.x = 2;
    alphaUnit.y = 2;
    allyUnit.x = 3;
    allyUnit.y = 2;
    foeUnit.x = 5;
    foeUnit.y = 5;
    expect(
      applyCommand(state, {
        type: "attack",
        factionId: "alpha",
        attackerId: alphaUnit.id,
        target: { kind: "unit", id: allyUnit.id },
      }).ok,
    ).toBe(false);
    expect(
      applyCommand(state, {
        type: "attack",
        factionId: "alpha",
        attackerId: alphaUnit.id,
        target: { kind: "unit", id: foeUnit.id },
      }).ok,
    ).toBe(false);
    expect(getAttackableTargets(state, alphaUnit.id)).toHaveLength(0);
  });

  test("city summary and match summary expose expected data", () => {
    const state = twoFactionGame();
    const summary = getCitySummary(state, "c1");
    expect(summary).toMatchObject({
      cityId: "c1",
      ownerName: "Alpha",
      tier: "small",
      defenseBonus: 1,
      treasury: 35,
      income: 15,
      isPriority: false,
    });
    const match = buildMatchSummary(state);
    expect(match.mode).toBe("annihilation");
    expect(match.rounds).toBe(1);
    expect(match.factions).toHaveLength(2);
    expect(match.teams).toHaveLength(2);
    expect(match.outcome).toBe("draw");
  });
});

describe("victory modes and elimination", () => {
  test("annihilation eliminates a faction with no cities and no units", () => {
    const map = makeOpenMap(6, 6, [
      { id: "c1", x: 1, y: 1 },
      { id: "c2", x: 2, y: 1 },
    ]);
    const alpha = makeFaction("alpha", ["levy"], { name: "Alpha" });
    const beta = makeFaction("beta", ["levy"], { name: "Beta" });
    const state = makeGame({
      map,
      slots: [
        { faction: alpha, controller: "human", teamId: "team-1", startingCityId: "c1" },
        { faction: beta, controller: "ai", teamId: "team-2", startingCityId: "c2" },
      ],
    });
    state.units = state.units.filter((u) => u.factionId !== "beta");
    const alphaUnit = state.units.find((u) => u.factionId === "alpha")!;
    const result = mustApply(state, {
      type: "move",
      factionId: "alpha",
      unitId: alphaUnit.id,
      to: { x: 2, y: 1 },
    });
    expect(result.state.factions.beta.eliminated).toBe(true);
    expect(result.state.status).toBe("finished");
    expect(result.state.outcome).toBe("winner");
    expect(result.state.winnerTeamId).toBe("team-1");
  });

  test("city target ends immediately once the threshold is reached", () => {
    const map = makeOpenMap(6, 6, [
      { id: "c1", x: 1, y: 1 },
      { id: "c2", x: 5, y: 5 },
      { id: "c3", x: 3, y: 1 },
    ]);
    const alpha = makeFaction("alpha", ["levy"], { name: "Alpha" });
    const beta = makeFaction("beta", ["levy"], { name: "Beta" });
    const state = makeGame({
      map,
      mode: "city-target",
      targetCityCount: 2,
      slots: [
        { faction: alpha, controller: "human", teamId: "team-1", startingCityId: "c1" },
        { faction: beta, controller: "ai", teamId: "team-2", startingCityId: "c2" },
      ],
    });
    const alphaUnit = state.units.find((u) => u.factionId === "alpha")!;
    const result = mustApply(state, {
      type: "move",
      factionId: "alpha",
      unitId: alphaUnit.id,
      to: { x: 3, y: 1 },
    });
    expect(result.state.status).toBe("finished");
    expect(result.state.winnerTeamId).toBe("team-1");
    expect(result.state.outcome).toBe("winner");
  });

  test("priority city capture eliminates its owner and neutralizes other cities", () => {
    const map = makeOpenMap(6, 6, [
      { id: "c1", x: 1, y: 1 },
      { id: "c2", x: 2, y: 1 },
      { id: "c3", x: 5, y: 5 },
    ]);
    const alpha = makeFaction("alpha", ["levy"], { name: "Alpha" });
    const beta = makeFaction("beta", ["levy"], { name: "Beta" });
    const state = makeGame({
      map,
      mode: "priority-city",
      slots: [
        { faction: alpha, controller: "human", teamId: "team-1", startingCityId: "c1" },
        { faction: beta, controller: "ai", teamId: "team-2", startingCityId: "c2" },
      ],
    });
    expect(cityState(state, "c1").priorityFactionId).toBe("alpha");
    expect(cityState(state, "c2").priorityFactionId).toBe("beta");
    const betaUnit = state.units.find((u) => u.factionId === "beta")!;
    betaUnit.x = 4;
    betaUnit.y = 4;
    const extraCity = cityState(state, "c3");
    extraCity.ownerFactionId = "beta";
    extraCity.treasury = 44;
    const alphaUnit = state.units.find((u) => u.factionId === "alpha")!;
    const result = mustApply(state, {
      type: "move",
      factionId: "alpha",
      unitId: alphaUnit.id,
      to: { x: 2, y: 1 },
    });
    const next = result.state;
    expect(next.factions.beta.eliminated).toBe(true);
    expect(next.units.some((u) => u.factionId === "beta")).toBe(false);
    const neutral = cityState(next, "c3");
    expect(neutral.ownerFactionId).toBeNull();
    expect(neutral.treasury).toBe(44);
    expect(neutral.productionUsed).toBe(true);
    expect(result.events.some((e) => e.type === "eliminated" && e.reason === "priority")).toBe(true);
    expect(next.status).toBe("finished");
    expect(next.winnerTeamId).toBe("team-1");
  });

  test("draw is recorded when no team has a living faction", () => {
    const state = cloneGameState(twoFactionGame());
    state.status = "active";
    state.outcome = null;
    state.winnerTeamId = null;
    for (const faction of Object.values(state.factions)) {
      faction.eliminated = true;
    }
    state.units = [];
    state.caravans = [];
    for (const city of state.cities) city.ownerFactionId = null;
    const events: Parameters<typeof evaluateVictory>[1] = [];
    evaluateVictory(state, events);
    const finishedStatus: unknown = state.status;
    const finishedOutcome: unknown = state.outcome;
    expect(finishedStatus).toBe("finished");
    expect(finishedOutcome).toBe("draw");
    expect(state.winnerTeamId).toBeNull();
    expect(events.some((e) => e.type === "victory" && e.outcome === "draw")).toBe(true);
  });
});

describe("hexagonal movement", () => {
  test("units move and attack across all six hex directions", () => {
    const state = twoFactionGame();
    const alphaUnit = state.units.find((u) => u.factionId === "alpha")!;
    const betaUnit = state.units.find((u) => u.factionId === "beta")!;
    alphaUnit.x = 3;
    alphaUnit.y = 3;
    betaUnit.x = 4;
    betaUnit.y = 4;
    const reachable = getReachableTiles(state, alphaUnit.id);
    // Odd row (3,3) reaches upper-right (4,2) and same-row left (2,3).
    expect(
      reachable.some((tile) => tile.x === 4 && tile.y === 2 && tile.cost === 2),
    ).toBe(true);
    expect(
      reachable.some((tile) => tile.x === 2 && tile.y === 3 && tile.cost === 2),
    ).toBe(true);
    expect(
      getAttackableTargets(state, alphaUnit.id).some(
        (target) => target.target.kind === "unit" && target.target.id === betaUnit.id,
      ),
    ).toBe(true);
    const moved = mustApply(state, {
      type: "move",
      factionId: "alpha",
      unitId: alphaUnit.id,
      to: { x: 4, y: 2 },
    });
    const moveEvent = moved.events.find((event) => event.type === "move");
    expect(moveEvent?.type).toBe("move");
    if (moveEvent?.type === "move") {
      expect(moveEvent.path[0]).toEqual({ x: 3, y: 3 });
      expect(moveEvent.path[moveEvent.path.length - 1]).toEqual({ x: 4, y: 2 });
      expect(moveEvent.path.length).toBe(2);
    }
  });
});

describe("city tiers", () => {
  test("tier economy scales income and starting treasury", () => {
    const map = makeOpenMap(8, 8, [
      { id: "small", x: 1, y: 1, tier: "small", income: 10, treasury: 20 },
      { id: "large", x: 6, y: 1, tier: "large", income: 10, treasury: 20 },
      { id: "capital", x: 4, y: 6, tier: "capital", income: 10, treasury: 20 },
    ]);
    const alpha = makeFaction("alpha", ["levy"], { name: "Alpha" });
    const beta = makeFaction("beta", ["levy"], { name: "Beta" });
    const state = makeGame({
      map,
      slots: [
        { faction: alpha, controller: "human", teamId: "team-1", startingCityId: "small" },
        { faction: beta, controller: "ai", teamId: "team-2", startingCityId: "large" },
      ],
    });
    expect(cityState(state, "small")).toMatchObject({
      tier: "small",
      income: 15,
      treasury: 35,
    });
    expect(cityState(state, "large")).toMatchObject({
      tier: "large",
      income: 20,
      treasury: 25,
    });
    expect(cityState(state, "capital")).toMatchObject({
      tier: "capital",
      income: 30,
      treasury: 30,
    });
  });

  test("fortification bonuses apply by tier to defenders", () => {
    const map = makeOpenMap(8, 8, [
      { id: "small", x: 1, y: 1, tier: "small" },
      { id: "large", x: 6, y: 1, tier: "large" },
      { id: "capital", x: 6, y: 6, tier: "capital" },
    ]);
    const alpha = makeFaction("alpha", ["levy"], { name: "Alpha" });
    const beta = makeFaction("beta", ["levy"], { name: "Beta" });
    const state = makeGame({
      map,
      slots: [
        { faction: alpha, controller: "human", teamId: "team-1", startingCityId: "small" },
        { faction: beta, controller: "ai", teamId: "team-2", startingCityId: "large" },
      ],
    });
    const alphaUnit = state.units.find((u) => u.factionId === "alpha")!;
    const betaUnit = state.units.find((u) => u.factionId === "beta")!;
    cityState(state, "capital").ownerFactionId = "beta";

    // Small town: +1 defense.
    betaUnit.x = 2;
    betaUnit.y = 1;
    const smallPreview = getAttackPreview(state, betaUnit.id, {
      kind: "unit",
      id: alphaUnit.id,
    })!;
    expect(smallPreview.breakdown.cityDefenseBonus).toBe(1);
    expect(smallPreview.breakdown.defenseMult).toBe(2);

    // Large city: +2 defense.
    alphaUnit.x = 5;
    alphaUnit.y = 1;
    betaUnit.x = 6;
    betaUnit.y = 1;
    const largePreview = getAttackPreview(state, alphaUnit.id, {
      kind: "unit",
      id: betaUnit.id,
    })!;
    expect(largePreview.breakdown.cityDefenseBonus).toBe(2);
    expect(largePreview.breakdown.defenseMult).toBe(3);
    expect(largePreview.breakdown.reasons.join(" ")).toContain("large city");

    // Main capital: +3 defense.
    alphaUnit.x = 5;
    alphaUnit.y = 6;
    betaUnit.x = 6;
    betaUnit.y = 6;
    const capitalPreview = getAttackPreview(state, alphaUnit.id, {
      kind: "unit",
      id: betaUnit.id,
    })!;
    expect(capitalPreview.breakdown.cityDefenseBonus).toBe(3);
    expect(capitalPreview.breakdown.defenseMult).toBe(4);
    expect(capitalPreview.breakdown.reasons.join(" ")).toContain("main capital");
  });

  test("starting-city suggestions prefer capitals, then large cities, then towns", () => {
    const map = makeOpenMap(8, 8, [
      { id: "c1", x: 1, y: 1, tier: "capital" },
      { id: "c2", x: 6, y: 6, tier: "capital" },
      { id: "c3", x: 4, y: 3, tier: "large" },
      { id: "c4", x: 1, y: 6, tier: "small" },
    ]);
    const two = suggestStartingCities(map, 2);
    expect(two).toHaveLength(2);
    expect(two.every((id) => id === "c1" || id === "c2")).toBe(true);
    const four = suggestStartingCities(map, 4);
    expect(four.slice(2).sort()).toEqual(["c3", "c4"]);
  });
});

describe("surround flanking bonus", () => {
  test("surrounding an enemy unit raises attack multiplier and preview odds", () => {
    const state = twoFactionGame();
    const alphaUnit = state.units.find((u) => u.factionId === "alpha")!;
    const betaUnit = state.units.find((u) => u.factionId === "beta")!;
    alphaUnit.x = 3;
    alphaUnit.y = 3;
    betaUnit.x = 4;
    betaUnit.y = 3;
    const basePreview = getAttackPreview(state, alphaUnit.id, {
      kind: "unit",
      id: betaUnit.id,
    })!;
    expect(basePreview.breakdown.surroundBonus).toBe(0);
    expect(basePreview.breakdown.attackMult).toBe(2);

    // One extra adjacent ally: two units around the enemy => +1 attack.
    state.units.push({
      ...alphaUnit,
      id: "unit-ally-1",
      x: 5,
      y: 3,
      life: alphaUnit.maxLife,
      hasMoved: true,
      hasActed: true,
    });
    const oneAlly = getAttackPreview(state, alphaUnit.id, {
      kind: "unit",
      id: betaUnit.id,
    })!;
    expect(oneAlly.breakdown.surroundBonus).toBe(1);
    expect(oneAlly.breakdown.attackMult).toBe(3);
    expect(oneAlly.probabilities.winProbability).toBeGreaterThan(
      basePreview.probabilities.winProbability,
    );

    // Second extra adjacent ally: three units around the enemy => +2 attack.
    state.units.push({
      ...alphaUnit,
      id: "unit-ally-2",
      x: 4,
      y: 2,
      life: alphaUnit.maxLife,
      hasMoved: true,
      hasActed: true,
    });
    const twoAllies = getAttackPreview(state, alphaUnit.id, {
      kind: "unit",
      id: betaUnit.id,
    })!;
    expect(twoAllies.breakdown.surroundBonus).toBe(2);
    expect(twoAllies.breakdown.attackMult).toBe(4);

    const result = mustApply(state, {
      type: "attack",
      factionId: "alpha",
      attackerId: alphaUnit.id,
      target: { kind: "unit", id: betaUnit.id },
    });
    const attackEvent = result.events.find((e) => e.type === "attack");
    expect(attackEvent?.type).toBe("attack");
    if (attackEvent?.type === "attack") {
      expect(attackEvent.attackMult).toBe(4);
    }
  });
});

describe("command validation", () => {
  test("rejects unknown faction, missing unit, and invalid coordinates", () => {
    const state = twoFactionGame();
    expect(
      applyCommand(state, { type: "endTurn", factionId: "nope" }).ok,
    ).toBe(false);
    expect(
      applyCommand(state, {
        type: "move",
        factionId: "alpha",
        unitId: "missing",
        to: { x: 2, y: 2 },
      }).ok,
    ).toBe(false);
    const unit = state.units.find((u) => u.factionId === "alpha")!;
    expect(
      applyCommand(state, {
        type: "move",
        factionId: "alpha",
        unitId: unit.id,
        to: { x: -1, y: 0 },
      }).ok,
    ).toBe(false);
    expect(
      applyCommand(state, {
        type: "wait",
        factionId: "alpha",
        unitId: unit.id,
      }).ok,
    ).toBe(true);
  });
});

