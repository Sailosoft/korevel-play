import { terrainMoveCost } from "../data/terrain";
import { cityAtCoord, terrainAt } from "./maps";
import { hexDistance, hexNeighborDeltas, inBounds } from "./hex";
import type {
  CaravanState,
  CityState,
  Coord,
  GameState,
  TerrainType,
  UnitDef,
  UnitState,
} from "./types";

export const CARAVAN_SPEED = 4;
export const CARAVAN_LIFE = 2;
export const CARAVAN_DEFENSE = 1;

export function unitDefOf(state: GameState, unit: UnitState): UnitDef {
  const def = state.setup.units[unit.defId];
  if (!def) {
    throw new Error(`Missing unit definition "${unit.defId}"`);
  }
  return def;
}

export function teamIdOf(state: GameState, factionId: string): string | null {
  return state.factions[factionId]?.teamId ?? null;
}

export function areFriendly(state: GameState, a: string, b: string): boolean {
  if (a === b) return true;
  const ta = teamIdOf(state, a);
  const tb = teamIdOf(state, b);
  return ta !== null && tb !== null && ta === tb;
}

export function areHostile(state: GameState, a: string, b: string): boolean {
  return !areFriendly(state, a, b);
}

export function isCityFriendly(
  state: GameState,
  city: CityState,
  factionId: string,
): boolean {
  return (
    city.ownerFactionId !== null &&
    areFriendly(state, city.ownerFactionId, factionId)
  );
}

export function isCityOwnedBy(
  city: CityState,
  factionId: string,
): boolean {
  return city.ownerFactionId === factionId;
}

export function cityAt(state: GameState, x: number, y: number): CityState | undefined {
  return state.cities.find((city) => city.x === x && city.y === y);
}

export function cityById(state: GameState, cityId: string): CityState | undefined {
  return state.cities.find((city) => city.id === cityId);
}

export function unitAt(state: GameState, x: number, y: number): UnitState | undefined {
  return state.units.find((unit) => unit.x === x && unit.y === y);
}

export function unitById(state: GameState, unitId: string): UnitState | undefined {
  return state.units.find((unit) => unit.id === unitId);
}

export function caravansAt(
  state: GameState,
  x: number,
  y: number,
): CaravanState[] {
  return state.caravans.filter((caravan) => caravan.x === x && caravan.y === y);
}

export function caravanById(
  state: GameState,
  caravanId: string,
): CaravanState | undefined {
  return state.caravans.find((caravan) => caravan.id === caravanId);
}

export function terrainAtCell(state: GameState, x: number, y: number): TerrainType {
  return terrainAt(state.setup.map, x, y);
}

export function hasEnemyUnitAt(
  state: GameState,
  factionId: string,
  x: number,
  y: number,
): boolean {
  return state.units.some(
    (unit) =>
      unit.x === x && unit.y === y && !areFriendly(state, unit.factionId, factionId),
  );
}

export function hasEnemyCaravanAt(
  state: GameState,
  factionId: string,
  x: number,
  y: number,
): boolean {
  return state.caravans.some(
    (caravan) =>
      caravan.x === x &&
      caravan.y === y &&
      !areFriendly(state, caravan.factionId, factionId),
  );
}

function isTileCapturableCity(
  state: GameState,
  city: CityState | undefined,
  factionId: string,
): boolean {
  return Boolean(city) && city !== undefined && !isCityFriendly(state, city, factionId);
}

export interface UnitDijkstraResult {
  dist: number[];
  parents: number[];
  stoppable: Array<{ stop: boolean; captureCityId?: string }>;
  speed: number;
  originIndex: number;
}

/**
 * Dijkstra reachability for a combat unit. Friendly units can be passed
 * through but not ended on; hostile units and hostile caravans block; hostile
 * or neutral empty cities are terminal capture moves; friendly caravans never
 * block.
 */
