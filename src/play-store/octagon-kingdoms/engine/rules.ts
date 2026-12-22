import { BUILTIN_UNITS, hasTrait } from "../data/units";
import { cloneMap } from "../data/maps";
import { terrainMoveCost } from "../data/terrain";
import {
  effectiveCityIncome,
  effectiveCityTreasury,
  getCityTierInfo,
} from "../data/cities";
import { attackProbabilities, computeAttackMultipliers, resolveAttackRolls } from "./combat";
import {
  CARAVAN_DEFENSE,
  CARAVAN_SPEED,
  findCaravanRoute,
} from "./movement";
import {
  advanceOwnCaravans,
  getCaravanRoute as getCaravanRouteImpl,
  plunderCaravan,
  spawnCaravan,
} from "./caravans";
import { terrainAt, validateMap } from "./maps";
import { hexDistance, neighbors as gridNeighbors } from "./hex";
import { rollD6 } from "./rng";
import {
  areFriendly,
  caravansAt,
  cityAt,
  cityById,
  cityDefAtCoord,
  computeUnitDijkstra,
  getReachableTiles as movementGetReachableTiles,
  getSurroundBonus,
  getUnitPath,
  isCityFriendly,
  isCityOwnedBy,
  terrainAtCell,
  unitAt,
  unitById,
  unitDefOf,
} from "./movement";
import { addLog, bumpStat, cloneGameState, emptyGameStats } from "./stateUtils";
import {
  GAME_STATE_VERSION,
  type AttackPreview,
  type AttackTarget,
  type AttackableTarget,
  type CaravanRoute,
  type CityState,
  type CitySummary,
  type CommandResult,
  type Coord,
  type FactionDef,
  type FactionState,
  type FactionSummary,
  type GameCommand,
  type GameEvent,
  type GameSetupSnapshot,
  type GameState,
  type MatchSummary,
  type ReachableTile,
  type RecruitOption,
  type SetupSlot,
  type SkirmishSetupInput,
  type TeamDef,
  type TeamSummary,
  type TerrainType,
  type UnitDef,
  type UnitState,
} from "./types";

export const AI_TURN_COMMAND_CAP = 240;

// ---------------------------------------------------------------------------
// Setup helpers
// ---------------------------------------------------------------------------

export function suggestStartingCities(
  map: GameState["setup"]["map"],
  count: number,
): string[] {
  if (map.cities.length === 0 || count <= 0) return [];
  const center = { x: (map.width - 1) / 2, y: (map.height - 1) / 2 };
  const targetCount = Math.min(count, map.cities.length);
  const chosen: typeof map.cities = [];
  const tiers: Array<"capital" | "large" | "small"> = [
    "capital",
    "large",
    "small",
  ];
  for (const tier of tiers) {
    const pool = map.cities
      .filter((city) => (city.tier ?? "small") === tier)
      .sort((a, b) => a.id.localeCompare(b.id));
    if (chosen.length === 0) {
      let first = pool[0];
      let firstDist = Infinity;
      for (const city of pool) {
        const d = Math.abs(city.x - center.x) + Math.abs(city.y - center.y);
        if (d < firstDist - 1e-9) {
          firstDist = d;
          first = city;
        }
      }
      if (first) chosen.push(first);
    }
    while (chosen.length < targetCount) {
      let best: (typeof map.cities)[number] | null = null;
      let bestDistance = -1;
      for (const city of pool) {
        if (chosen.some((c) => c.id === city.id)) continue;
        let nearest = Infinity;
        for (const pick of chosen) {
          nearest = Math.min(nearest, hexDistance(city, pick));
        }
        if (
          nearest > bestDistance + 1e-9 ||
          (Math.abs(nearest - bestDistance) <= 1e-9 &&
            best &&
            city.id < best.id)
        ) {
          best = city;
          bestDistance = nearest;
        }
      }
      if (!best) break;
      chosen.push(best);
    }
    if (chosen.length >= targetCount) break;
  }
  // Fallback for maps with missing/unknown tiers.
  for (const city of map.cities) {
    if (chosen.length >= targetCount) break;
    if (!chosen.some((c) => c.id === city.id)) chosen.push(city);
  }
  return chosen.map((city) => city.id);
}

export function computeTurnOrder(
  slots: Array<{ factionId: string; teamId: string }>,
): string[] {
  const teamOrder: string[] = [];
  for (const slot of slots) {
    if (!teamOrder.includes(slot.teamId)) teamOrder.push(slot.teamId);
  }
  const groups: Record<string, string[]> = {};
  for (const teamId of teamOrder) groups[teamId] = [];
  for (const slot of slots) groups[slot.teamId].push(slot.factionId);
  const order: string[] = [];
  let remaining = true;
  while (remaining) {
    remaining = false;
    for (const teamId of teamOrder) {
      const next = groups[teamId].shift();
      if (next) {
        order.push(next);
        remaining = true;
      }
    }
  }
  return order;
}

function normalizeTeams(
  slots: SetupSlot[],
  teams: TeamDef[],
): TeamDef[] {
  const result: TeamDef[] = [];
  const seen: string[] = [];
  const pushTeam = (id: string, name?: string) => {
    if (seen.includes(id)) {
      const existing = result.find((t) => t.id === id);
      if (existing && name && existing.name === id) existing.name = name;
      return;
    }
    seen.push(id);
    result.push({ id, name: name ?? `Team ${result.length + 1}` });
  };
  for (const team of teams) pushTeam(team.id, team.name);
  for (const slot of slots) pushTeam(slot.teamId);
  return result;
}

