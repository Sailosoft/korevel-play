import { attackProbabilities, computeAttackMultipliers } from "./combat";
import { getCityTierInfo } from "../data/cities";
import { getCaravanRoute, getReachableTiles } from "./rules";
import {
  areFriendly,
  cityAt,
  cityById,
  getSurroundBonus,
  terrainAtCell,
  terrainDistanceField,
  terrainPathCost,
  unitAt,
  unitById,
} from "./movement";
import { hexDistance, inBounds } from "./hex";
import { compareEntityIds } from "./stateUtils";
import type {
  AttackTarget,
  CityState,
  Coord,
  GameCommand,
  GameState,
  UnitDef,
  UnitState,
} from "./types";

const ATTACK_SCORE_THRESHOLD = 0.35;
const CARAVAN_SAFE_RADIUS = 4;
const CARAVAN_RESERVE = 10;
const CARAVAN_MIN_SEND = 3;
const CARAVAN_THREAT_DISTANCE = 12;

interface TargetSnapshot {
  target: AttackTarget;
  factionId: string;
  x: number;
  y: number;
  life: number;
  maxLife: number;
  defense: number;
  isCaravan: boolean;
  cargo: number;
  unitDef?: UnitDef;
}

interface CityFields {
  fields: Record<string, number[]>;
}

function isEnemyFaction(state: GameState, factionId: string, other: string): boolean {
  return !areFriendly(state, factionId, other);
}

function unitValuePerLife(def: UnitDef): number {
  return Math.max(1, def.cost / Math.max(1, def.life));
}

function unitPriorityScore(def: UnitDef): number {
  return (
    def.atk * 2 +
    def.def * 2 +
    def.life * 1.5 +
    (def.range > 1 ? def.range : 0) +
    def.speed * 0.25
  );
}

function defenderPriorityScore(def: UnitDef): number {
  return def.def * 3 + def.life * 1.2 + def.atk * 0.4;
}

function buildCityFields(state: GameState): CityFields {
  const fields: Record<string, number[]> = {};
  for (const city of state.cities) {
    fields[city.id] = terrainDistanceField(state.setup.map, {
      x: city.x,
      y: city.y,
    });
  }
  return { fields };
}

function fieldValue(
  fields: Record<string, number[]>,
  cityId: string,
  state: GameState,
  pos: Coord,
): number {
  if (!inBounds(pos, state.setup.map.width, state.setup.map.height)) {
    return Infinity;
  }
  const field = fields[cityId];
  if (!field) return Infinity;
  return field[pos.y * state.setup.map.width + pos.x];
}

function collectTargets(state: GameState, factionId: string): TargetSnapshot[] {
  const targets: TargetSnapshot[] = [];
  for (const unit of state.units) {
    if (!isEnemyFaction(state, factionId, unit.factionId)) continue;
    const def = state.setup.units[unit.defId];
    if (!def) continue;
    targets.push({
      target: { kind: "unit", id: unit.id },
      factionId: unit.factionId,
      x: unit.x,
      y: unit.y,
      life: unit.life,
      maxLife: unit.maxLife,
      defense: def.def,
      isCaravan: false,
      cargo: 0,
      unitDef: def,
    });
  }
  for (const caravan of state.caravans) {
    if (!isEnemyFaction(state, factionId, caravan.factionId)) continue;
    targets.push({
      target: { kind: "caravan", id: caravan.id },
      factionId: caravan.factionId,
      x: caravan.x,
      y: caravan.y,
      life: caravan.life,
      maxLife: caravan.maxLife,
      defense: 1,
      isCaravan: true,
      cargo: caravan.cargo,
    });
  }
  targets.sort((a, b) => {
    if (a.target.kind !== b.target.kind) {
      return a.target.kind === "unit" ? -1 : 1;
    }
    if (a.target.id !== b.target.id) {
      return a.target.id < b.target.id ? -1 : 1;
    }
    return compareEntityIds(a.target.id, b.target.id);
  });
  return targets;
}

