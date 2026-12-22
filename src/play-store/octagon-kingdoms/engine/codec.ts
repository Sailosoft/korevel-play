import { CITY_TIERS } from "../data/cities";
import { applyCommand } from "./rules";
import {
  GAME_STATE_VERSION,
  type GameCommand,
  type GameState,
} from "./types";

export type DecodeResult =
  | { ok: true; state: GameState }
  | { ok: false; error: string };

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function fail(message: string): DecodeResult {
  return { ok: false, error: `Incompatible save data: ${message}` };
}

/** Handwritten structural and version validation for persisted states. */
export function validateGameState(value: unknown): DecodeResult {
  if (!isObject(value)) return fail("state must be an object.");
  if (value.version !== GAME_STATE_VERSION) {
    return fail(
      `unsupported state version ${String(value.version)} (expected ${GAME_STATE_VERSION}).`,
    );
  }
  const setup = value.setup;
  if (!isObject(setup)) return fail("missing setup snapshot.");
  if (!isObject(setup.map)) return fail("missing map snapshot.");
  const map = setup.map;
  if (
    !Number.isInteger(map.width) ||
    !Number.isInteger(map.height) ||
    !Array.isArray(map.terrain) ||
    !Array.isArray(map.cities)
  ) {
    return fail("map snapshot is malformed.");
  }
  if (map.terrain.length !== (map.width as number) * (map.height as number)) {
    return fail("map terrain does not match its dimensions.");
  }
  if (!isObject(setup.units) || !isObject(setup.factions)) {
    return fail("unit or faction definitions are missing.");
  }
  if (!Array.isArray(setup.slots) || !Array.isArray(setup.teams)) {
    return fail("slots or teams are missing.");
  }
  if (!isObject(setup.victory) || typeof setup.victory.mode !== "string") {
    return fail("victory configuration is missing.");
  }
  if (!isFiniteNumber(setup.seed) || !isFiniteNumber(setup.createdAt)) {
    return fail("setup seed or timestamp is invalid.");
  }

  if (!isFiniteNumber(value.round) || (value.round as number) < 1) {
    return fail("round counter is invalid.");
  }
  if (
    value.activeFactionId !== null &&
    typeof value.activeFactionId !== "string"
  ) {
    return fail("active faction is invalid.");
  }
  if (
    !Array.isArray(value.turnOrder) ||
    !value.turnOrder.every((id) => typeof id === "string")
  ) {
    return fail("turn order is invalid.");
  }
  if (!isFiniteNumber(value.turnIndex)) return fail("turn index is invalid.");
  if (!isObject(value.factions)) return fail("faction state is missing.");
  if (!Array.isArray(value.units)) return fail("units are missing.");
  if (!Array.isArray(value.cities)) return fail("cities are missing.");
  if (!Array.isArray(value.caravans)) return fail("caravans are missing.");
  if (!isFiniteNumber(value.rngState)) return fail("rng state is invalid.");
  if (!Array.isArray(value.log)) return fail("log is missing.");
  if (
    !isFiniteNumber(value.nextLogId) ||
    !isFiniteNumber(value.nextUnitId) ||
    !isFiniteNumber(value.nextCaravanId)
  ) {
    return fail("id counters are invalid.");
  }
  if (value.status !== "active" && value.status !== "finished") {
    return fail("match status is invalid.");
  }
  if (
    value.winnerTeamId !== null &&
    typeof value.winnerTeamId !== "string"
  ) {
    return fail("winner team id is invalid.");
  }
  if (
    value.outcome !== null &&
    value.outcome !== "winner" &&
    value.outcome !== "draw"
  ) {
    return fail("outcome is invalid.");
  }
  const stats = value.stats;
  if (!isObject(stats)) return fail("stats are missing.");
  for (const key of [
    "citiesCaptured",
    "unitsLost",
    "caravansDelivered",
    "caravansLost",
    "goldDelivered",
    "goldPlundered",
  ]) {
    if (!isObject(stats[key])) return fail(`stats.${key} is missing.`);
  }

  for (const entry of value.units as unknown[]) {
    if (
      !isObject(entry) ||
      typeof entry.id !== "string" ||
      typeof entry.factionId !== "string" ||
      typeof entry.defId !== "string" ||
      !isFiniteNumber(entry.x) ||
      !isFiniteNumber(entry.y) ||
      !isFiniteNumber(entry.life) ||
      !isFiniteNumber(entry.maxLife)
    ) {
      return fail("unit entry is malformed.");
    }
  }
  for (const entry of value.cities as unknown[]) {
    if (
      !isObject(entry) ||
      typeof entry.id !== "string" ||
      typeof entry.name !== "string" ||
      !isFiniteNumber(entry.x) ||
      !isFiniteNumber(entry.y) ||
      !isFiniteNumber(entry.treasury) ||
      !isFiniteNumber(entry.income) ||
      (entry.ownerFactionId !== null &&
        typeof entry.ownerFactionId !== "string") ||
      (entry.tier !== undefined &&
        !CITY_TIERS.includes(entry.tier as (typeof CITY_TIERS)[number]))
    ) {
      return fail("city entry is malformed.");
    }
  }
  for (const entry of map.cities as unknown[]) {
    if (
      !isObject(entry) ||
      typeof entry.id !== "string" ||
      typeof entry.name !== "string" ||
      !isFiniteNumber(entry.x) ||
      !isFiniteNumber(entry.y) ||
      (entry.tier !== undefined &&
        !CITY_TIERS.includes(entry.tier as (typeof CITY_TIERS)[number]))
    ) {
      return fail("map city entry is malformed.");
    }
  }
  for (const entry of value.caravans as unknown[]) {
    if (
      !isObject(entry) ||
      typeof entry.id !== "string" ||
      typeof entry.factionId !== "string" ||
      typeof entry.destinationCityId !== "string" ||
      !isFiniteNumber(entry.x) ||
      !isFiniteNumber(entry.y) ||
      !isFiniteNumber(entry.cargo) ||
      !isFiniteNumber(entry.life) ||
      !isFiniteNumber(entry.maxLife)
    ) {
      return fail("caravan entry is malformed.");
    }
  }
  for (const entry of value.log as unknown[]) {
    if (
      !isObject(entry) ||
      !isFiniteNumber(entry.id) ||
      typeof entry.text !== "string"
    ) {
      return fail("log entry is malformed.");
    }
  }
  return { ok: true, state: value as unknown as GameState };
}