export function buildSetupSnapshot(input: SkirmishSetupInput): GameSetupSnapshot {
  const units: Record<string, UnitDef> = {};
  for (const def of BUILTIN_UNITS) {
    units[def.id] = { ...def, traits: [...def.traits] };
  }
  for (const def of input.unitDefs) {
    units[def.id] = { ...def, traits: [...def.traits] };
  }

  const usedIds: string[] = [];
  const factions: Record<string, FactionDef> = {};
  const slots: SetupSlot[] = [];
  for (const slot of input.slots) {
    let factionId = slot.faction.id;
    let suffix = 2;
    while (usedIds.includes(factionId)) {
      factionId = `${slot.faction.id}-${suffix}`;
      suffix += 1;
    }
    usedIds.push(factionId);
    factions[factionId] = {
      ...slot.faction,
      id: factionId,
      roster: [...slot.faction.roster],
    };
    slots.push({
      factionId,
      defId: slot.faction.id,
      controller: slot.controller,
      teamId: slot.teamId,
      startingCityId: slot.startingCityId,
    });
  }

  return {
    map: cloneMap(input.map),
    units,
    factions,
    slots,
    teams: normalizeTeams(slots, input.teams),
    victory:
      input.mode === "city-target"
        ? { mode: input.mode, targetCityCount: input.targetCityCount }
        : { mode: input.mode },
    seed: input.seed >>> 0,
    createdAt: input.createdAt,
  };
}

export function validateGameSetup(snapshot: GameSetupSnapshot): string[] {
  const errors: string[] = [];
  const mapValidation = validateMap(snapshot.map);
  for (const issue of mapValidation.issues) {
    if (issue.severity === "error") errors.push(issue.message);
  }
  if (snapshot.slots.length < 2 || snapshot.slots.length > 6) {
    errors.push("Skirmish setup needs between 2 and 6 faction slots.");
  }
  const cityIds = snapshot.map.cities.map((city) => city.id);
  const startingCities: string[] = [];
  const teamCounts: Record<string, number> = {};
  for (const slot of snapshot.slots) {
    const faction = snapshot.factions[slot.factionId];
    if (!faction) {
      errors.push(`Slot references unknown faction "${slot.factionId}".`);
      continue;
    }
    if (slot.controller !== "human" && slot.controller !== "ai") {
      errors.push(`${faction.name} has an invalid controller.`);
    }
    if (!cityIds.includes(slot.startingCityId)) {
      errors.push(`${faction.name}'s starting city does not exist on the map.`);
    } else {
      if (startingCities.includes(slot.startingCityId)) {
        errors.push("Each faction needs a distinct starting city.");
      }
      startingCities.push(slot.startingCityId);
      const cityDef = snapshot.map.cities.find((c) => c.id === slot.startingCityId);
      if (cityDef) {
        const terrain = terrainAt(snapshot.map, cityDef.x, cityDef.y);
        if (terrain === "mountain") {
          errors.push(`${faction.name}'s starting city cannot be on a mountain.`);
        }
      }
    }
    teamCounts[slot.teamId] = (teamCounts[slot.teamId] ?? 0) + 1;
    if (faction.roster.length === 0) {
      errors.push(`${faction.name} needs at least one unit in its roster.`);
    }
    for (const unitId of faction.roster) {
      if (!snapshot.units[unitId]) {
        errors.push(`${faction.name} references unknown unit "${unitId}".`);
      }
    }
  }
  const teamIds = Object.keys(teamCounts);
  if (teamIds.length < 2) {
    errors.push("At least two teams are required.");
  }
  if (snapshot.victory.mode === "city-target") {
    const target = snapshot.victory.targetCityCount;
    if (!Number.isInteger(target) || (target ?? 0) < 2) {
      errors.push("City Target requires a target of at least 2 cities.");
    } else {
      const largestTeamStart = Math.max(...Object.values(teamCounts), 0);
      if ((target as number) <= largestTeamStart) {
        errors.push(
          `Target city count must be greater than the largest team's starting cities (${largestTeamStart}).`,
        );
      }
    }
  }
  return errors;
}

// ---------------------------------------------------------------------------
// Game creation and turn lifecycle
// ---------------------------------------------------------------------------

export function createGame(snapshot: GameSetupSnapshot): GameState {
  const errors = validateGameSetup(snapshot);
  if (errors.length > 0) {
    throw new Error(errors.join(" "));
  }

  const state: GameState = {
    version: GAME_STATE_VERSION,
    setup: snapshot,
    round: 1,
    activeFactionId: null,
    turnOrder: [],
    turnIndex: 0,
    factions: {},
    units: [],
    cities: [],
    caravans: [],
    rngState: snapshot.seed >>> 0,
    log: [],
    nextLogId: 1,
    nextUnitId: 1,
    nextCaravanId: 1,
    status: "active",
    winnerTeamId: null,
    outcome: null,
    stats: emptyGameStats(),
  };

  for (const slot of snapshot.slots) {
    const factionState: FactionState = {
      id: slot.factionId,
      teamId: slot.teamId,
      eliminated: false,
    };
    state.factions[slot.factionId] = factionState;
  }

  state.turnOrder = computeTurnOrder(snapshot.slots);
  state.turnIndex = 0;
  state.activeFactionId = state.turnOrder[0] ?? null;

  const startingByCity: Record<string, string> = {};
  for (const slot of snapshot.slots) {
    startingByCity[slot.startingCityId] = slot.factionId;
  }
  const mode = snapshot.victory.mode;

  for (const cityDef of snapshot.map.cities) {
    const owner = startingByCity[cityDef.id] ?? null;
    const tier = cityDef.tier ?? "small";
    state.cities.push({
      id: cityDef.id,
      name: cityDef.name,
      x: cityDef.x,
      y: cityDef.y,
      tier,
      ownerFactionId: owner,
      treasury: effectiveCityTreasury(cityDef.treasury, tier),
      income: effectiveCityIncome(cityDef.income, tier),
      productionUsed: false,
      priorityFactionId: mode === "priority-city" ? owner : null,
    });
  }

  addLog(
    state,
    "system",
    `${snapshot.map.name} — ${modeLabel(mode)}. ${state.turnOrder.length} factions march to war.`,
  );

  for (const slot of snapshot.slots) {
    const faction = snapshot.factions[slot.factionId];
    let cheapest: UnitDef | null = null;
    for (const unitId of faction.roster) {
      const def = snapshot.units[unitId];
      if (!def) continue;
      if (!cheapest || def.cost < cheapest.cost) cheapest = def;
    }
    if (!cheapest) continue;
    const city = snapshot.map.cities.find((c) => c.id === slot.startingCityId);
    if (!city) continue;
    spawnUnit(state, slot.factionId, cheapest, city.x, city.y, true);
  }

  if (state.activeFactionId) {
    beginTurn(state, state.activeFactionId);
  }
  cleanupEliminations(state, []);
  evaluateVictory(state, []);
  return state;
}

