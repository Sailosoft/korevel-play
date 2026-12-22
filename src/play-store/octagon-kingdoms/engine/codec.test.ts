import { describe, expect, test } from "bun:test";
import {
  deserializeGameState,
  replayCommands,
  replayPrefix,
  serializeGameState,
  stateHash,
  truncateCommands,
  validateGameState,
  verifyReplay,
} from "./codec";
import { applyCommand } from "./rules";
import { cloneGameState } from "./stateUtils";
import { makeFaction, makeGame, makeOpenMap } from "./testUtils";
import type { GameCommand, GameState } from "./types";

function initialState(): GameState {
  const map = makeOpenMap(8, 8, [
    { id: "c1", x: 1, y: 1 },
    { id: "c2", x: 6, y: 6 },
  ]);
  const alpha = makeFaction("alpha", ["levy", "spearman"], { name: "Alpha" });
  const beta = makeFaction("beta", ["levy", "spearman"], { name: "Beta" });
  return makeGame({
    map,
    slots: [
      { faction: alpha, controller: "human", teamId: "team-1", startingCityId: "c1" },
      { faction: beta, controller: "ai", teamId: "team-2", startingCityId: "c2" },
    ],
  });
}

function mustApply(state: GameState, command: GameCommand) {
  const result = applyCommand(state, command);
  if (!result.ok) throw new Error(command.type + ": " + result.error);
  return result.state;
}

describe("state codec", () => {
  test("round-trips a snapshot through JSON", () => {
    const state = initialState();
    const serialized = serializeGameState(state);
    const decoded = deserializeGameState(serialized);
    expect(decoded.ok).toBe(true);
    if (decoded.ok) {
      expect(decoded.state).toEqual(state);
      expect(JSON.stringify(decoded.state)).toBe(serialized);
    }
    expect(validateGameState(state).ok).toBe(true);
  });

  test("rejects unsupported versions and malformed shapes", () => {
    const state = initialState();
    const oldVersion = validateGameState({
      ...state,
      version: 999,
    });
    expect(oldVersion.ok).toBe(false);
    if (!oldVersion.ok) {
      expect(oldVersion.error).toContain("version");
    }
    expect(validateGameState({ ...state, units: "nope" }).ok).toBe(false);
    expect(validateGameState({ ...state, setup: null }).ok).toBe(false);
    expect(validateGameState(null).ok).toBe(false);
    expect(deserializeGameState("{not json").ok).toBe(false);
    const badTier = validateGameState({
      ...state,
      cities: state.cities.map((city, index) =>
        index === 0 ? { ...city, tier: "mega" } : city,
      ),
    });
    expect(badTier.ok).toBe(false);
  });
});

describe("replay determinism", () => {
  test("replaying the same commands reproduces identical state including RNG and log", () => {
    const initial = initialState();
    const commands: GameCommand[] = [
      { type: "move", factionId: "alpha", unitId: "unit-1", to: { x: 2, y: 1 } },
      { type: "wait", factionId: "alpha", unitId: "unit-1" },
      { type: "endTurn", factionId: "alpha" },
      { type: "move", factionId: "beta", unitId: "unit-2", to: { x: 5, y: 6 } },
      { type: "wait", factionId: "beta", unitId: "unit-2" },
      { type: "endTurn", factionId: "beta" },
      { type: "recruit", factionId: "alpha", cityId: "c1", unitDefId: "spearman" },
      { type: "endTurn", factionId: "alpha" },
    ];
    let expected = initial;
    for (const command of commands) {
      expected = mustApply(expected, command);
    }
    const replay = replayCommands(initial, commands);
    expect(replay.errors).toEqual([]);
    expect(replay.applied).toBe(commands.length);
    expect(JSON.stringify(replay.state)).toBe(JSON.stringify(expected));
    expect(stateHash(replay.state)).toBe(stateHash(expected));
    expect(replay.state.log).toEqual(expected.log);
    expect(replay.state.rngState).toBe(expected.rngState);
  });

  test("reports the first invalid command instead of corrupting history", () => {
    const initial = initialState();
    const replay = replayCommands(initial, [
      { type: "endTurn", factionId: "alpha" },
      { type: "endTurn", factionId: "alpha" },
    ]);
    expect(replay.applied).toBe(1);
    expect(replay.errors).toHaveLength(1);
    expect(replay.state.activeFactionId).toBe("beta");
  });

  test("verifies replay hashes and reports mismatches", () => {
    const initial = initialState();
    const commands: GameCommand[] = [
      { type: "move", factionId: "alpha", unitId: "unit-1", to: { x: 2, y: 1 } },
      { type: "wait", factionId: "alpha", unitId: "unit-1" },
      { type: "endTurn", factionId: "alpha" },
    ];
    const state = replayCommands(initial, commands);
    const good = verifyReplay(initial, commands, stateHash(state.state));
    expect(good.ok).toBe(true);
    expect(good.error).toBeNull();
    const bad = verifyReplay(initial, commands, "deadbeef-0");
    expect(bad.ok).toBe(false);
    expect(bad.error).toContain("does not match");
  });
});

describe("save prefix truncation and fork", () => {
  test("truncates command prefixes and replays them from the initial snapshot", () => {
    const initial = initialState();
    const commands: GameCommand[] = [
      { type: "move", factionId: "alpha", unitId: "unit-1", to: { x: 2, y: 1 } },
      { type: "wait", factionId: "alpha", unitId: "unit-1" },
      { type: "endTurn", factionId: "alpha" },
      { type: "move", factionId: "beta", unitId: "unit-2", to: { x: 5, y: 6 } },
    ];
    expect(truncateCommands(commands, 2)).toHaveLength(2);
    expect(truncateCommands(commands, 99)).toHaveLength(4);
    expect(truncateCommands(commands, -5)).toHaveLength(0);

    const prefix = replayPrefix(initial, commands, 3);
    expect(prefix.ok).toBe(true);
    let expected = initial;
    for (const command of commands.slice(0, 3)) {
      expected = mustApply(expected, command);
    }
    if (prefix.ok) {
      expect(JSON.stringify(prefix.state)).toBe(JSON.stringify(expected));
      expect(prefix.state.activeFactionId).toBe("beta");
    }
    expect(replayPrefix(initial, commands, 99).ok).toBe(false);
    expect(replayPrefix(initial, commands, -1).ok).toBe(false);
  });

  test("forking from a prefix leaves the original initial snapshot untouched", () => {
    const initial = initialState();
    const snapshot = cloneGameState(initial);
    const commands: GameCommand[] = [
      { type: "move", factionId: "alpha", unitId: "unit-1", to: { x: 2, y: 1 } },
      { type: "endTurn", factionId: "alpha" },
    ];
    const fork = replayPrefix(snapshot, commands, 1);
    expect(fork.ok).toBe(true);
    if (fork.ok) {
      expect(fork.state.activeFactionId).toBe("alpha");
      expect(fork.state.units.find((u) => u.id === "unit-1")!.x).toBe(2);
    }
    expect(snapshot.units.find((u) => u.id === "unit-1")!.x).toBe(1);
    expect(snapshot.round).toBe(1);
  });
});
