import Dexie, { type Table } from "dexie";
import type {
  FactionDef,
  GameCommand,
  GameState,
  MapDef,
  MatchSummary,
  UnitDef,
  VictoryMode,
} from "../engine/types";

export interface CustomUnitRecord extends UnitDef {
  createdAt: number;
  updatedAt: number;
}

export interface CustomFactionRecord extends FactionDef {
  createdAt: number;
  updatedAt: number;
}

export interface CustomMapRecord extends MapDef {
  createdAt: number;
  updatedAt: number;
}

export interface SaveMetadata {
  name: string;
  matchName: string;
  mapName: string;
  mode: VictoryMode;
  activeFactionName: string | null;
  round: number;
  controllerSummary: string;
}

export interface SaveRecord {
  id: string;
  matchId: string;
  updatedAt: number;
  kind: "autosave" | "manual";
  createdAt: number;
  name: string;
  initialState: GameState;
  commands: GameCommand[];
  state: GameState;
  metadata: SaveMetadata;
}

export type MatchStatus = "in-progress" | "completed" | "abandoned";

export interface MatchRecord {
  id: string;
  status: MatchStatus;
  createdAt: number;
  updatedAt: number;
  mode: VictoryMode;
  name: string;
  initialState: GameState;
  commands: GameCommand[];
  summary?: MatchSummary;
  stateHash?: string;
}

export class OctagonKingdomsDatabase extends Dexie {
  customUnits!: Table<CustomUnitRecord, string>;
  customFactions!: Table<CustomFactionRecord, string>;
  customMaps!: Table<CustomMapRecord, string>;
  saves!: Table<SaveRecord, string>;
  matches!: Table<MatchRecord, string>;

  constructor() {
    super("korevel-play-octagon-kingdoms");
    this.version(1).stores({
      customUnits: "id, updatedAt, name, model",
      customFactions: "id, updatedAt, name",
      customMaps: "id, updatedAt, name",
      saves: "id, matchId, updatedAt, kind, createdAt",
      matches: "id, status, createdAt, updatedAt, mode",
    });
  }
}

export const okDb = new OctagonKingdomsDatabase();