export function computeUnitDijkstra(
  state: GameState,
  unit: UnitState,
): UnitDijkstraResult {
  const map = state.setup.map;
  const width = map.width;
  const height = map.height;
  const size = width * height;
  const def = unitDefOf(state, unit);
  const speed = def.speed;
  const dist = new Array<number>(size).fill(Infinity);
  const parents = new Array<number>(size).fill(-1);
  const visited = new Array<boolean>(size).fill(false);
  const stoppable: Array<{ stop: boolean; captureCityId?: string }> = Array.from(
    { length: size },
    () => ({ stop: false }),
  );
  const originIndex = unit.y * width + unit.x;
  dist[originIndex] = 0;

  if (unit.hasMoved) {
    return { dist, parents, stoppable, speed, originIndex };
  }

  for (let step = 0; step < size; step += 1) {
    let current = -1;
    let best = Infinity;
    for (let i = 0; i < size; i += 1) {
      if (!visited[i] && dist[i] < best - 1e-9) {
        best = dist[i];
        current = i;
      }
    }
    if (current === -1) break;
    visited[current] = true;
    if (current !== originIndex) {
      const cx = current % width;
      const cy = Math.floor(current / width);
      const city = cityAt(state, cx, cy);
      const capturable = isTileCapturableCity(state, city, unit.factionId);
      if (capturable) {
        // Entering a capturable city ends the move; never expand past it.
        continue;
      }
      const occupied = unitAt(state, cx, cy);
      if (!occupied) {
        const tileCity = city;
        if (tileCity && isTileCapturableCity(state, tileCity, unit.factionId)) {
          // handled above
        } else {
          stoppable[current] = {
            stop: true,
            captureCityId: undefined,
          };
        }
      }
      if (city && !isCityFriendly(state, city, unit.factionId)) {
        // Capture destination recorded by relaxation below; also guarded here.
      }
    }

    const cx = current % width;
    const cy = Math.floor(current / width);
    const currentDist = dist[current];
    for (const delta of hexNeighborDeltas(cy)) {
      const nx = cx + delta.x;
      const ny = cy + delta.y;
      if (!inBounds({ x: nx, y: ny }, width, height)) continue;
      const ni = ny * width + nx;
      if (visited[ni]) continue;
      const terrain = map.terrain[ni];
      const cost = terrainMoveCost(terrain);
      if (cost === null) continue;

      const nextUnit = unitAt(state, nx, ny);
      if (nextUnit && !areFriendly(state, nextUnit.factionId, unit.factionId)) {
        continue; // hostile unit blocks
      }
      if (hasEnemyCaravanAt(state, unit.factionId, nx, ny)) {
        continue; // hostile caravan blocks
      }

      const nextCity = cityAt(state, nx, ny);
      const capturable = isTileCapturableCity(state, nextCity, unit.factionId);
      const newCost = currentDist + cost;
      if (newCost > speed + 1e-9) continue;
      if (newCost < dist[ni] - 1e-9) {
        dist[ni] = newCost;
        parents[ni] = current;
        if (capturable && nextCity) {
          stoppable[ni] = { stop: true, captureCityId: nextCity.id };
        } else if (!nextUnit) {
          stoppable[ni] = { stop: true };
        } else {
          stoppable[ni] = { stop: false };
        }
      }
    }
  }

  return { dist, parents, stoppable, speed, originIndex };
}

export function getReachableTiles(state: GameState, unitId: string): Array<{
  x: number;
  y: number;
  cost: number;
  captureCityId?: string;
}> {
  const unit = unitById(state, unitId);
  if (!unit) return [];
  const result = computeUnitDijkstra(state, unit);
  const width = state.setup.map.width;
  const height = state.setup.map.height;
  const tiles: Array<{
    x: number;
    y: number;
    cost: number;
    captureCityId?: string;
  }> = [];
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const idx = y * width + x;
      if (idx === result.originIndex) continue;
      if (!result.stoppable[idx]?.stop) continue;
      if (!Number.isFinite(result.dist[idx])) continue;
      tiles.push({
        x,
        y,
        cost: result.dist[idx],
        captureCityId: result.stoppable[idx].captureCityId,
      });
    }
  }
  tiles.sort((a, b) => a.cost - b.cost || a.y - b.y || a.x - b.x);
  return tiles;
}