function modeLabel(mode: GameState["setup"]["victory"]["mode"]): string {
  switch (mode) {
    case "annihilation":
      return "Annihilation";
    case "city-target":
      return "City Target";
    case "priority-city":
      return "Priority City";
  }
}

function spawnUnit(
  state: GameState,
  factionId: string,
  def: UnitDef,
  x: number,
  y: number,
  spent: boolean,
): UnitState {
  const unit: UnitState = {
    id: `unit-${state.nextUnitId}`,
    factionId,
    defId: def.id,
    x,
    y,
    life: def.life,
    maxLife: def.life,
    hasMoved: spent,
    hasActed: spent,
  };
  state.nextUnitId += 1;
  state.units.push(unit);
  return unit;
}

/**
 * Turn-start upkeep for the active faction: city income, production reset,
 * healing, and unit flag reset. Mutates the given state (call on a clone or a
 * freshly created state).
 */
export function beginTurn(state: GameState, factionId: string): GameEvent[] {
  const events: GameEvent[] = [];
  const factionState = state.factions[factionId];
  if (!factionState || factionState.eliminated) return events;
  const name = factionName(state, factionId);

  for (const city of state.cities) {
    if (city.ownerFactionId === factionId) {
      city.treasury += city.income;
      city.productionUsed = false;
    }
  }

  for (const unit of state.units) {
    if (unit.factionId === factionId) {
      unit.hasMoved = false;
      unit.hasActed = false;
    }
  }

  let healed = 0;
  for (const unit of state.units) {
    if (unit.factionId !== factionId) continue;
    if (unit.life >= unit.maxLife) continue;
    const city = cityAt(state, unit.x, unit.y);
    if (city && isCityFriendly(state, city, factionId)) {
      unit.life += 1;
      healed += 1;
    }
  }

  addLog(
    state,
    "info",
    `Round ${state.round} — ${name} begins their turn${healed > 0 ? `; ${healed} unit${healed === 1 ? "" : "s"} recover 1 life in friendly cities` : ""}.`,
    factionId,
  );
  events.push({ type: "turnStart", factionId, round: state.round });
  return events;
}

function factionName(state: GameState, factionId: string): string {
  return state.setup.factions[factionId]?.name ?? factionId;
}

function teamName(state: GameState, teamId: string | null): string {
  if (!teamId) return "No team";
  return state.setup.teams.find((team) => team.id === teamId)?.name ?? teamId;
}

// ---------------------------------------------------------------------------
// Command reducer
// ---------------------------------------------------------------------------

export function applyCommand(state: GameState, command: GameCommand): CommandResult {
  if (!state || typeof state !== "object" || !state.setup) {
    return { ok: false, error: "Invalid game state." };
  }
  if (state.status !== "active") {
    return { ok: false, error: "The match is already finished." };
  }
  if (!command || typeof command.type !== "string") {
    return { ok: false, error: "Invalid command." };
  }
  if (!command.factionId || typeof command.factionId !== "string") {
    return { ok: false, error: "Command is missing a faction." };
  }
  if (command.factionId !== state.activeFactionId) {
    return {
      ok: false,
      error: `It is not ${factionName(state, command.factionId)}'s turn.`,
    };
  }
  const actor = state.factions[command.factionId];
  if (!actor || actor.eliminated) {
    return { ok: false, error: "That faction has been eliminated." };
  }

  const next = cloneGameState(state);
  const events: GameEvent[] = [];
  let error: string | null = null;

  switch (command.type) {
    case "move":
      error = applyMove(next, command, events);
      break;
    case "attack":
      error = applyAttack(next, command, events);
      break;
    case "wait":
      error = applyWait(next, command, events);
      break;
    case "recruit":
      error = applyRecruit(next, command, events);
      break;
    case "dispatchCaravan":
      error = applyDispatchCaravan(next, command, events);
      break;
    case "endTurn":
      error = applyEndTurn(next, command, events);
      break;
    default:
      error = "Unknown command type.";
  }

  if (error) {
    return { ok: false, error };
  }

  cleanupEliminations(next, events);
  evaluateVictory(next, events);
  return { ok: true, state: next, events };
}

