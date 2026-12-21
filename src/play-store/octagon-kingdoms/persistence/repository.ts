import { buildMatchSummary } from "../engine/rules";
import { stateHash } from "../engine/codec";
import type { GameCommand, GameState } from "../engine/types";
import { createPrefixedId } from "../ids";
import {
  okDb,
  type CustomFactionRecord,
  type CustomMapRecord,
  type CustomUnitRecord,
  type MatchRecord,
  type MatchStatus,
  type SaveMetadata,
  type SaveRecord,
} from "./db";

export const STORAGE_UNAVAILABLE_MESSAGE =
  "Saving unavailable; this session will not persist.";

let storageFailure: string | null = null;
const storageListeners: Array<(message: string | null) => void> = [];

export function getStorageFailure(): string | null {
  return storageFailure;
}

export function subscribeStorageFailure(
  listener: (message: string | null) => void,
): () => void {
  storageListeners.push(listener);
  return () => {
    const index = storageListeners.indexOf(listener);
    if (index >= 0) storageListeners.splice(index, 1);
  };
}

export function reportStorageFailure(error: unknown): void {
  if (storageFailure) return;
  storageFailure = STORAGE_UNAVAILABLE_MESSAGE;
  void error;
  for (const listener of [...storageListeners]) {
    listener(storageFailure);
  }
}

export function clearStorageFailure(): void {
  if (!storageFailure) return;
  storageFailure = null;
  for (const listener of [...storageListeners]) {
    listener(null);
  }
}

// In-memory fallback used when IndexedDB is unavailable. It keeps the current
// session playable; the banner explains that nothing persists across reloads.
const memoryUnits: Record<string, CustomUnitRecord> = {};
const memoryFactions: Record<string, CustomFactionRecord> = {};
const memoryMaps: Record<string, CustomMapRecord> = {};
const memorySaves: Record<string, SaveRecord> = {};
const memoryMatches: Record<string, MatchRecord> = {};

export async function probeStorage(): Promise<boolean> {
  try {
    if (typeof indexedDB === "undefined") {
      throw new Error("IndexedDB is unavailable");
    }
    await okDb.open();
    clearStorageFailure();
    return true;
  } catch (error) {
    reportStorageFailure(error);
    return false;
  }
}

function mergeById<T extends { id: string; updatedAt: number }>(
  primary: T[],
  fallback: T[],
): T[] {
  const byId: Record<string, T> = {};
  for (const item of primary) byId[item.id] = item;
  for (const item of fallback) {
    const existing = byId[item.id];
    if (!existing || item.updatedAt > existing.updatedAt) {
      byId[item.id] = item;
    }
  }
  return Object.values(byId);
}

// ---------------------------------------------------------------------------
// Custom content
// ---------------------------------------------------------------------------

export async function listCustomUnits(): Promise<CustomUnitRecord[]> {
  try {
    const rows = await okDb.customUnits.orderBy("updatedAt").reverse().toArray();
    return mergeById(rows, Object.values(memoryUnits));
  } catch (error) {
    reportStorageFailure(error);
    return Object.values(memoryUnits);
  }
}

export async function getCustomUnit(id: string): Promise<CustomUnitRecord | null> {
  try {
    const row = await okDb.customUnits.get(id);
    return row ?? memoryUnits[id] ?? null;
  } catch (error) {
    reportStorageFailure(error);
    return memoryUnits[id] ?? null;
  }
}

export async function saveCustomUnit(record: CustomUnitRecord): Promise<void> {
  memoryUnits[record.id] = record;
  try {
    await okDb.customUnits.put(record);
  } catch (error) {
    reportStorageFailure(error);
  }
}

export async function deleteCustomUnit(
  id: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const factions = await listCustomFactions();
  const referencing = factions.find((faction) => faction.roster.includes(id));
  if (referencing) {
    return {
      ok: false,
      error: `Cannot delete this unit while "${referencing.name}" includes it in its roster. Remove it from the faction first.`,
    };
  }
  delete memoryUnits[id];
  try {
    await okDb.customUnits.delete(id);
  } catch (error) {
    reportStorageFailure(error);
  }
  return { ok: true };
}