export function getUnitPath(
  state: GameState,
  unitId: string,
  to: Coord,
): Coord[] | null {
  const unit = unitById(state, unitId);
  if (!unit) return null;
  const map = state.setup.map;
  if (!inBounds(to, map.width, map.height)) return null;
  const result = computeUnitDijkstra(state, unit);
  const targetIdx = to.y * map.width + to.x;
  if (targetIdx === result.originIndex) return null;
  if (!Number.isFinite(result.dist[targetIdx])) return null;
  if (!result.stoppable[targetIdx]?.stop) return null;
  const path: Coord[] = [];
  let cursor = targetIdx;
  let guard = 0;
  while (cursor !== -1 && guard < map.width * map.height + 2) {
    path.push({ x: cursor % map.width, y: Math.floor(cursor / map.width) });
    if (cursor === result.originIndex) break;
    cursor = result.parents[cursor];
    guard += 1;
  }
  path.reverse();
  return path;
}

export interface CaravanRouteResult {
  path: Coord[];
  cost: number;
}

/**
 * Route for a caravan: terrain cost, mountains/enemy units/enemy caravans
 * blocked, and only cities owned by the caravan's own faction are traversable.
 */
export function findCaravanRoute(
  state: GameState,
  factionId: string,
  from: Coord,
  to: Coord,
): CaravanRouteResult | null {
  const map = state.setup.map;
  const width = map.width;
  const height = map.height;
  if (!inBounds(from, width, height) || !inBounds(to, width, height)) return null;
  if (from.x === to.x && from.y === to.y) {
    return { path: [{ ...from }], cost: 0 };
  }
  const size = width * height;
  const dist = new Array<number>(size).fill(Infinity);
  const parents = new Array<number>(size).fill(-1);
  const visited = new Array<boolean>(size).fill(false);
  const startIdx = from.y * width + from.x;
  const goalIdx = to.y * width + to.x;
  dist[startIdx] = 0;

  for (let step = 0; step < size; step += 1) {
    let current = -1;
    let best = Infinity;
    for (let i = 0; i < size; i += 1) {
      if (!visited[i] && dist[i] < best - 1e-9) {
        best = dist[i];
        current = i;
      }
    }
    if (current === -1) break;
    if (current === goalIdx) break;
    visited[current] = true;
    const cx = current % width;
    const cy = Math.floor(current / width);
    for (const delta of hexNeighborDeltas(cy)) {
      const nx = cx + delta.x;
      const ny = cy + delta.y;
      if (!inBounds({ x: nx, y: ny }, width, height)) continue;
      const ni = ny * width + nx;
      if (visited[ni]) continue;
      const cost = terrainMoveCost(map.terrain[ni]);
      if (cost === null) continue;
      if (hasEnemyUnitAt(state, factionId, nx, ny)) continue;
      if (hasEnemyCaravanAt(state, factionId, nx, ny)) continue;
      const city = cityAt(state, nx, ny);
      if (city && city.ownerFactionId !== factionId) continue;
      const nextDist = best + cost;
      if (nextDist < dist[ni] - 1e-9) {
        dist[ni] = nextDist;
        parents[ni] = current;
      }
    }
  }

  if (!Number.isFinite(dist[goalIdx])) return null;
  const path: Coord[] = [];
  let cursor = goalIdx;
  let guard = 0;
  while (cursor !== -1 && guard < size + 2) {
    path.push({ x: cursor % width, y: Math.floor(cursor / width) });
    if (cursor === startIdx) break;
    cursor = parents[cursor];
    guard += 1;
  }
  path.reverse();
  return { path, cost: dist[goalIdx] };
}