export function serializeGameState(state: GameState): string {
  return JSON.stringify(state);
}

export function deserializeGameState(serialized: string): DecodeResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(serialized);
  } catch {
    return fail("save data is not valid JSON.");
  }
  return validateGameState(parsed);
}

export interface CommandReplayResult {
  state: GameState;
  errors: string[];
  applied: number;
}

/** Re-applies recorded commands from a snapshot using the exact rule reducer. */
export function replayCommands(
  initialState: GameState,
  commands: GameCommand[],
): CommandReplayResult {
  let state = initialState;
  let applied = 0;
  const errors: string[] = [];
  for (let i = 0; i < commands.length; i += 1) {
    const command = commands[i];
    const result = applyCommand(state, command);
    if (!result.ok) {
      errors.push(`Command ${i + 1} (${command.type}) rejected: ${result.error}`);
      break;
    }
    state = result.state;
    applied += 1;
  }
  return { state, errors, applied };
}

export function truncateCommands(
  commands: GameCommand[],
  prefixLength: number,
): GameCommand[] {
  const length = Math.max(0, Math.min(commands.length, Math.floor(prefixLength)));
  return commands.slice(0, length);
}

export function replayPrefix(
  initialState: GameState,
  commands: GameCommand[],
  prefixLength: number,
): { ok: true; state: GameState } | { ok: false; error: string } {
  if (!Number.isInteger(prefixLength) || prefixLength < 0 || prefixLength > commands.length) {
    return { ok: false, error: "Command prefix length is out of range." };
  }
  const replay = replayCommands(initialState, truncateCommands(commands, prefixLength));
  if (replay.errors.length > 0) {
    return { ok: false, error: replay.errors[0] };
  }
  return { ok: true, state: replay.state };
}

/** Deterministic FNV-1a hash of a serialized state for replay verification. */
export function stateHash(state: GameState): string {
  const input = JSON.stringify(state);
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return `${hash.toString(16).padStart(8, "0")}-${input.length.toString(16)}`;
}

export interface ReplayVerification {
  ok: boolean;
  state: GameState | null;
  error: string | null;
  hash: string | null;
}

export function verifyReplay(
  initialState: GameState,
  commands: GameCommand[],
  expectedHash?: string | null,
): ReplayVerification {
  const replay = replayCommands(initialState, commands);
  if (replay.errors.length > 0) {
    return {
      ok: false,
      state: replay.state,
      error: replay.errors[0],
      hash: stateHash(replay.state),
    };
  }
  const hash = stateHash(replay.state);
  if (expectedHash && expectedHash !== hash) {
    return {
      ok: false,
      state: replay.state,
      error:
        "Replay reconstruction does not match the stored completion record.",
      hash,
    };
  }
  return { ok: true, state: replay.state, error: null, hash };
}
