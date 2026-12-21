"use client";

import { useSyncExternalStore } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import {
  getAutosaveForMatch,
  getMatch,
  getSave,
  getStorageFailure,
  listCompletedMatches,
  listCustomFactions,
  listCustomMaps,
  listCustomUnits,
  listInProgressMatches,
  listSaves,
  subscribeStorageFailure,
} from "./repository";
import type { SaveRecord } from "./db";

export function useCustomUnits() {
  return useLiveQuery(() => listCustomUnits(), [], []);
}

export function useCustomFactions() {
  return useLiveQuery(() => listCustomFactions(), [], []);
}

export function useCustomMaps() {
  return useLiveQuery(() => listCustomMaps(), [], []);
}

export function useSaves() {
  return useLiveQuery(() => listSaves(), [], []);
}

export function useCompletedMatches() {
  return useLiveQuery(() => listCompletedMatches(), [], []);
}

export function useInProgressMatches() {
  return useLiveQuery(() => listInProgressMatches(), [], []);
}

export function useMatchRecord(id: string | null) {
  return useLiveQuery(
    () => (id ? getMatch(id) : Promise.resolve(null)),
    [id],
    undefined,
  );
}

export function useSaveRecord(id: string | null) {
  return useLiveQuery(
    () => (id ? getSave(id) : Promise.resolve(null)),
    [id],
    undefined,
  );
}

export function useAutosaveRecord(matchId: string | null) {
  return useLiveQuery(
    () => (matchId ? getAutosaveForMatch(matchId) : Promise.resolve(null)),
    [matchId],
    undefined,
  ) as SaveRecord | null | undefined;
}

export function useStorageFailure(): string | null {
  return useSyncExternalStore(
    subscribeStorageFailure,
    getStorageFailure,
    () => null,
  );
}