function applyMove(
  state: GameState,
  command: Extract<GameCommand, { type: "move" }>,
  events: GameEvent[],
): string | null {
  const unit = unitById(state, command.unitId);
  if (!unit || unit.factionId !== command.factionId) {
    return "Unit not found.";
  }
  if (unit.hasMoved) {
    return "That unit has already moved this turn.";
  }
  const { to } = command;
  if (!to || !Number.isInteger(to.x) || !Number.isInteger(to.y)) {
    return "Invalid destination.";
  }
  const map = state.setup.map;
  if (to.x < 0 || to.y < 0 || to.x >= map.width || to.y >= map.height) {
    return "Destination is outside the map.";
  }
  const dijkstra = computeUnitDijkstra(state, unit);
  const targetIdx = to.y * map.width + to.x;
  if (targetIdx === dijkstra.originIndex) {
    return "The unit is already on that tile.";
  }
  const stopInfo = dijkstra.stoppable[targetIdx];
  if (
    !Number.isFinite(dijkstra.dist[targetIdx]) ||
    !stopInfo?.stop
  ) {
    return "That tile is not reachable with this unit's movement.";
  }

  const from: Coord = { x: unit.x, y: unit.y };
  const path: Coord[] = [];
  let cursor = targetIdx;
  let guard = 0;
  while (cursor !== -1 && guard < map.width * map.height + 2) {
    path.push({ x: cursor % map.width, y: Math.floor(cursor / map.width) });
    if (cursor === dijkstra.originIndex) break;
    cursor = dijkstra.parents[cursor];
    guard += 1;
  }
  path.reverse();

  unit.x = to.x;
  unit.y = to.y;
  unit.hasMoved = true;

  if (stopInfo.captureCityId) {
    const city = cityById(state, stopInfo.captureCityId);
    if (city && !isCityFriendly(state, city, unit.factionId)) {
      captureCity(state, city, unit, events);
    }
  }

  events.push({
    type: "move",
    unitId: unit.id,
    from,
    to: { ...to },
    path,
    captureCityId: stopInfo.captureCityId,
  });
  return null;
}

function captureCity(
  state: GameState,
  city: CityState,
  unit: UnitState,
  events: GameEvent[],
): void {
  const formerOwner = city.ownerFactionId;
  city.ownerFactionId = unit.factionId;
  city.productionUsed = true;
  unit.hasMoved = true;
  unit.hasActed = true;
  bumpStat(state.stats.citiesCaptured, unit.factionId);
  addLog(
    state,
    "city",
    `${factionName(state, unit.factionId)} captures ${city.name}${
      formerOwner ? ` from ${factionName(state, formerOwner)}` : ""
    }!`,
    unit.factionId,
  );
  events.push({
    type: "capture",
    cityId: city.id,
    factionId: unit.factionId,
    fromFactionId: formerOwner,
  });

  if (
    state.setup.victory.mode === "priority-city" &&
    city.priorityFactionId &&
    city.priorityFactionId !== unit.factionId
  ) {
    eliminateByPriority(state, city.priorityFactionId, events);
  }
}

function eliminateByPriority(
  state: GameState,
  victimId: string,
  events: GameEvent[],
): void {
  const victim = state.factions[victimId];
  if (!victim || victim.eliminated) return;
  victim.eliminated = true;
  const name = factionName(state, victimId);

  const lostUnits = state.units.filter((u) => u.factionId === victimId);
  for (let i = 0; i < lostUnits.length; i += 1) {
    bumpStat(state.stats.unitsLost, victimId);
  }
  state.units = state.units.filter((u) => u.factionId !== victimId);

  const lostCaravans = state.caravans.filter((c) => c.factionId === victimId);
  for (let i = 0; i < lostCaravans.length; i += 1) {
    bumpStat(state.stats.caravansLost, victimId);
  }
  state.caravans = state.caravans.filter((c) => c.factionId !== victimId);

  let neutralized = 0;
  for (const city of state.cities) {
    if (city.ownerFactionId === victimId) {
      city.ownerFactionId = null;
      city.productionUsed = true;
      neutralized += 1;
    }
  }

  addLog(
    state,
    "elimination",
    `${name}'s capital has fallen — ${name} is eliminated${
      neutralized > 0
        ? ` and ${neutralized} remaining cit${neutralized === 1 ? "y" : "ies"} become neutral`
        : ""
    }.`,
    victimId,
  );
  events.push({ type: "eliminated", factionId: victimId, reason: "priority" });
}

function resolveTargetInfo(state: GameState, target: AttackTarget): {
  factionId: string;
  x: number;
  y: number;
  defense: number;
  life: number;
  maxLife: number;
  name: string;
  isCaravan: boolean;
} | null {
  if (!target || typeof target !== "object") return null;
  if (target.kind === "unit") {
    const unit = unitById(state, target.id);
    if (!unit) return null;
    const def = state.setup.units[unit.defId];
    if (!def) return null;
    return {
      factionId: unit.factionId,
      x: unit.x,
      y: unit.y,
      defense: def.def,
      life: unit.life,
      maxLife: unit.maxLife,
      name: def.name,
      isCaravan: false,
    };
  }
  if (target.kind === "caravan") {
    const caravan = state.caravans.find((c) => c.id === target.id);
    if (!caravan) return null;
    return {
      factionId: caravan.factionId,
      x: caravan.x,
      y: caravan.y,
      defense: CARAVAN_DEFENSE,
      life: caravan.life,
      maxLife: caravan.maxLife,
      name: `Caravan (${caravan.cargo}g)`,
      isCaravan: true,
    };
  }
  return null;
}

function buildAttackBreakdown(
  state: GameState,
  attacker: UnitState,
  attackerDef: UnitDef,
  target: NonNullable<ReturnType<typeof resolveTargetInfo>>,
) {
  const attackerTerrain = terrainAtCell(state, attacker.x, attacker.y);
  const targetTerrain = terrainAtCell(state, target.x, target.y);
  const targetCity = cityAt(state, target.x, target.y);
  const targetTierInfo = targetCity
    ? getCityTierInfo(targetCity.tier)
    : null;
  const surroundBonus = target.isCaravan
    ? 0
    : getSurroundBonus(
        state,
        attacker.factionId,
        attacker.id,
        { x: attacker.x, y: attacker.y },
        { x: target.x, y: target.y },
      );
  return computeAttackMultipliers(
    {
      atk: attackerDef.atk,
      range: attackerDef.range,
      isSiege: hasTrait(attackerDef, "siege"),
      isCavalry: hasTrait(attackerDef, "cavalry"),
      onHighland: attackerTerrain === "highland",
      onCity: Boolean(cityAt(state, attacker.x, attacker.y)),
      surroundBonus,
    },
    {
      def: target.defense,
      onHighland: targetTerrain === "highland",
      onCity: Boolean(targetCity),
      cityDefenseBonus: targetTierInfo?.defenseBonus ?? 0,
      cityLabel: targetTierInfo?.label.toLowerCase(),
    },
  );
}

