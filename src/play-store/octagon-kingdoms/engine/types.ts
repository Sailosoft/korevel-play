export interface Coord {
  x: number;
  y: number;
}

export type TerrainType = "plain" | "road" | "highland" | "mountain";

export type UnitTrait = "ranged" | "cavalry" | "siege";

export interface UnitDef {
  id: string;
  name: string;
  /** Built-in model 1-10 used to draw the unit. */
  model: number;
  atk: number;
  def: number;
  life: number;
  speed: number;
  range: number;
  traits: UnitTrait[];
  cost: number;
  isCustom?: boolean;
}

export type EmblemId =
  | "crown"
  | "mountain"
  | "eagle"
  | "scales"
  | "horse"
  | "leaf";

export interface FactionDef {
  id: string;
  name: string;
  theme: string;
  color: string;
  accent: string;
  emblem: EmblemId;
  roster: string[];
  isCustom?: boolean;
}

export type CityTier = "small" | "large" | "capital";

export interface CityDef {
  id: string;
  name: string;
  x: number;
  y: number;
  tier: CityTier;
  income: number;
  treasury: number;
}

export interface MapDef {
  id: string;
  name: string;
  description: string;
  width: number;
  height: number;
  /** Row-major terrain cells, length width * height, indexed y * width + x. */
  terrain: TerrainType[];
  cities: CityDef[];
  isCustom?: boolean;
}

export type Controller = "human" | "ai";

export interface TeamDef {
  id: string;
  name: string;
}

export type VictoryMode = "annihilation" | "city-target" | "priority-city";

export interface VictoryConfig {
  mode: VictoryMode;
  /** Required for city-target mode. */
  targetCityCount?: number;
}

export interface SetupSlot {
  /** Unique faction instance id used by commands and state. */
  factionId: string;
  /** Source faction definition id. */
  defId: string;
  controller: Controller;
  teamId: string;
  startingCityId: string;
}

export interface GameSetupSnapshot {
  map: MapDef;
  /** Resolved unit definitions snapshotted for this match. */
  units: Record<string, UnitDef>;
  /** Resolved faction definitions keyed by faction instance id. */
  factions: Record<string, FactionDef>;
  slots: SetupSlot[];
  teams: TeamDef[];
  victory: VictoryConfig;
  seed: number;
  createdAt: number;
}

export interface FactionState {
  id: string;
  teamId: string;
  eliminated: boolean;
}

export interface UnitState {
  id: string;
  factionId: string;
  defId: string;
  x: number;
  y: number;
  life: number;
  maxLife: number;
  hasMoved: boolean;
  hasActed: boolean;
}

export interface CityState {
  id: string;
  name: string;
  x: number;
  y: number;
  tier: CityTier;
  ownerFactionId: string | null;
  treasury: number;
  income: number;
  productionUsed: boolean;
  /** Original owner faction when this is a priority-city capital. */
  priorityFactionId: string | null;
}

export interface CaravanState {
  id: string;
  factionId: string;
  originCityId: string;
  destinationCityId: string;
  x: number;
  y: number;
  cargo: number;
  life: number;
  maxLife: number;
}

export type LogKind =
  | "info"
  | "combat"
  | "economy"
  | "city"
  | "caravan"
  | "system"
  | "elimination";

export interface LogEntry {
  id: number;
  round: number;
  kind: LogKind;
  text: string;
  factionId?: string | null;
}

export interface GameStats {
  citiesCaptured: Record<string, number>;
  unitsLost: Record<string, number>;
  caravansDelivered: Record<string, number>;
  caravansLost: Record<string, number>;
  goldDelivered: Record<string, number>;
  goldPlundered: Record<string, number>;
}

export interface GameState {
  version: number;
  setup: GameSetupSnapshot;
  round: number;
  activeFactionId: string | null;
  turnOrder: string[];
  turnIndex: number;
  factions: Record<string, FactionState>;
  units: UnitState[];
  cities: CityState[];
  caravans: CaravanState[];
  rngState: number;
  log: LogEntry[];
  nextLogId: number;
  nextUnitId: number;
  nextCaravanId: number;
  status: "active" | "finished";
  winnerTeamId: string | null;
  outcome: "winner" | "draw" | null;
  stats: GameStats;
}

export type AttackTarget =
  | { kind: "unit"; id: string }
  | { kind: "caravan"; id: string };

export type GameCommand =
  | { type: "move"; factionId: string; unitId: string; to: Coord }
  | {
      type: "attack";
      factionId: string;
      attackerId: string;
      target: AttackTarget;
    }
  | { type: "wait"; factionId: string; unitId: string }
  | {
      type: "recruit";
      factionId: string;
      cityId: string;
      unitDefId: string;
    }
  | {
      type: "dispatchCaravan";
      factionId: string;
      fromCityId: string;
      toCityId: string;
      amount: number;
    }
  | { type: "endTurn"; factionId: string };

export type AttackOutcome = "attacker" | "defender" | "tie";

