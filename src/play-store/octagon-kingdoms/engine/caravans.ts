import { terrainMoveCost } from "../data/terrain";
import { hexDistance } from "./hex";
import { terrainAt } from "./maps";
import {
  CARAVAN_LIFE,
  CARAVAN_SPEED,
  cityById,
  findCaravanRoute,
  nearestOwnedCityByTerrain,
  terrainPathCost,
} from "./movement";
import { addLog, bumpStat, compareEntityIds } from "./stateUtils";
import type {
  CaravanRoute,
  CaravanState,
  CityState,
  Coord,
  GameEvent,
  GameState,
} from "./types";

export { CARAVAN_LIFE, CARAVAN_SPEED };

export function getCaravanRoute(
  state: GameState,
  factionId: string,
  fromCityId: string,
  toCityId: string,
): CaravanRoute | null {
  const from = cityById(state, fromCityId);
  const to = cityById(state, toCityId);
  if (!from || !to) return null;
  if (!to || to.ownerFactionId !== factionId) return null;
  const route = findCaravanRoute(
    state,
    factionId,
    { x: from.x, y: from.y },
    { x: to.x, y: to.y },
  );
  if (!route) return null;
  return {
    path: route.path,
    cost: route.cost,
    estimatedTurns: route.cost <= 0 ? 0 : Math.ceil(route.cost / CARAVAN_SPEED),
  };
}

/**
 * Mutates a cloned state to dispatch a caravan. Caller validates ownership,
 * production, team/turn rules, and the route.
 */
export function spawnCaravan(
  state: GameState,
  factionId: string,
  fromCity: CityState,
  toCity: CityState,
  amount: number,
): { caravan: CaravanState; event: Extract<GameEvent, { type: "dispatch" }> } {
  const city = state.cities.find((c) => c.id === fromCity.id);
  const treasuryOwner = city ?? fromCity;
  treasuryOwner.treasury -= amount;
  treasuryOwner.productionUsed = true;
  const id = `caravan-${state.nextCaravanId}`;
  state.nextCaravanId += 1;
  const caravan: CaravanState = {
    id,
    factionId,
    originCityId: fromCity.id,
    destinationCityId: toCity.id,
    x: fromCity.x,
    y: fromCity.y,
    cargo: amount,
    life: CARAVAN_LIFE,
    maxLife: CARAVAN_LIFE,
  };
  state.caravans.push(caravan);
  addLog(
    state,
    "caravan",
    `${factionName(state, factionId)} dispatches a caravan from ${fromCity.name} to ${toCity.name} with ${amount} gold.`,
    factionId,
  );
  return {
    caravan,
    event: {
      type: "dispatch",
      caravanId: id,
      fromCityId: fromCity.id,
      toCityId: toCity.id,
      amount,
    },
  };
}

function factionName(state: GameState, factionId: string): string {
  return state.setup.factions[factionId]?.name ?? factionId;
}

function cityNameOf(state: GameState, cityId: string): string {
  return state.cities.find((city) => city.id === cityId)?.name ?? cityId;
}

function chooseRetargetCity(
  state: GameState,
  factionId: string,
  caravan: CaravanState,
): CityState | null {
  const owned = state.cities.filter((city) => city.ownerFactionId === factionId);
  if (owned.length === 0) return null;
  const from: Coord = { x: caravan.x, y: caravan.y };
  let best: CityState | null = null;
  let bestCost = Infinity;
  for (const city of owned) {
    let cost = Infinity;
    if (city.x === caravan.x && city.y === caravan.y) {
      cost = 0;
    } else {
      const route = findCaravanRoute(state, factionId, from, {
        x: city.x,
        y: city.y,
      });
      if (route) cost = route.cost;
    }
    if (
      Number.isFinite(cost) &&
      (cost < bestCost - 1e-9 ||
        (Math.abs(cost - bestCost) <= 1e-9 && best && city.id < best.id))
    ) {
      best = city;
      bestCost = cost;
    }
  }
  if (best) return best;

  // If every route is blocked, pick the nearest owned city by terrain cost.
  let terrainBest: CityState | null = null;
  let terrainBestCost = Infinity;
  for (const city of owned) {
    const cost = terrainPathCost(state.setup.map, from, { x: city.x, y: city.y });
    if (
      cost < terrainBestCost - 1e-9 ||
      (Math.abs(cost - terrainBestCost) <= 1e-9 &&
        terrainBest &&
        city.id < terrainBest.id)
    ) {
      terrainBest = city;
      terrainBestCost = cost;
    }
  }
  if (terrainBest && Number.isFinite(terrainBestCost)) return terrainBest;

  let manhattanBest: CityState | null = null;
  let manhattanBestCost = Infinity;
  for (const city of owned) {
    const cost = hexDistance(from, city);
    if (
      cost < manhattanBestCost ||
      (cost === manhattanBestCost && manhattanBest && city.id < manhattanBest.id)
    ) {
      manhattanBest = city;
      manhattanBestCost = cost;
    }
  }
  return manhattanBest;
}