function applyAttack(
  state: GameState,
  command: Extract<GameCommand, { type: "attack" }>,
  events: GameEvent[],
): string | null {
  const attacker = unitById(state, command.attackerId);
  if (!attacker || attacker.factionId !== command.factionId) {
    return "Attacker not found.";
  }
  if (attacker.hasActed) {
    return "That unit has already acted this turn.";
  }
  const def = state.setup.units[attacker.defId];
  if (!def) return "Attacker definition is missing.";
  const targetInfo = resolveTargetInfo(state, command.target);
  if (!targetInfo) return "Target not found.";
  if (targetInfo.factionId === attacker.factionId) {
    return "A unit cannot attack itself.";
  }
  if (areFriendly(state, attacker.factionId, targetInfo.factionId)) {
    return "You cannot attack an allied unit or caravan.";
  }
  if (hexDistance(attacker, targetInfo) > def.range) {
    return "Target is out of range.";
  }

  const attackerOrigin = { x: attacker.x, y: attacker.y };
  const targetOrigin = { x: targetInfo.x, y: targetInfo.y };
  const targetUnitBefore =
    command.target.kind === "unit" ? unitById(state, command.target.id) : null;
  const breakdown = buildAttackBreakdown(state, attacker, def, targetInfo);
  const attackerRoll = rollD6(state.rngState);
  state.rngState = attackerRoll.state;
  const defenderRoll = rollD6(state.rngState);
  state.rngState = defenderRoll.state;
  const resolution = resolveAttackRolls(
    breakdown.attackMult,
    breakdown.defenseMult,
    attackerRoll.die,
    defenderRoll.die,
  );

  const targetLoses =
    resolution.outcome === "attacker" || resolution.outcome === "tie";
  const attackerLoses =
    resolution.outcome === "defender" || resolution.outcome === "tie";
  const targetLife = Math.max(0, targetInfo.life - (targetLoses ? 1 : 0));
  const attackerLife = Math.max(0, attacker.life - (attackerLoses ? 1 : 0));
  const targetDied = targetLife <= 0;
  const attackerDied = attackerLife <= 0;

  let plunder: { amount: number; cityId: string | null } | undefined;

  if (command.target.kind === "unit") {
    const targetUnit = unitById(state, command.target.id);
    if (!targetUnit) return "Target not found.";
    targetUnit.life = targetLife;
    if (targetDied) {
      state.units = state.units.filter((u) => u.id !== targetUnit.id);
      bumpStat(state.stats.unitsLost, targetUnit.factionId);
      addLog(
        state,
        "combat",
        `${targetInfo.name} (${factionName(state, targetUnit.factionId)}) falls in battle.`,
        attacker.factionId,
      );
    }
  } else {
    const targetCaravan = state.caravans.find(
      (c) => c.id === (command.target as { kind: "caravan"; id: string }).id,
    );
    if (!targetCaravan) return "Target not found.";
    targetCaravan.life = targetLife;
    if (targetDied) {
      const cargo = targetCaravan.cargo;
      plunder = plunderCaravan(state, attacker.factionId, targetCaravan);
      state.caravans = state.caravans.filter((c) => c.id !== targetCaravan.id);
      bumpStat(state.stats.caravansLost, targetCaravan.factionId);
      addLog(
        state,
        "caravan",
        `A ${factionName(state, targetCaravan.factionId)} caravan is destroyed with ${cargo} gold aboard.`,
        attacker.factionId,
      );
    }
  }

  attacker.life = attackerLife;
  attacker.hasMoved = true;
  attacker.hasActed = true;
  if (attackerDied) {
    state.units = state.units.filter((u) => u.id !== attacker.id);
    bumpStat(state.stats.unitsLost, attacker.factionId);
    addLog(
      state,
      "combat",
      `${def.name} (${factionName(state, attacker.factionId)}) is lost in the exchange.`,
      attacker.factionId,
    );
  }

  const outcomeText =
    resolution.outcome === "attacker"
      ? `${targetInfo.name} loses 1 life`
      : resolution.outcome === "defender"
        ? `${def.name} loses 1 life`
        : "both lose 1 life";
  addLog(
    state,
    "combat",
    `${def.name} (${factionName(state, attacker.factionId)}) attacks ${targetInfo.name} (${factionName(state, targetInfo.factionId)}): d6 ${attackerRoll.die}×${breakdown.attackMult}=${resolution.attackerTotal} vs d6 ${defenderRoll.die}×${breakdown.defenseMult}=${resolution.defenderTotal} — ${outcomeText}.`,
    attacker.factionId,
  );

  events.push({
    type: "attack",
    attackerId: attacker.id,
    target: command.target,
    attackerPos: attackerOrigin,
    targetPos: targetOrigin,
    attackerDefId: def.id,
    attackerFactionId: attacker.factionId,
    targetFactionId: targetInfo.factionId,
    targetDefId: targetUnitBefore ? targetUnitBefore.defId : null,
    targetIsCaravan: command.target.kind === "caravan",
    attackerDie: attackerRoll.die,
    defenderDie: defenderRoll.die,
    attackMult: breakdown.attackMult,
    defenseMult: breakdown.defenseMult,
    attackerTotal: resolution.attackerTotal,
    defenderTotal: resolution.defenderTotal,
    outcome: resolution.outcome,
    attackerDied,
    targetDied,
    plunder,
  });
  return null;
}