/** Dijkstra over terrain only (mountains blocked, cities/units ignored). */
export function terrainDistanceField(map: GameState["setup"]["map"], start: Coord): number[] {
  const width = map.width;
  const height = map.height;
  const size = width * height;
  const dist = new Array<number>(size).fill(Infinity);
  const visited = new Array<boolean>(size).fill(false);
  if (!inBounds(start, width, height)) return dist;
  const startIdx = start.y * width + start.x;
  dist[startIdx] = 0;
  for (let step = 0; step < size; step += 1) {
    let current = -1;
    let best = Infinity;
    for (let i = 0; i < size; i += 1) {
      if (!visited[i] && dist[i] < best - 1e-9) {
        best = dist[i];
        current = i;
      }
    }
    if (current === -1) break;
    visited[current] = true;
    const cx = current % width;
    const cy = Math.floor(current / width);
    for (const delta of hexNeighborDeltas(cy)) {
      const nx = cx + delta.x;
      const ny = cy + delta.y;
      if (!inBounds({ x: nx, y: ny }, width, height)) continue;
      const ni = ny * width + nx;
      if (visited[ni]) continue;
      const cost = terrainMoveCost(map.terrain[ni]);
      if (cost === null) continue;
      const nextDist = best + cost;
      if (nextDist < dist[ni] - 1e-9) {
        dist[ni] = nextDist;
      }
    }
  }
  return dist;
}

export function terrainPathCost(
  map: GameState["setup"]["map"],
  from: Coord,
  to: Coord,
): number {
  if (!inBounds(from, map.width, map.height) || !inBounds(to, map.width, map.height)) {
    return Infinity;
  }
  if (from.x === to.x && from.y === to.y) return 0;
  const dist = terrainDistanceField(map, from);
  return dist[to.y * map.width + to.x];
}

/**
 * Nearest owned city to `from` by terrain path cost, tie-broken by city id.
 * Falls back to Manhattan distance if no owned city is connected by land.
 */
export function nearestOwnedCityByTerrain(
  state: GameState,
  factionId: string,
  from: Coord,
): CityState | null {
  const owned = state.cities.filter((city) => city.ownerFactionId === factionId);
  if (owned.length === 0) return null;
  const field = terrainDistanceField(state.setup.map, from);
  let best: CityState | null = null;
  let bestCost = Infinity;
  for (const city of owned) {
    const cost = field[city.y * state.setup.map.width + city.x];
    if (!Number.isFinite(cost)) continue;
    if (
      cost < bestCost - 1e-9 ||
      (Math.abs(cost - bestCost) <= 1e-9 && best && city.id < best.id)
    ) {
      best = city;
      bestCost = cost;
    }
  }
  if (best) return best;
  let fallback: CityState | null = null;
  let fallbackDist = Infinity;
  for (const city of owned) {
    const d = hexDistance(from, city);
    if (
      d < fallbackDist ||
      (d === fallbackDist && fallback && city.id < fallback.id)
    ) {
      fallback = city;
      fallbackDist = d;
    }
  }
  return fallback;
}

export function cityDefAtCoord(map: GameState["setup"]["map"], x: number, y: number) {
  return cityAtCoord(map, x, y);
}

/**
 * Flanking bonus: if at least two units friendly to the attacker are adjacent
 * to the target hex (the attacker itself counts when it is adjacent or will
 * attack from `attackerPos`), the attack gains +1 per additional surrounding
 * unit, capped at +2.
 */
export function getSurroundBonus(
  state: GameState,
  attackerFactionId: string,
  attackerId: string,
  attackerPos: Coord,
  targetPos: Coord,
): number {
  let adjacentFriendly = 0;
  for (const unit of state.units) {
    if (!areFriendly(state, attackerFactionId, unit.factionId)) continue;
    const pos = unit.id === attackerId ? attackerPos : { x: unit.x, y: unit.y };
    if (hexDistance(pos, targetPos) === 1) {
      adjacentFriendly += 1;
    }
  }
  if (adjacentFriendly < 2) return 0;
  return Math.min(2, adjacentFriendly - 1);
}