/**
 * Advances every caravan owned by `factionId` up to CARAVAN_SPEED movement
 * points in stable id order. Mutates the given (cloned) state.
 */
export function advanceOwnCaravans(
  state: GameState,
  factionId: string,
): GameEvent[] {
  const events: GameEvent[] = [];
  const ids = state.caravans
    .filter((caravan) => caravan.factionId === factionId)
    .map((caravan) => caravan.id)
    .sort(compareEntityIds);

  for (const id of ids) {
    const caravan = state.caravans.find((c) => c.id === id);
    if (!caravan) continue;

    let destination = state.cities.find((city) => city.id === caravan.destinationCityId);
    if (!destination || destination.ownerFactionId !== factionId) {
      const previousDestinationId = caravan.destinationCityId;
      const next = chooseRetargetCity(state, factionId, caravan);
      if (!next) {
        state.caravans = state.caravans.filter((c) => c.id !== caravan.id);
        bumpStat(state.stats.caravansLost, factionId);
        addLog(
          state,
          "caravan",
          `Caravan #${caravan.id} has no friendly city left to reach; ${caravan.cargo} gold is lost.`,
          factionId,
        );
        events.push({
          type: "caravanLost",
          caravanId: caravan.id,
          cargo: caravan.cargo,
        });
        continue;
      }
      destination = next;
      caravan.destinationCityId = next.id;
      addLog(
        state,
        "caravan",
        `${factionName(state, factionId)} caravan retargeted from ${cityNameOf(state, previousDestinationId)} to ${next.name}.`,
        factionId,
      );
      events.push({
        type: "caravanRerouted",
        caravanId: caravan.id,
        fromCityId: previousDestinationId,
        toCityId: next.id,
      });
    }

    if (caravan.x === destination.x && caravan.y === destination.y) {
      const currentDestination = destination;
      const done = deliverCaravan(state, caravan, currentDestination);
      events.push(...done);
      continue;
    }

    const route = findCaravanRoute(
      state,
      factionId,
      { x: caravan.x, y: caravan.y },
      { x: destination.x, y: destination.y },
    );
    if (!route || route.path.length < 2) {
      addLog(
        state,
        "caravan",
        `${factionName(state, factionId)} caravan is blocked and waits at (${caravan.x},${caravan.y}).`,
        factionId,
      );
      continue;
    }

    let movement = CARAVAN_SPEED;
    let delivered = false;
    for (let i = 1; i < route.path.length; i += 1) {
      const step = route.path[i];
      const cost = terrainMoveCost(terrainAt(state.setup.map, step.x, step.y));
      if (cost === null) break;
      if (cost > movement) break;
      movement -= cost;
      caravan.x = step.x;
      caravan.y = step.y;
      if (
        caravan.x === destination.x &&
        caravan.y === destination.y &&
        destination.ownerFactionId === factionId
      ) {
        events.push(...deliverCaravan(state, caravan, destination));
        delivered = true;
        break;
      }
    }
    if (delivered) continue;
  }

  return events;
}

function deliverCaravan(
  state: GameState,
  caravan: CaravanState,
  destination: CityState,
): GameEvent[] {
  const target = state.cities.find((city) => city.id === destination.id);
  if (!target || target.ownerFactionId !== caravan.factionId) {
    // Ownership changed mid-advance; leave the caravan in place to retry later.
    return [];
  }
  target.treasury += caravan.cargo;
  bumpStat(state.stats.caravansDelivered, caravan.factionId);
  bumpStat(state.stats.goldDelivered, caravan.factionId, caravan.cargo);
  state.caravans = state.caravans.filter((c) => c.id !== caravan.id);
  addLog(
    state,
    "caravan",
    `${factionName(state, caravan.factionId)} caravan arrives at ${target.name} with ${caravan.cargo} gold.`,
    caravan.factionId,
  );
  return [
    {
      type: "caravanDelivered",
      caravanId: caravan.id,
      cityId: target.id,
      amount: caravan.cargo,
    },
  ];
}

/**
 * Credits a destroyed caravan's cargo to the attacking faction's nearest owned
 * city (terrain path cost, then city id). Mutates the given clone.
 */
export function plunderCaravan(
  state: GameState,
  attackerFactionId: string,
  caravan: CaravanState,
): { cityId: string | null; amount: number } {
  const city = nearestOwnedCityByTerrain(state, attackerFactionId, {
    x: caravan.x,
    y: caravan.y,
  });
  if (city) {
    city.treasury += caravan.cargo;
    bumpStat(state.stats.goldPlundered, attackerFactionId, caravan.cargo);
    addLog(
      state,
      "caravan",
      `${factionName(state, attackerFactionId)} plunders ${caravan.cargo} gold from a caravan; it is delivered to ${city.name}.`,
      attackerFactionId,
    );
    return { cityId: city.id, amount: caravan.cargo };
  }
  addLog(
    state,
    "caravan",
    `${factionName(state, attackerFactionId)} destroys a caravan, but has no city to claim its ${caravan.cargo} gold; the cargo is lost.`,
    attackerFactionId,
  );
  return { cityId: null, amount: caravan.cargo };
}