function applyWait(
  state: GameState,
  command: Extract<GameCommand, { type: "wait" }>,
  events: GameEvent[],
): string | null {
  const unit = unitById(state, command.unitId);
  if (!unit || unit.factionId !== command.factionId) {
    return "Unit not found.";
  }
  if (unit.hasActed && unit.hasMoved) {
    return "That unit has already finished acting.";
  }
  unit.hasMoved = true;
  unit.hasActed = true;
  events.push({ type: "wait", unitId: unit.id });
  return null;
}

function applyRecruit(
  state: GameState,
  command: Extract<GameCommand, { type: "recruit" }>,
  events: GameEvent[],
): string | null {
  const city = cityById(state, command.cityId);
  if (!city) return "City not found.";
  if (city.ownerFactionId !== command.factionId) {
    return "You can only recruit in your own city.";
  }
  if (city.productionUsed) {
    return "This city has already used its production this turn.";
  }
  const faction = state.setup.factions[command.factionId];
  if (!faction) return "Faction definition is missing.";
  if (!faction.roster.includes(command.unitDefId)) {
    return "That unit is not in this faction's roster.";
  }
  const def = state.setup.units[command.unitDefId];
  if (!def) return "Unit definition not found.";
  if (unitAt(state, city.x, city.y)) {
    return "A combat unit already occupies the city tile.";
  }
  if (city.treasury < def.cost) {
    return "Not enough gold in this city's treasury.";
  }
  city.treasury -= def.cost;
  city.productionUsed = true;
  const unit = spawnUnit(state, command.factionId, def, city.x, city.y, true);
  addLog(
    state,
    "city",
    `${factionName(state, command.factionId)} recruits ${def.name} in ${city.name} for ${def.cost} gold.`,
    command.factionId,
  );
  events.push({
    type: "recruit",
    cityId: city.id,
    unitId: unit.id,
    unitDefId: def.id,
    cost: def.cost,
  });
  return null;
}

function applyDispatchCaravan(
  state: GameState,
  command: Extract<GameCommand, { type: "dispatchCaravan" }>,
  events: GameEvent[],
): string | null {
  const from = cityById(state, command.fromCityId);
  const to = cityById(state, command.toCityId);
  if (!from || !to) return "City not found.";
  if (from.ownerFactionId !== command.factionId) {
    return "You can only dispatch caravans from your own city.";
  }
  if (to.ownerFactionId !== command.factionId) {
    return "Caravan destinations must be your own cities.";
  }
  if (from.id === to.id) {
    return "Choose a different destination city.";
  }
  if (from.productionUsed) {
    return "This city has already used its production this turn.";
  }
  if (
    !Number.isInteger(command.amount) ||
    command.amount < 1 ||
    command.amount > from.treasury
  ) {
    return "Caravan amount must be between 1 and the source city's treasury.";
  }
  const route = findCaravanRoute(
    state,
    command.factionId,
    { x: from.x, y: from.y },
    { x: to.x, y: to.y },
  );
  if (!route) {
    return "No route exists between those cities right now.";
  }
  const spawn = spawnCaravan(state, command.factionId, from, to, command.amount);
  events.push(spawn.event);
  return null;
}

function applyEndTurn(
  state: GameState,
  command: Extract<GameCommand, { type: "endTurn" }>,
  events: GameEvent[],
): string | null {
  events.push({ type: "turnEnd", factionId: command.factionId });
  events.push(...advanceOwnCaravans(state, command.factionId));

  const order = state.turnOrder;
  if (order.length === 0) {
    events.push({ type: "turnStart", factionId: command.factionId, round: state.round });
    return null;
  }
  let nextIndex = state.turnIndex;
  let nextFactionId: string | null = null;
  let wrapped = false;
  for (let step = 1; step <= order.length; step += 1) {
    const candidateIndex = (state.turnIndex + step) % order.length;
    const candidateId = order[candidateIndex];
    const factionState = state.factions[candidateId];
    if (factionState && !factionState.eliminated) {
      nextIndex = candidateIndex;
      nextFactionId = candidateId;
      wrapped = state.turnIndex + step >= order.length;
      break;
    }
  }
  if (!nextFactionId) {
    // No living factions at all; victory evaluation below will record a draw.
    return null;
  }
  if (wrapped) {
    state.round += 1;
  }
  state.turnIndex = nextIndex;
  state.activeFactionId = nextFactionId;
  events.push(...beginTurn(state, nextFactionId));
  return null;
}

function cleanupEliminations(state: GameState, events: GameEvent[]): void {
  const order =
    state.turnOrder.length > 0 ? state.turnOrder : Object.keys(state.factions);
  for (const factionId of order) {
    const factionState = state.factions[factionId];
    if (!factionState || factionState.eliminated) continue;
    const hasCity = state.cities.some((city) => city.ownerFactionId === factionId);
    const hasUnit = state.units.some((unit) => unit.factionId === factionId);
    if (hasCity || hasUnit) continue;
    factionState.eliminated = true;
    const lostCaravans = state.caravans.filter((c) => c.factionId === factionId);
    for (let i = 0; i < lostCaravans.length; i += 1) {
      bumpStat(state.stats.caravansLost, factionId);
    }
    state.caravans = state.caravans.filter((c) => c.factionId !== factionId);
    addLog(
      state,
      "elimination",
      `${factionName(state, factionId)} has no cities and no armies — eliminated.`,
      factionId,
    );
    events.push({
      type: "eliminated",
      factionId,
      reason: "annihilation",
    });
  }
}

function finishGame(
  state: GameState,
  outcome: "winner" | "draw",
  winnerTeamId: string | null,
  events: GameEvent[],
): void {
  if (state.status === "finished") return;
  state.status = "finished";
  state.outcome = outcome;
  state.winnerTeamId = winnerTeamId;
  state.activeFactionId = null;
  if (outcome === "winner" && winnerTeamId) {
    addLog(
      state,
      "system",
      `${teamName(state, winnerTeamId)} wins the war!`,
      null,
    );
  } else {
    addLog(state, "system", "The realm falls into ruin — the war ends in a draw.");
  }
  events.push({ type: "victory", winnerTeamId, outcome });
}