interface AttackScore {
  score: number;
  target: TargetSnapshot;
}

function evaluateAttackScore(
  state: GameState,
  attacker: UnitState,
  attackerDef: UnitDef,
  from: Coord,
  target: TargetSnapshot,
): AttackScore | null {
  const distance = hexDistance(from, { x: target.x, y: target.y });
  if (distance > attackerDef.range) return null;
  const fromTerrain = terrainAtCell(state, from.x, from.y);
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
        from,
        { x: target.x, y: target.y },
      );
  const breakdown = computeAttackMultipliers(
    {
      atk: attackerDef.atk,
      range: attackerDef.range,
      isSiege: attackerDef.traits.includes("siege"),
      isCavalry: attackerDef.traits.includes("cavalry"),
      onHighland: fromTerrain === "highland",
      onCity: Boolean(cityAt(state, from.x, from.y)),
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
  const probabilities = attackProbabilities(
    breakdown.attackMult,
    breakdown.defenseMult,
  );
  const pWin = probabilities.winProbability;
  const pTie = probabilities.tieProbability;
  const pLoss = probabilities.lossProbability;
  const targetLosesLifeChance = pWin + pTie;
  const attackerLosesLifeChance = pLoss + pTie;
  const destroyChance = target.life === 1 ? targetLosesLifeChance : 0;
  const attackerDeathChance =
    attacker.life === 1 ? attackerLosesLifeChance : 0;

  if (
    attacker.life <= 1 &&
    attackerDeathChance >= 0.5 &&
    destroyChance < 0.72
  ) {
    return null;
  }

  const attackerLifeValue = unitValuePerLife(attackerDef);
  const attackerLossValue = attackerLosesLifeChance * attackerLifeValue;
  let targetDamageValue = 0;
  let killBonus = 0;

  if (target.isCaravan) {
    targetDamageValue = targetLosesLifeChance * 1.5;
    killBonus = destroyChance * (target.cargo * 1.05 + 8);
    if (target.cargo >= 15) killBonus += destroyChance * 2.5;
  } else if (target.unitDef) {
    targetDamageValue =
      targetLosesLifeChance * unitValuePerLife(target.unitDef);
    killBonus = destroyChance * (target.unitDef.cost * 0.45);
    if (cityAt(state, target.x, target.y)) {
      killBonus += destroyChance * 1.5;
    }
  }

  let score =
    targetDamageValue +
    killBonus -
    attackerLossValue +
    pWin * 0.5 -
    distance * 0.05;

  if (target.isCaravan) {
    score += destroyChance * 2.5;
  }

  if (score <= ATTACK_SCORE_THRESHOLD) return null;
  return { score, target };
}

function enemyThreatNearTile(
  state: GameState,
  factionId: string,
  pos: Coord,
  radius: number,
): number {
  let threat = 0;
  for (const unit of state.units) {
    if (!isEnemyFaction(state, factionId, unit.factionId)) continue;
    if (hexDistance(pos, unit) > radius) continue;
    const def = state.setup.units[unit.defId];
    threat += 1 + (def ? def.atk * 0.4 + def.cost * 0.04 : 0);
  }
  return threat;
}

function isCityThreatened(
  state: GameState,
  factionId: string,
  city: CityState,
  fields: Record<string, number[]>,
): boolean {
  for (const unit of state.units) {
    if (!isEnemyFaction(state, factionId, unit.factionId)) continue;
    const dist = fieldValue(fields, city.id, state, unit);
    if (Number.isFinite(dist) && dist <= CARAVAN_THREAT_DISTANCE) {
      return true;
    }
    if (hexDistance(city, unit) <= 4) return true;
  }
  return false;
}

interface CityDangerInfo {
  threatened: boolean;
  nearestCost: number;
}

/**
 * A city is in capture danger when an enemy combat unit is close enough to
 * reach it on its next turn (or is hovering within two hexes).
 */
function getCityDanger(
  state: GameState,
  factionId: string,
  city: CityState,
): CityDangerInfo {
  let nearestCost = Infinity;
  for (const unit of state.units) {
    if (!isEnemyFaction(state, factionId, unit.factionId)) continue;
    const def = state.setup.units[unit.defId];
    const speed = def?.speed ?? 4;
    const pathCost = terrainPathCost(
      state.setup.map,
      { x: unit.x, y: unit.y },
      { x: city.x, y: city.y },
    );
    const distance = hexDistance(unit, city);
    const withinStrikeRange = Number.isFinite(pathCost) && pathCost <= speed + 2;
    if (withinStrikeRange || distance <= 2) {
      const effective = Number.isFinite(pathCost) ? pathCost : distance * 2;
      nearestCost = Math.min(nearestCost, effective);
    }
  }
  return {
    threatened: nearestCost < Infinity,
    nearestCost,
  };
}

/** Highest-defense roster unit the city can buy right now. */
function bestAffordableDefender(
  state: GameState,
  factionId: string,
  treasury: number,
): UnitDef | null {
  const faction = state.setup.factions[factionId];
  if (!faction) return null;
  let best: UnitDef | null = null;
  let bestScore = -Infinity;
  for (const unitId of faction.roster) {
    const def = state.setup.units[unitId];
    if (!def || def.cost > treasury) continue;
    const score = defenderPriorityScore(def);
    if (score > bestScore + 1e-9) {
      best = def;
      bestScore = score;
    }
  }
  return best;
}

/**
 * Top priority: if an undefended city can be captured by a nearby enemy, buy
 * the highest-defense affordable unit for it before any other action.
 */
function chooseEmergencyDefenderRecruit(
  state: GameState,
  factionId: string,
  ownCities: CityState[],
): GameCommand | null {
  const endangered = ownCities
    .filter((city) => !unitAt(state, city.x, city.y))
    .map((city) => ({
      city,
      danger: getCityDanger(state, factionId, city),
    }))
    .filter((entry) => entry.danger.threatened)
    .sort((a, b) => {
      if (Math.abs(a.danger.nearestCost - b.danger.nearestCost) > 1e-9) {
        return a.danger.nearestCost - b.danger.nearestCost;
      }
      return a.city.id < b.city.id ? -1 : a.city.id > b.city.id ? 1 : 0;
    });
  for (const entry of endangered) {
    if (entry.city.productionUsed) continue;
    const defender = bestAffordableDefender(
      state,
      factionId,
      entry.city.treasury,
    );
    if (defender) {
      return {
        type: "recruit",
        factionId,
        cityId: entry.city.id,
        unitDefId: defender.id,
      };
    }
  }
  return null;
}

/**
 * Keep a garrison on a threatened city when the city cannot immediately buy a
 * replacement; otherwise the unit can leave and the emergency recruit fills it.
 */
function shouldHoldGarrison(
  state: GameState,
  factionId: string,
  unit: UnitState,
  city: CityState,
): boolean {
  if (city.ownerFactionId !== factionId) return false;
  const occupant = unitAt(state, city.x, city.y);
  if (!occupant || occupant.id !== unit.id) return false;
  const danger = getCityDanger(state, factionId, city);
  if (!danger.threatened) return false;
  if (
    !city.productionUsed &&
    bestAffordableDefender(state, factionId, city.treasury)
  ) {
    return false;
  }
  return true;
}

function getCapitalDefense(
  state: GameState,
  factionId: string,
  fields: Record<string, number[]>,
): { capital: CityState; threat: number } | null {
  if (state.setup.victory.mode !== "priority-city") return null;
  const capital = state.cities.find(
    (city) =>
      city.priorityFactionId === factionId &&
      city.ownerFactionId === factionId,
  );
  if (!capital) return null;
  let threat = 0;
  for (const unit of state.units) {
    if (!isEnemyFaction(state, factionId, unit.factionId)) continue;
    const dist = fieldValue(fields, capital.id, state, unit);
    if (
      (Number.isFinite(dist) && dist <= 6) ||
      hexDistance(capital, unit) <= 2
    ) {
      const def = state.setup.units[unit.defId];
      threat += 4 + (def ? def.cost * 0.1 + def.atk * 0.5 : 0);
    }
  }
  if (threat <= 0) return null;
  return { capital, threat };
}

function nearestHostileCityDistance(
  state: GameState,
  factionId: string,
  from: CityState,
  fields: Record<string, number[]>,
): number {
  let best = Infinity;
  for (const city of state.cities) {
    const hostile =
      city.ownerFactionId === null ||
      isEnemyFaction(state, factionId, city.ownerFactionId);
    if (!hostile) continue;
    const dist = fieldValue(fields, city.id, state, { x: from.x, y: from.y });
    if (Number.isFinite(dist) && dist < best) best = dist;
  }
  return Number.isFinite(best) ? best : 0;
}

function chooseObjective(
  state: GameState,
  factionId: string,
  unit: UnitState,
  fields: Record<string, number[]>,
  capitalDefense: { capital: CityState; threat: number } | null,
): { cityId: string; field: number[] } | null {
  const unitPos: Coord = { x: unit.x, y: unit.y };
  let best: { cityId: string; score: number; field: number[] } | null = null;
  const consider = (city: CityState, rawScore: number) => {
    const field = fields[city.id];
    if (!field) return;
    const dist = fieldValue(fields, city.id, state, unitPos);
    if (!Number.isFinite(dist)) return;
    const score = rawScore - dist * 0.3;
    if (
      !best ||
      score > best.score + 1e-9 ||
      (Math.abs(score - best.score) <= 1e-9 && city.id < best.cityId)
    ) {
      best = { cityId: city.id, score, field };
    }
  };

  if (capitalDefense) {
    consider(
      capitalDefense.capital,
      40 + capitalDefense.threat * 4,
    );
  }

  for (const city of state.cities) {
    const friendly =
      city.ownerFactionId !== null &&
      areFriendly(state, city.ownerFactionId, factionId);
    if (friendly) {
      if (city.ownerFactionId === factionId) {
        const threat = enemyThreatNearTile(state, factionId, city, 4);
        const undefended = !unitAt(state, city.x, city.y);
        const inCaptureDanger =
          undefended && getCityDanger(state, factionId, city).threatened;
        if (inCaptureDanger) {
          consider(city, 80 + threat * 2);
        } else if (threat > 0) {
          consider(city, 10 + threat * 1.2);
        }
      }
      continue;
    }
    const garrison = unitAt(state, city.x, city.y);
    let garrisonStrength = 0;
    if (garrison && isEnemyFaction(state, factionId, garrison.factionId)) {
      const def = state.setup.units[garrison.defId];
      if (def) {
        garrisonStrength = def.atk + def.def + def.life * 0.5;
      }
    }
    let priorityBonus = 0;
    if (
      state.setup.victory.mode === "priority-city" &&
      city.priorityFactionId &&
      city.priorityFactionId !== factionId
    ) {
      priorityBonus = city.ownerFactionId === null ? 10 : 24;
    }
    const cityTargetBonus =
      state.setup.victory.mode === "city-target" ? 8 : 0;
    const value =
      12 +
      city.income * 1.5 +
      Math.min(city.treasury, 50) * 0.2 +
      priorityBonus +
      cityTargetBonus -
      garrisonStrength * 0.8;
    consider(city, value);
  }

  if (!best) return null;
  return { cityId: (best as { cityId: string }).cityId, field: (best as { field: number[] }).field };
}

function chooseBestCapture(
  state: GameState,
  factionId: string,
  reachable: ReturnType<typeof getReachableTiles>,
): { tile: Coord; score: number } | null {
  let best: { tile: Coord; score: number } | null = null;
  for (const tile of reachable) {
    if (!tile.captureCityId) continue;
    const city = cityById(state, tile.captureCityId);
    if (!city) continue;
    const base =
      14 +
      city.income * 2 +
      Math.min(city.treasury, 60) * 0.25 +
      (state.setup.victory.mode === "priority-city" &&
      city.priorityFactionId &&
      city.priorityFactionId !== factionId
        ? 25
        : 0) +
      (state.setup.victory.mode === "city-target" ? 8 : 0);
    const threat = enemyThreatNearTile(state, factionId, tile, 4);
    const score = base - threat * 1.4;
    if (
      score > 0 &&
      (!best ||
        score > best.score + 1e-9 ||
        (Math.abs(score - best.score) <= 1e-9 &&
          (tile.y < best.tile.y ||
            (tile.y === best.tile.y && tile.x < best.tile.x))))
    ) {
      best = { tile: { x: tile.x, y: tile.y }, score };
    }
  }
  return best;
}

function chooseMoveTowardObjective(
  state: GameState,
  factionId: string,
  unit: UnitState,
  objective: { cityId: string; field: number[] },
  reachable: ReturnType<typeof getReachableTiles>,
): Coord | null {
  const width = state.setup.map.width;
  const currentValue =
    objective.field[unit.y * width + unit.x] ?? Infinity;
  if (!Number.isFinite(currentValue)) return null;
  let bestTile: Coord | null = null;
  let bestValue = currentValue;
  for (const tile of reachable) {
    if (tile.captureCityId) continue;
    const value = objective.field[tile.y * width + tile.x];
    if (!Number.isFinite(value)) continue;
    if (
      value < bestValue - 1e-9 ||
      (Math.abs(value - bestValue) <= 1e-9 &&
        value < currentValue - 1e-9 &&
        bestTile &&
        (tile.y < bestTile.y ||
          (tile.y === bestTile.y && tile.x < bestTile.x)))
    ) {
      bestValue = value;
      bestTile = { x: tile.x, y: tile.y };
    }
  }
  if (!bestTile) return null;
  if (bestValue >= currentValue - 1e-9) return null;
  return bestTile;
}

function pathIsSafeFromInterception(
  state: GameState,
  factionId: string,
  path: Coord[],
): boolean {
  if (path.length === 0) return false;
  for (const unit of state.units) {
    if (!isEnemyFaction(state, factionId, unit.factionId)) continue;
    for (const cell of path) {
      if (hexDistance(cell, unit) <= CARAVAN_SAFE_RADIUS) {
        return false;
      }
    }
  }
  return true;
}

function chooseRosterUnit(
  state: GameState,
  factionId: string,
  predicate: (def: UnitDef) => boolean,
  score: (def: UnitDef) => number,
): UnitDef | null {
  const faction = state.setup.factions[factionId];
  if (!faction) return null;
  let best: UnitDef | null = null;
  let bestScore = -Infinity;
  for (const unitId of faction.roster) {
    const def = state.setup.units[unitId];
    if (!def || !predicate(def)) continue;
    const s = score(def);
    if (s > bestScore + 1e-9) {
      best = def;
      bestScore = s;
    }
  }
  return best;
}

function chooseRecruitCommand(
  state: GameState,
  factionId: string,
  city: CityState,
  fields: Record<string, number[]>,
): GameCommand | null {
  if (city.productionUsed) return null;
  if (unitAt(state, city.x, city.y)) return null;
  const threatened = isCityThreatened(state, factionId, city, fields);
  if (threatened) {
    const defender = bestAffordableDefender(
      state,
      factionId,
      city.treasury,
    );
    if (defender) {
      return {
        type: "recruit",
        factionId,
        cityId: city.id,
        unitDefId: defender.id,
      };
    }
    return null;
  }
  const desired = chooseRosterUnit(
    state,
    factionId,
    () => true,
    unitPriorityScore,
  );
  if (desired && desired.cost <= city.treasury) {
    return {
      type: "recruit",
      factionId,
      cityId: city.id,
      unitDefId: desired.id,
    };
  }
  return null;
}

function chooseDispatchCommand(
  state: GameState,
  factionId: string,
  source: CityState,
  fields: Record<string, number[]>,
): GameCommand | null {
  if (source.productionUsed) return null;
  // Only dispatch surplus from a city that already has a garrison; otherwise
  // the city should be saving toward a roster unit.
  const garrison = unitAt(state, source.x, source.y);
  if (!garrison || garrison.factionId !== factionId) return null;
  const available = source.treasury - CARAVAN_RESERVE;
  if (available < CARAVAN_MIN_SEND) return null;

  const sourceFrontier = nearestHostileCityDistance(
    state,
    factionId,
    source,
    fields,
  );
  let best: {
    destination: CityState;
    route: NonNullable<ReturnType<typeof getCaravanRoute>>;
    need: number;
  } | null = null;
  for (const destination of state.cities) {
    if (destination.id === source.id) continue;
    if (destination.ownerFactionId !== factionId) continue;
    const route = getCaravanRoute(state, factionId, source.id, destination.id);
    if (!route || route.path.length < 2) continue;
    if (!pathIsSafeFromInterception(state, factionId, route.path)) continue;
    const destFrontier = nearestHostileCityDistance(
      state,
      factionId,
      destination,
      fields,
    );
    const need =
      (25 - destination.treasury) * 0.5 +
      (source.treasury - destination.treasury) * 0.15 +
      (sourceFrontier - destFrontier) * 0.3 -
      route.cost * 0.08;
    if (need <= 1) continue;
    if (
      !best ||
      need > best.need + 1e-9 ||
      (Math.abs(need - best.need) <= 1e-9 &&
        destination.id < best.destination.id)
    ) {
      best = { destination, route, need };
    }
  }
  if (!best) return null;
  const amount = Math.min(
    available,
    Math.max(CARAVAN_MIN_SEND, Math.floor(available * 0.8)),
  );
  if (amount < 1 || amount > source.treasury) return null;
  return {
    type: "dispatchCaravan",
    factionId,
    fromCityId: source.id,
    toCityId: best.destination.id,
    amount,
  };
}

/**
 * Chooses exactly one legal command for the active AI faction, or null when it
 * is not this faction's active turn. Always finishes with `endTurn`.
 */
export function nextAiCommand(
  state: GameState,
  factionId: string,
): GameCommand | null {
  if (state.status !== "active") return null;
  if (state.activeFactionId !== factionId) return null;
  const factionState = state.factions[factionId];
  if (!factionState || factionState.eliminated) return null;

  const ownUnits = state.units
    .filter((unit) => unit.factionId === factionId)
    .sort((a, b) => compareEntityIds(a.id, b.id));
  const ownCities = state.cities
    .filter((city) => city.ownerFactionId === factionId)
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const targets = collectTargets(state, factionId);
  const { fields } = buildCityFields(state);

  // 0. Emergency defense phase: buy a high-defense defender for any
  // undefended city that a nearby enemy could capture.
  const emergencyDefender = chooseEmergencyDefenderRecruit(
    state,
    factionId,
    ownCities,
  );
  if (emergencyDefender) return emergencyDefender;

  // 1. Attack phase: take the best profitable attack available now.
  let bestAttack: {
    command: GameCommand;
    score: number;
  } | null = null;
  for (const unit of ownUnits) {
    if (unit.hasActed) continue;
    const def = state.setup.units[unit.defId];
    if (!def) continue;
    for (const target of targets) {
      const evaluation = evaluateAttackScore(
        state,
        unit,
        def,
        { x: unit.x, y: unit.y },
        target,
      );
      if (!evaluation) continue;
      if (
        !bestAttack ||
        evaluation.score > bestAttack.score + 1e-9
      ) {
        bestAttack = {
          score: evaluation.score,
          command: {
            type: "attack",
            factionId,
            attackerId: unit.id,
            target: evaluation.target.target,
          },
        };
      }
    }
  }
  if (bestAttack) return bestAttack.command;

  const capitalDefense = getCapitalDefense(state, factionId, fields);

  // 2. Unit movement phase: captures, move-and-attack, then objectives.
  for (const unit of ownUnits) {
    if (unit.hasActed || unit.hasMoved) continue;
    const def = state.setup.units[unit.defId];
    if (!def) continue;
    const ownCityHere = cityAt(state, unit.x, unit.y);
    if (
      ownCityHere &&
      shouldHoldGarrison(state, factionId, unit, ownCityHere)
    ) {
      continue;
    }
    const reachable = getReachableTiles(state, unit.id);
    if (reachable.length === 0) continue;

    const capture = chooseBestCapture(state, factionId, reachable);
    if (capture) {
      return {
        type: "move",
        factionId,
        unitId: unit.id,
        to: capture.tile,
      };
    }

    let bestMoveAttack: {
      tile: Coord;
      score: number;
      target: AttackTarget;
    } | null = null;
    for (const tile of reachable) {
      if (tile.captureCityId) continue;
      for (const target of targets) {
        const evaluation = evaluateAttackScore(
          state,
          unit,
          def,
          { x: tile.x, y: tile.y },
          target,
        );
        if (!evaluation) continue;
        if (
          !bestMoveAttack ||
          evaluation.score > bestMoveAttack.score + 1e-9
        ) {
          bestMoveAttack = {
            tile: { x: tile.x, y: tile.y },
            score: evaluation.score,
            target: evaluation.target.target,
          };
        }
      }
    }
    if (bestMoveAttack && bestMoveAttack.score > 0.75) {
      return {
        type: "move",
        factionId,
        unitId: unit.id,
        to: bestMoveAttack.tile,
      };
    }

    const objective = chooseObjective(
      state,
      factionId,
      unit,
      fields,
      capitalDefense,
    );
    if (objective) {
      const tile = chooseMoveTowardObjective(
        state,
        factionId,
        unit,
        objective,
        reachable,
      );
      if (tile) {
        return {
          type: "move",
          factionId,
          unitId: unit.id,
          to: tile,
        };
      }
    }
  }

  // 3. City phase: recruit or dispatch from local city treasuries.
  for (const city of ownCities) {
    if (city.productionUsed) continue;
    const recruit = chooseRecruitCommand(state, factionId, city, fields);
    if (recruit) return recruit;
    const dispatch = chooseDispatchCommand(state, factionId, city, fields);
    if (dispatch) return dispatch;
  }

  // 4. End the remaining units' turns so the AI always terminates.
  for (const unit of ownUnits) {
    if (!unit.hasActed) {
      return {
        type: "wait",
        factionId,
        unitId: unit.id,
      };
    }
  }

  return { type: "endTurn", factionId };
}

/** Exposed for tests: whether a unit can make a profitable attack right now. */
export function aiAttackWouldBeProfitable(
  state: GameState,
  factionId: string,
  attackerId: string,
  target: AttackTarget,
): boolean {
  const attacker = unitById(state, attackerId);
  if (!attacker) return false;
  const def = state.setup.units[attacker.defId];
  if (!def) return false;
  const targets = collectTargets(state, factionId);
  const snapshot = targets.find(
    (t) => t.target.kind === target.kind && t.target.id === target.id,
  );
  if (!snapshot) return false;
  return Boolean(
    evaluateAttackScore(
      state,
      attacker,
      def,
      { x: attacker.x, y: attacker.y },
      snapshot,
    ),
  );
}