export type GameEvent =
  | {
      type: "move";
      unitId: string;
      from: Coord;
      to: Coord;
      path: Coord[];
      captureCityId?: string;
    }
  | {
      type: "attack";
      attackerId: string;
      target: AttackTarget;
      attackerPos: Coord;
      targetPos: Coord;
      attackerDefId: string;
      attackerFactionId: string;
      targetFactionId: string;
      targetDefId: string | null;
      targetIsCaravan: boolean;
      attackerDie: number;
      defenderDie: number;
      attackMult: number;
      defenseMult: number;
      attackerTotal: number;
      defenderTotal: number;
      outcome: AttackOutcome;
      attackerDied: boolean;
      targetDied: boolean;
      plunder?: { amount: number; cityId: string | null };
    }
  | {
      type: "capture";
      cityId: string;
      factionId: string;
      fromFactionId: string | null;
    }
  | { type: "recruit"; cityId: string; unitId: string; unitDefId: string; cost: number }
  | { type: "dispatch"; caravanId: string; fromCityId: string; toCityId: string; amount: number }
  | { type: "caravanDelivered"; caravanId: string; cityId: string; amount: number }
  | {
      type: "caravanRerouted";
      caravanId: string;
      fromCityId: string;
      toCityId: string;
    }
  | {
      type: "caravanPlundered";
      caravanId: string;
      factionId: string;
      cityId: string | null;
      amount: number;
    }
  | { type: "caravanLost"; caravanId: string; cargo: number }
  | { type: "wait"; unitId: string }
  | { type: "eliminated"; factionId: string; reason: "priority" | "annihilation" }
  | { type: "turnStart"; factionId: string; round: number }
  | { type: "turnEnd"; factionId: string }
  | {
      type: "victory";
      winnerTeamId: string | null;
      outcome: "winner" | "draw";
    };

export type CommandResult =
  | { ok: true; state: GameState; events: GameEvent[] }
  | { ok: false; error: string };

export interface ReachableTile {
  x: number;
  y: number;
  cost: number;
  captureCityId?: string;
}

export interface AttackModifierBreakdown {
  attackBase: number;
  rangedHighlandBonus: number;
  siegeCityBonus: number;
  cavalryPenalty: number;
  surroundBonus: number;
  attackMult: number;
  defenseBase: number;
  highlandDefenseBonus: number;
  cityDefenseBonus: number;
  defenseMult: number;
  reasons: string[];
}

export interface AttackProbabilities {
  /** Counts out of 36 rolls. */
  win: number;
  tie: number;
  loss: number;
  winProbability: number;
  tieProbability: number;
  lossProbability: number;
}

export interface AttackPreview {
  attackerId: string;
  target: AttackTarget;
  attackerName: string;
  targetName: string;
  attackerLife: number;
  attackerMaxLife: number;
  targetLife: number;
  targetMaxLife: number;
  targetIsCaravan: boolean;
  breakdown: AttackModifierBreakdown;
  probabilities: AttackProbabilities;
  attackerLosesOn: number;
  targetLosesOn: number;
}

export interface CaravanRoute {
  path: Coord[];
  cost: number;
  estimatedTurns: number;
}

export interface AttackableTarget {
  target: AttackTarget;
  x: number;
  y: number;
  preview: AttackPreview;
}

export interface CitySummary {
  cityId: string;
  name: string;
  tier: CityTier;
  defenseBonus: number;
  ownerFactionId: string | null;
  ownerName: string;
  treasury: number;
  income: number;
  productionUsed: boolean;
  isPriority: boolean;
  garrisonLife: number | null;
}

export interface RecruitOption {
  unitDef: UnitDef;
  affordable: boolean;
  enabled: boolean;
  reason: string | null;
}

export interface FactionSummary {
  factionId: string;
  name: string;
  color: string;
  teamId: string;
  teamName: string;
  eliminated: boolean;
  cities: number;
  units: number;
  citiesCaptured: number;
  unitsLost: number;
  caravansLost: number;
  goldPlundered: number;
}

export interface TeamSummary {
  id: string;
  name: string;
  cityCount: number;
  livingFactions: number;
  winner: boolean;
}

export interface MatchSummary {
  outcome: "winner" | "draw";
  winnerTeamId: string | null;
  winnerTeamName: string | null;
  mode: VictoryMode;
  mapName: string;
  rounds: number;
  factions: FactionSummary[];
  teams: TeamSummary[];
  completedAt?: number;
  durationMs?: number;
}

export interface SkirmishSetupSlotInput {
  faction: FactionDef;
  controller: Controller;
  teamId: string;
  startingCityId: string;
}

export interface SkirmishSetupInput {
  map: MapDef;
  mode: VictoryMode;
  targetCityCount?: number;
  seed: number;
  createdAt: number;
  slots: SkirmishSetupSlotInput[];
  unitDefs: UnitDef[];
  teams: TeamDef[];
}

export const GAME_STATE_VERSION = 1;