export function evaluateVictory(state: GameState, events: GameEvent[]): void {
  if (state.status !== "active") return;
  const teams: Array<{
    id: string;
    name: string;
    livingFactions: string[];
    cities: number;
  }> = state.setup.teams.map((team) => ({
    id: team.id,
    name: team.name,
    livingFactions: [],
    cities: 0,
  }));
  // Defensive: include any team referenced by a faction but missing from setup.
  for (const faction of Object.values(state.factions)) {
    if (!teams.some((team) => team.id === faction.teamId)) {
      teams.push({
        id: faction.teamId,
        name: faction.teamId,
        livingFactions: [],
        cities: 0,
      });
    }
  }
  for (const faction of Object.values(state.factions)) {
    if (faction.eliminated) continue;
    const team = teams.find((t) => t.id === faction.teamId);
    if (team) team.livingFactions.push(faction.id);
  }
  for (const city of state.cities) {
    if (!city.ownerFactionId) continue;
    const faction = state.factions[city.ownerFactionId];
    if (!faction || faction.eliminated) continue;
    const team = teams.find((t) => t.id === faction.teamId);
    if (team) team.cities += 1;
  }

  const livingTeams = teams.filter((team) => team.livingFactions.length > 0);

  if (state.setup.victory.mode === "city-target") {
    const target = state.setup.victory.targetCityCount ?? Infinity;
    for (const team of teams) {
      if (team.cities >= target) {
        finishGame(state, "winner", team.id, events);
        return;
      }
    }
  }

  if (livingTeams.length === 0) {
    finishGame(state, "draw", null, events);
    return;
  }
  if (livingTeams.length === 1) {
    finishGame(state, "winner", livingTeams[0].id, events);
  }
}

// ---------------------------------------------------------------------------
// Selectors
// ---------------------------------------------------------------------------

export function getReachableTiles(
  state: GameState,
  unitId: string,
): ReachableTile[] {
  return movementGetReachableTiles(state, unitId);
}

export function getPath(
  state: GameState,
  unitId: string,
  to: Coord,
): Coord[] | null {
  return getUnitPath(state, unitId, to);
}

export { getCaravanRouteImpl as getCaravanRoute };

export function getCaravanCurrentRoute(
  state: GameState,
  caravanId: string,
): CaravanRoute | null {
  const caravan = state.caravans.find((c) => c.id === caravanId);
  if (!caravan) return null;
  const destination = cityById(state, caravan.destinationCityId);
  if (!destination || destination.ownerFactionId !== caravan.factionId) {
    return null;
  }
  const route = findCaravanRoute(
    state,
    caravan.factionId,
    { x: caravan.x, y: caravan.y },
    { x: destination.x, y: destination.y },
  );
  if (!route) return null;
  return {
    path: route.path,
    cost: route.cost,
    estimatedTurns: route.cost <= 0 ? 0 : Math.ceil(route.cost / CARAVAN_SPEED),
  };
}

export function getAttackPreview(
  state: GameState,
  attackerId: string,
  target: AttackTarget,
): AttackPreview | null {
  const attacker = unitById(state, attackerId);
  if (!attacker) return null;
  const attackerDef = state.setup.units[attacker.defId];
  if (!attackerDef) return null;
  const targetInfo = resolveTargetInfo(state, target);
  if (!targetInfo) return null;
  if (areFriendly(state, attacker.factionId, targetInfo.factionId)) return null;
  const breakdown = buildAttackBreakdown(state, attacker, attackerDef, targetInfo);
  const probabilities = attackProbabilities(
    breakdown.attackMult,
    breakdown.defenseMult,
  );
  return {
    attackerId,
    target,
    attackerName: attackerDef.name,
    targetName: targetInfo.name,
    attackerLife: attacker.life,
    attackerMaxLife: attacker.maxLife,
    targetLife: targetInfo.life,
    targetMaxLife: targetInfo.maxLife,
    targetIsCaravan: targetInfo.isCaravan,
    breakdown,
    probabilities,
    attackerLosesOn: probabilities.loss + probabilities.tie,
    targetLosesOn: probabilities.win + probabilities.tie,
  };
}

export function getAttackableTargets(
  state: GameState,
  unitId: string,
): AttackableTarget[] {
  const unit = unitById(state, unitId);
  if (!unit || unit.hasActed) return [];
  const def = state.setup.units[unit.defId];
  if (!def) return [];
  const results: AttackableTarget[] = [];
  for (const other of state.units) {
    if (other.id === unit.id) continue;
    if (areFriendly(state, unit.factionId, other.factionId)) continue;
    if (hexDistance(unit, other) > def.range) continue;
    const target: AttackTarget = { kind: "unit", id: other.id };
    const preview = getAttackPreview(state, unitId, target);
    if (preview) {
      results.push({ target, x: other.x, y: other.y, preview });
    }
  }
  for (const caravan of state.caravans) {
    if (areFriendly(state, unit.factionId, caravan.factionId)) continue;
    if (hexDistance(unit, caravan) > def.range) continue;
    const target: AttackTarget = { kind: "caravan", id: caravan.id };
    const preview = getAttackPreview(state, unitId, target);
    if (preview) {
      results.push({ target, x: caravan.x, y: caravan.y, preview });
    }
  }
  results.sort((a, b) => {
    if (a.target.kind !== b.target.kind) {
      return a.target.kind === "caravan" ? -1 : 1;
    }
    return a.target.id < b.target.id ? -1 : a.target.id > b.target.id ? 1 : 0;
  });
  return results;
}

