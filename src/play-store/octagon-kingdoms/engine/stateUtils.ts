import type { GameState, GameStats, LogEntry, LogKind } from "./types";

export const MAX_LOG_ENTRIES = 240;

export function emptyGameStats(): GameStats {
  return {
    citiesCaptured: {},
    unitsLost: {},
    caravansDelivered: {},
    caravansLost: {},
    goldDelivered: {},
    goldPlundered: {},
  };
}

export function cloneGameState(state: GameState): GameState {
  const factions: GameState["factions"] = {};
  for (const [id, faction] of Object.entries(state.factions)) {
    factions[id] = { ...faction };
  }
  return {
    ...state,
    setup: state.setup,
    turnOrder: [...state.turnOrder],
    factions,
    units: state.units.map((unit) => ({ ...unit })),
    cities: state.cities.map((city) => ({ ...city })),
    caravans: state.caravans.map((caravan) => ({ ...caravan })),
    log: state.log.map((entry) => ({ ...entry })),
    stats: {
      citiesCaptured: { ...state.stats.citiesCaptured },
      unitsLost: { ...state.stats.unitsLost },
      caravansDelivered: { ...state.stats.caravansDelivered },
      caravansLost: { ...state.stats.caravansLost },
      goldDelivered: { ...state.stats.goldDelivered },
      goldPlundered: { ...state.stats.goldPlundered },
    },
  };
}

export function addLog(
  state: GameState,
  kind: LogKind,
  text: string,
  factionId: string | null = null,
): LogEntry {
  const entry: LogEntry = {
    id: state.nextLogId,
    round: state.round,
    kind,
    text,
    factionId,
  };
  state.nextLogId += 1;
  state.log.push(entry);
  if (state.log.length > MAX_LOG_ENTRIES) {
    state.log.splice(0, state.log.length - MAX_LOG_ENTRIES);
  }
  return entry;
}

export function bumpStat(
  record: Record<string, number>,
  key: string,
  amount = 1,
): void {
  record[key] = (record[key] ?? 0) + amount;
}

export function entityIdNumber(id: string): number {
  const match = /(\d+)$/.exec(id);
  return match ? Number(match[1]) : 0;
}

export function compareEntityIds(a: string, b: string): number {
  const na = entityIdNumber(a);
  const nb = entityIdNumber(b);
  if (na !== nb) return na - nb;
  return a < b ? -1 : a > b ? 1 : 0;
}