export async function listCustomFactions(): Promise<CustomFactionRecord[]> {
  try {
    const rows = await okDb.customFactions
      .orderBy("updatedAt")
      .reverse()
      .toArray();
    return mergeById(rows, Object.values(memoryFactions));
  } catch (error) {
    reportStorageFailure(error);
    return Object.values(memoryFactions);
  }
}

export async function saveCustomFaction(record: CustomFactionRecord): Promise<void> {
  memoryFactions[record.id] = record;
  try {
    await okDb.customFactions.put(record);
  } catch (error) {
    reportStorageFailure(error);
  }
}

export async function deleteCustomFaction(id: string): Promise<void> {
  delete memoryFactions[id];
  try {
    await okDb.customFactions.delete(id);
  } catch (error) {
    reportStorageFailure(error);
  }
}

export async function listCustomMaps(): Promise<CustomMapRecord[]> {
  try {
    const rows = await okDb.customMaps.orderBy("updatedAt").reverse().toArray();
    return mergeById(rows, Object.values(memoryMaps));
  } catch (error) {
    reportStorageFailure(error);
    return Object.values(memoryMaps);
  }
}

export async function saveCustomMap(record: CustomMapRecord): Promise<void> {
  memoryMaps[record.id] = record;
  try {
    await okDb.customMaps.put(record);
  } catch (error) {
    reportStorageFailure(error);
  }
}

export async function deleteCustomMap(id: string): Promise<void> {
  delete memoryMaps[id];
  try {
    await okDb.customMaps.delete(id);
  } catch (error) {
    reportStorageFailure(error);
  }
}

// ---------------------------------------------------------------------------
// Saves and matches
// ---------------------------------------------------------------------------

export function buildSaveMetadata(
  state: GameState,
  matchName: string,
): SaveMetadata {
  const activeFaction = state.activeFactionId
    ? state.setup.factions[state.activeFactionId]
    : null;
  const controllerSummary = state.setup.slots
    .map((slot) => {
      const name = state.setup.factions[slot.factionId]?.name ?? slot.factionId;
      return `${name}: ${slot.controller === "human" ? "Human" : "AI"}`;
    })
    .join(" · ");
  return {
    name: matchName,
    matchName,
    mapName: state.setup.map.name,
    mode: state.setup.victory.mode,
    activeFactionName: activeFaction?.name ?? null,
    round: state.round,
    controllerSummary,
  };
}

export function autosaveIdFor(matchId: string): string {
  return `autosave-${matchId}`;
}

async function readMatchInternal(matchId: string): Promise<MatchRecord | null> {
  try {
    const row = await okDb.matches.get(matchId);
    const memory = memoryMatches[matchId];
    if (row && memory) {
      return memory.updatedAt >= row.updatedAt ? memory : row;
    }
    return row ?? memory ?? null;
  } catch (error) {
    reportStorageFailure(error);
    return memoryMatches[matchId] ?? null;
  }
}

async function readSaveInternal(saveId: string): Promise<SaveRecord | null> {
  try {
    const row = await okDb.saves.get(saveId);
    const memory = memorySaves[saveId];
    if (row && memory) {
      return memory.updatedAt >= row.updatedAt ? memory : row;
    }
    return row ?? memory ?? null;
  } catch (error) {
    reportStorageFailure(error);
    return memorySaves[saveId] ?? null;
  }
}

async function putMatchAndSave(
  match: MatchRecord,
  save?: SaveRecord,
): Promise<void> {
  memoryMatches[match.id] = match;
  if (save) memorySaves[save.id] = save;
  try {
    if (save) {
      await okDb.transaction("rw", okDb.matches, okDb.saves, async () => {
        await okDb.matches.put(match);
        await okDb.saves.put(save);
      });
    } else {
      await okDb.matches.put(match);
    }
  } catch (error) {
    reportStorageFailure(error);
  }
}