export function getLegalRecruitOptions(
  state: GameState,
  cityId: string,
): RecruitOption[] {
  const city = cityById(state, cityId);
  if (!city || !city.ownerFactionId) return [];
  const ownerId = city.ownerFactionId;
  const faction = state.setup.factions[ownerId];
  if (!faction) return [];
  const occupied = Boolean(unitAt(state, city.x, city.y));
  const factionState = state.factions[ownerId];
  const options: RecruitOption[] = [];
  for (const unitDefId of faction.roster) {
    const unitDef = state.setup.units[unitDefId];
    if (!unitDef) continue;
    let reason: string | null = null;
    if (state.status !== "active") {
      reason = "The match is finished.";
    } else if (factionState?.eliminated) {
      reason = "This faction has been eliminated.";
    } else if (state.activeFactionId !== ownerId) {
      reason = "Not this faction's turn.";
    } else if (city.productionUsed) {
      reason = "Production already used this turn.";
    } else if (occupied) {
      reason = "A combat unit occupies the city.";
    } else if (city.treasury < unitDef.cost) {
      reason = `Needs ${unitDef.cost - city.treasury} more gold.`;
    }
    options.push({
      unitDef,
      affordable: city.treasury >= unitDef.cost,
      enabled: reason === null,
      reason,
    });
  }
  return options;
}

export function getCitySummary(
  state: GameState,
  cityId: string,
): CitySummary | null {
  const city = cityById(state, cityId);
  if (!city) return null;
  const owner = city.ownerFactionId
    ? state.setup.factions[city.ownerFactionId]
    : null;
  const garrison = unitAt(state, city.x, city.y);
  const tier = city.tier ?? "small";
  return {
    cityId: city.id,
    name: city.name,
    tier,
    defenseBonus: getCityTierInfo(tier).defenseBonus,
    ownerFactionId: city.ownerFactionId,
    ownerName: owner?.name ?? "Neutral",
    treasury: city.treasury,
    income: city.income,
    productionUsed: city.productionUsed,
    isPriority: city.priorityFactionId !== null,
    garrisonLife: garrison ? garrison.life : null,
  };
}

export function getCaravansOnTile(
  state: GameState,
  x: number,
  y: number,
): GameState["caravans"] {
  return caravansAt(state, x, y);
}

export function getTeamName(state: GameState, teamId: string | null): string {
  return teamName(state, teamId);
}

export function isFriendlyFaction(
  state: GameState,
  a: string,
  b: string,
): boolean {
  return areFriendly(state, a, b);
}

/** Builds a deterministic match summary from a finished (or in-progress) state. */
export function buildMatchSummary(state: GameState): MatchSummary {
  const livingTeams = new Set<string>();
  for (const faction of Object.values(state.factions)) {
    if (!faction.eliminated) livingTeams.add(faction.teamId);
  }
  const teams: TeamSummary[] = state.setup.teams.map((team) => {
    let cityCount = 0;
    let livingFactions = 0;
    for (const city of state.cities) {
      if (!city.ownerFactionId) continue;
      const faction = state.factions[city.ownerFactionId];
      if (faction && faction.teamId === team.id) cityCount += 1;
    }
    for (const faction of Object.values(state.factions)) {
      if (faction.teamId === team.id && !faction.eliminated) livingFactions += 1;
    }
    return {
      id: team.id,
      name: team.name,
      cityCount,
      livingFactions,
      winner: state.winnerTeamId === team.id,
    };
  });

  const factions: FactionSummary[] = state.setup.slots.map((slot) => {
    const def = state.setup.factions[slot.factionId];
    const factionState = state.factions[slot.factionId];
    return {
      factionId: slot.factionId,
      name: def?.name ?? slot.factionId,
      color: def?.color ?? "#888888",
      teamId: slot.teamId,
      teamName: teamName(state, slot.teamId),
      eliminated: Boolean(factionState?.eliminated),
      cities: state.cities.filter((c) => c.ownerFactionId === slot.factionId)
        .length,
      units: state.units.filter((u) => u.factionId === slot.factionId).length,
      citiesCaptured: state.stats.citiesCaptured[slot.factionId] ?? 0,
      unitsLost: state.stats.unitsLost[slot.factionId] ?? 0,
      caravansLost: state.stats.caravansLost[slot.factionId] ?? 0,
      goldPlundered: state.stats.goldPlundered[slot.factionId] ?? 0,
    };
  });

  const winnerTeam = state.setup.teams.find((t) => t.id === state.winnerTeamId);
  return {
    outcome: state.outcome ?? (state.winnerTeamId ? "winner" : "draw"),
    winnerTeamId: state.winnerTeamId,
    winnerTeamName: winnerTeam?.name ?? null,
    mode: state.setup.victory.mode,
    mapName: state.setup.map.name,
    rounds: state.round,
    factions,
    teams,
  };
}

/** Helper for tests and editors: returns true if all four neighbors exist. */
export function neighborCoords(state: GameState, x: number, y: number): Coord[] {
  return gridNeighbors(x, y, state.setup.map.width, state.setup.map.height);
}

export function terrainOf(state: GameState, x: number, y: number): TerrainType {
  return terrainAt(state.setup.map, x, y);
}

export function cityDefAt(state: GameState, x: number, y: number) {
  return cityDefAtCoord(state.setup.map, x, y);
}

export function unitName(state: GameState, unit: UnitState): string {
  return state.setup.units[unit.defId]?.name ?? unit.defId;
}

export function terrainCostFor(terrain: TerrainType): number | null {
  return terrainMoveCost(terrain);
}

export function unitCombatStats(state: GameState, unit: UnitState): UnitDef {
  return unitDefOf(state, unit);
}

export function cityOwnedBy(city: CityState, factionId: string): boolean {
  return isCityOwnedBy(city, factionId);
}

export function tileHasHostileUnit(
  state: GameState,
  factionId: string,
  x: number,
  y: number,
): boolean {
  const unit = unitAt(state, x, y);
  return Boolean(unit) && unit !== undefined && !areFriendly(state, unit.factionId, factionId);
}