export async function createMatch(input: {
  id?: string;
  name: string;
  initialState: GameState;
  now?: number;
}): Promise<{ matchId: string; saveId: string }> {
  const now = input.now ?? Date.now();
  const matchId = input.id ?? createPrefixedId("match");
  const saveId = autosaveIdFor(matchId);
  const match: MatchRecord = {
    id: matchId,
    status: "in-progress",
    createdAt: now,
    updatedAt: now,
    mode: input.initialState.setup.victory.mode,
    name: input.name.trim() || input.initialState.setup.map.name,
    initialState: input.initialState,
    commands: [],
  };
  const save: SaveRecord = {
    id: saveId,
    matchId,
    updatedAt: now,
    kind: "autosave",
    createdAt: now,
    name: `${match.name} — Round 1`,
    initialState: input.initialState,
    commands: [],
    state: input.initialState,
    metadata: buildSaveMetadata(input.initialState, match.name),
  };
  await putMatchAndSave(match, save);
  return { matchId, saveId };
}

export async function autosaveMatch(input: {
  matchId: string;
  initialState: GameState;
  commands: GameCommand[];
  state: GameState;
  name?: string;
  now?: number;
}): Promise<void> {
  const now = input.now ?? Date.now();
  const existingMatch = await readMatchInternal(input.matchId);
  const saveId = autosaveIdFor(input.matchId);
  const existingSave = await readSaveInternal(saveId);
  const matchName =
    input.name ?? existingMatch?.name ?? input.state.setup.map.name;
  const match: MatchRecord = {
    id: input.matchId,
    status: "in-progress",
    createdAt: existingMatch?.createdAt ?? now,
    updatedAt: now,
    mode: input.state.setup.victory.mode,
    name: matchName,
    initialState: input.initialState,
    commands: [...input.commands],
  };
  const save: SaveRecord = {
    id: saveId,
    matchId: input.matchId,
    updatedAt: now,
    kind: "autosave",
    createdAt: existingSave?.createdAt ?? now,
    name: `${matchName} — Round ${input.state.round}`,
    initialState: input.initialState,
    commands: [...input.commands],
    state: input.state,
    metadata: buildSaveMetadata(input.state, matchName),
  };
  await putMatchAndSave(match, save);
}

export async function createManualSave(input: {
  id?: string;
  matchId: string;
  initialState: GameState;
  commands: GameCommand[];
  state: GameState;
  matchName?: string;
  now?: number;
}): Promise<{ ok: true; id: string }> {
  const now = input.now ?? Date.now();
  const id = input.id ?? createPrefixedId("save");
  const existingMatch = await readMatchInternal(input.matchId);
  const matchName =
    input.matchName ?? existingMatch?.name ?? input.state.setup.map.name;
  const record: SaveRecord = {
    id,
    matchId: input.matchId,
    updatedAt: now,
    kind: "manual",
    createdAt: now,
    name: `Manual Save — ${input.state.setup.map.name} — Round ${input.state.round}`,
    initialState: input.initialState,
    commands: [...input.commands],
    state: input.state,
    metadata: buildSaveMetadata(input.state, matchName),
  };
  memorySaves[id] = record;
  try {
    await okDb.saves.put(record);
  } catch (error) {
    reportStorageFailure(error);
  }
  return { ok: true, id };
}

export async function completeMatch(input: {
  matchId: string;
  initialState: GameState;
  commands: GameCommand[];
  state: GameState;
  name?: string;
  now?: number;
}): Promise<void> {
  const now = input.now ?? Date.now();
  const existingMatch = await readMatchInternal(input.matchId);
  const createdAt = existingMatch?.createdAt ?? input.state.setup.createdAt ?? now;
  const name = input.name ?? existingMatch?.name ?? input.state.setup.map.name;
  const summary = {
    ...buildMatchSummary(input.state),
    completedAt: now,
    durationMs: Math.max(0, now - createdAt),
  };
  const match: MatchRecord = {
    id: input.matchId,
    status: "completed",
    createdAt,
    updatedAt: now,
    mode: input.state.setup.victory.mode,
    name,
    initialState: input.initialState,
    commands: [...input.commands],
    summary,
    stateHash: stateHash(input.state),
  };
  memoryMatches[input.matchId] = match;
  const autosaveId = autosaveIdFor(input.matchId);
  delete memorySaves[autosaveId];
  try {
    await okDb.transaction("rw", okDb.matches, okDb.saves, async () => {
      await okDb.matches.put(match);
      await okDb.saves
        .where("matchId")
        .equals(input.matchId)
        .filter((save) => save.kind === "autosave")
        .delete();
    });
  } catch (error) {
    reportStorageFailure(error);
  }
}

export async function getMatch(matchId: string): Promise<MatchRecord | null> {
  return readMatchInternal(matchId);
}

export async function getSave(saveId: string): Promise<SaveRecord | null> {
  return readSaveInternal(saveId);
}

export async function getAutosaveForMatch(
  matchId: string,
): Promise<SaveRecord | null> {
  let dbAutosave: SaveRecord | null = null;
  try {
    const rows = await okDb.saves.where("matchId").equals(matchId).toArray();
    dbAutosave = rows.find((save) => save.kind === "autosave") ?? null;
  } catch (error) {
    reportStorageFailure(error);
  }
  const memoryAutosave =
    Object.values(memorySaves).find(
      (save) => save.matchId === matchId && save.kind === "autosave",
    ) ?? null;
  if (dbAutosave && memoryAutosave) {
    return memoryAutosave.updatedAt >= dbAutosave.updatedAt
      ? memoryAutosave
      : dbAutosave;
  }
  return dbAutosave ?? memoryAutosave;
}

export async function listSaves(): Promise<SaveRecord[]> {
  let rows: SaveRecord[] = [];
  try {
    rows = await okDb.saves.orderBy("updatedAt").reverse().toArray();
  } catch (error) {
    reportStorageFailure(error);
  }
  const merged = mergeById(rows, Object.values(memorySaves));
  return merged.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function listMatches(status?: MatchStatus): Promise<MatchRecord[]> {
  let rows: MatchRecord[] = [];
  try {
    rows = await okDb.matches.orderBy("updatedAt").reverse().toArray();
  } catch (error) {
    reportStorageFailure(error);
  }
  const merged = mergeById(rows, Object.values(memoryMatches)).sort(
    (a, b) => b.updatedAt - a.updatedAt,
  );
  if (status) {
    return merged.filter((match) => match.status === status);
  }
  return merged;
}

export async function listCompletedMatches(): Promise<MatchRecord[]> {
  return listMatches("completed");
}

export async function listInProgressMatches(): Promise<MatchRecord[]> {
  return listMatches("in-progress");
}

export async function deleteSave(
  saveId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const existing = await readSaveInternal(saveId);
  if (!existing) {
    return { ok: false, error: "Save not found." };
  }
  delete memorySaves[saveId];
  try {
    await okDb.saves.delete(saveId);
  } catch (error) {
    reportStorageFailure(error);
  }
  if (existing.kind === "autosave") {
    const match = await readMatchInternal(existing.matchId);
    if (match && match.status === "in-progress") {
      const updated: MatchRecord = {
        ...match,
        status: "abandoned",
        updatedAt: Date.now(),
      };
      memoryMatches[updated.id] = updated;
      try {
        await okDb.matches.put(updated);
      } catch (error) {
        reportStorageFailure(error);
      }
    }
  }
  return { ok: true };
}

export async function forkFromSave(
  save: SaveRecord,
  now = Date.now(),
): Promise<{ matchId: string; saveId: string }> {
  const matchId = createPrefixedId("match");
  const saveId = autosaveIdFor(matchId);
  const name = `${save.metadata.matchName || save.name} (fork)`;
  const match: MatchRecord = {
    id: matchId,
    status: "in-progress",
    createdAt: now,
    updatedAt: now,
    mode: save.metadata.mode,
    name,
    initialState: save.initialState,
    commands: [...save.commands],
  };
  const autosave: SaveRecord = {
    id: saveId,
    matchId,
    updatedAt: now,
    kind: "autosave",
    createdAt: now,
    name: `${name} — Round ${save.state.round}`,
    initialState: save.initialState,
    commands: [...save.commands],
    state: save.state,
    metadata: {
      ...save.metadata,
      name,
      matchName: name,
    },
  };
  await putMatchAndSave(match, autosave);
  return { matchId, saveId };
}

export function resetMemoryStoreForTests(): void {
  for (const key of Object.keys(memoryUnits)) delete memoryUnits[key];
  for (const key of Object.keys(memoryFactions)) delete memoryFactions[key];
  for (const key of Object.keys(memoryMaps)) delete memoryMaps[key];
  for (const key of Object.keys(memorySaves)) delete memorySaves[key];
  for (const key of Object.keys(memoryMatches)) delete memoryMatches[key];
}
