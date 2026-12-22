import { CITY_TIERS } from "../data/cities";
import { TERRAIN_TYPES } from "../data/terrain";
import { hexDistance, hexNeighborDeltas, inBounds, neighbors } from "./hex";
import { stepRng } from "./rng";
import type {
  CityDef,
  CityTier,
  Coord,
  MapDef,
  TerrainType,
} from "./types";

export interface MapIssue {
  severity: "error" | "warning";
  message: string;
}

export interface MapValidationResult {
  valid: boolean;
  issues: MapIssue[];
}

export function terrainAt(map: MapDef, x: number, y: number): TerrainType {
  if (!inBounds({ x, y }, map.width, map.height)) return "mountain";
  return map.terrain[y * map.width + x] ?? "mountain";
}

export function cityAtCoord(map: MapDef, x: number, y: number): CityDef | undefined {
  return map.cities.find((city) => city.x === x && city.y === y);
}

export function validateMap(map: MapDef): MapValidationResult {
  const issues: MapIssue[] = [];
  const error = (message: string) => issues.push({ severity: "error", message });
  const warning = (message: string) => issues.push({ severity: "warning", message });

  if (!Number.isInteger(map.width) || map.width < 6 || map.width > 20) {
    error("Map width must be an integer between 6 and 20.");
  }
  if (!Number.isInteger(map.height) || map.height < 6 || map.height > 20) {
    error("Map height must be an integer between 6 and 20.");
  }
  if (!map.name?.trim()) error("Map name is required.");

  const cellCount = map.width * map.height;
  if (!Array.isArray(map.terrain) || map.terrain.length !== cellCount) {
    error(`Terrain must contain exactly ${cellCount} cells (width × height).`);
  } else {
    const invalidTerrain = map.terrain.find(
      (t) => !TERRAIN_TYPES.includes(t as TerrainType),
    );
    if (invalidTerrain !== undefined) {
      error(`Unknown terrain type "${String(invalidTerrain)}".`);
    }
  }

  if (!Array.isArray(map.cities) || map.cities.length < 2) {
    error("Map needs at least 2 cities.");
  }

  const cityIds = new Set<string>();
  const cityCoords = new Set<string>();
  const cityNames = new Set<string>();
  for (const city of map.cities ?? []) {
    if (!city.id?.trim()) error("Every city needs an id.");
    if (cityIds.has(city.id)) error(`Duplicate city id "${city.id}".`);
    cityIds.add(city.id);

    if (!city.name?.trim()) {
      error(`City ${city.id} needs a name.`);
    } else if (cityNames.has(city.name.trim().toLowerCase())) {
      warning(`City name "${city.name}" is used more than once.`);
    }
    cityNames.add(city.name.trim().toLowerCase());

    if (!inBounds({ x: city.x, y: city.y }, map.width, map.height)) {
      error(`City "${city.name}" is outside the map bounds.`);
    } else {
      const key = `${city.x},${city.y}`;
      if (cityCoords.has(key)) {
        error(`Two cities share the tile (${city.x}, ${city.y}).`);
      }
      cityCoords.add(key);
      if (Array.isArray(map.terrain) && map.terrain.length === cellCount) {
        const terrain = map.terrain[city.y * map.width + city.x];
        if (terrain === "mountain") {
          error(`City "${city.name}" cannot be placed on a mountain.`);
        }
      }
    }

    if (!city.tier || !CITY_TIERS.includes(city.tier)) {
      error(
        `City "${city.name}" needs a tier of small, large, or capital.`,
      );
    }

    if (
      !Number.isInteger(city.income) ||
      city.income < 5 ||
      city.income > 20
    ) {
      error(`City "${city.name}" income must be an integer from 5 to 20.`);
    }
    if (
      !Number.isInteger(city.treasury) ||
      city.treasury < 0 ||
      city.treasury > 100
    ) {
      error(`City "${city.name}" initial treasury must be an integer from 0 to 100.`);
    }
  }

  if (
    Array.isArray(map.terrain) &&
    map.terrain.length === cellCount &&
    (map.cities?.length ?? 0) >= 2
  ) {
    const validCities = map.cities.filter(
      (c) =>
        inBounds(c, map.width, map.height) &&
        map.terrain[c.y * map.width + c.x] !== "mountain",
    );
    if (validCities.length >= 2) {
      const reached = new Set<string>();
      const queue: Coord[] = [{ x: validCities[0].x, y: validCities[0].y }];
      reached.add(`${queue[0].x},${queue[0].y}`);
      while (queue.length > 0) {
        const current = queue.shift()!;
        for (const next of neighbors(current.x, current.y, map.width, map.height)) {
          const key = `${next.x},${next.y}`;
          if (reached.has(key)) continue;
          if (map.terrain[next.y * map.width + next.x] === "mountain") continue;
          reached.add(key);
          queue.push(next);
        }
      }
      const allConnected = validCities.every((city) =>
        reached.has(`${city.x},${city.y}`),
      );
      if (!allConnected) {
        error("All cities must be connected through passable terrain.");
      }
    }
  }

  return { valid: issues.every((issue) => issue.severity !== "error"), issues };
}

export interface RandomMapOptions {
  seed: number;
  width: number;
  height: number;
  cityCount: number;
  /** 0-100 density controls. */
  roadDensity: number;
  highlandDensity: number;
  mountainDensity: number;
  id?: string;
  name?: string;
}

export const RANDOM_MAP_LIMITS = {
  width: { min: 6, max: 20 },
  height: { min: 6, max: 20 },
  cityCount: { min: 2, max: 12 },
  density: { min: 0, max: 40 },
} as const;

export function clampRandomMapOptions(options: RandomMapOptions): RandomMapOptions {
  const clamp = (value: number, min: number, max: number) =>
    Math.max(min, Math.min(max, Math.round(Number.isFinite(value) ? value : min)));
  return {
    ...options,
    seed: options.seed >>> 0,
    width: clamp(options.width, RANDOM_MAP_LIMITS.width.min, RANDOM_MAP_LIMITS.width.max),
    height: clamp(options.height, RANDOM_MAP_LIMITS.height.min, RANDOM_MAP_LIMITS.height.max),
    cityCount: clamp(
      options.cityCount,
      RANDOM_MAP_LIMITS.cityCount.min,
      RANDOM_MAP_LIMITS.cityCount.max,
    ),
    roadDensity: clamp(options.roadDensity, 0, 100),
    highlandDensity: clamp(options.highlandDensity, 0, 100),
    mountainDensity: clamp(options.mountainDensity, 0, 100),
  };
}

const GENERATED_CITY_NAMES = [
  "Ravenhold",
  "Dunmoor",
  "Elderwick",
  "Frostford",
  "Mirefall",
  "Greyhollow",
  "Amberwatch",
  "Thornfield",
  "Larkspur",
  "Vale Crossing",
  "Hollowmere",
  "Foxbridge",
  "Stormgate",
  "Wyrmrest",
  "Briarwood",
  "Cloudspire",
  "Duskwall",
  "Emberfall",
  "Fairhaven",
  "Grimsby",
  "Highmoor",
  "Ironbrook",
  "Juniper Hill",
  "Kingsmere",
];

function terrainWeight(terrain: TerrainType): number {
  switch (terrain) {
    case "road":
      return 0.6;
    case "plain":
      return 1;
    case "highland":
      return 2.5;
    case "mountain":
      return 14;
  }
}

interface WeightedPathResult {
  path: Coord[];
  cost: number;
}

function weightedPath(
  width: number,
  height: number,
  terrain: TerrainType[],
  from: Coord,
  to: Coord,
): WeightedPathResult {
  const size = width * height;
  const dist = new Array<number>(size).fill(Infinity);
  const prev = new Array<number>(size).fill(-1);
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
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      const ni = ny * width + nx;
      if (visited[ni]) continue;
      const w = terrainWeight(terrain[ni]);
      const nextDist = best + w;
      if (nextDist < dist[ni] - 1e-9) {
        dist[ni] = nextDist;
        prev[ni] = current;
      }
    }
  }

  if (!Number.isFinite(dist[goalIdx])) {
    return { path: [], cost: Infinity };
  }
  const path: Coord[] = [];
  let cursor = goalIdx;
  let guard = 0;
  while (cursor !== -1 && guard < size + 2) {
    path.push({ x: cursor % width, y: Math.floor(cursor / width) });
    if (cursor === startIdx) break;
    cursor = prev[cursor];
    guard += 1;
  }
  path.reverse();
  return { path, cost: dist[goalIdx] };
}

function citiesConnected(
  width: number,
  height: number,
  terrain: TerrainType[],
  cities: CityDef[],
): boolean {
  if (cities.length === 0) return true;
  const reached = new Set<number>();
  const queue = [cities[0].y * width + cities[0].x];
  reached.add(queue[0]);
  while (queue.length > 0) {
    const idx = queue.shift()!;
    const x = idx % width;
    const y = Math.floor(idx / width);
    for (const d of hexNeighborDeltas(y)) {
      const nx = x + d.x;
      const ny = y + d.y;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      const ni = ny * width + nx;
      if (reached.has(ni)) continue;
      if (terrain[ni] === "mountain") continue;
      reached.add(ni);
      queue.push(ni);
    }
  }
  return cities.every((city) => reached.has(city.y * width + city.x));
}

/**
 * Deterministic random map generator. Same options (including seed) always
 * produce an identical map.
 */
export function generateRandomMap(rawOptions: RandomMapOptions): MapDef {
  const options = clampRandomMapOptions(rawOptions);
  const { width, height, cityCount } = options;
  let rngState = options.seed >>> 0;
  const rand = () => {
    const step = stepRng(rngState);
    rngState = step.state;
    return step.value;
  };
  const randomInt = (maxExclusive: number) =>
    Math.max(0, Math.min(maxExclusive - 1, Math.floor(rand() * maxExclusive)));

  const terrain: TerrainType[] = new Array(width * height).fill("plain");

  // 1. Place cities with seeded farthest-point spacing away from edges.
  const candidates: Coord[] = [];
  const interior: Coord[] = [];
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      candidates.push({ x, y });
      if (x > 0 && y > 0 && x < width - 1 && y < height - 1) {
        interior.push({ x, y });
      }
    }
  }
  const pool = interior.length >= cityCount ? interior : candidates;
  const chosen: Coord[] = [];
  const first = pool[randomInt(pool.length)];
  chosen.push({ x: first.x, y: first.y });
  while (chosen.length < cityCount) {
    let bestCell = pool[0];
    let bestDistance = -1;
    for (const cell of pool) {
      if (chosen.some((c) => c.x === cell.x && c.y === cell.y)) continue;
      let nearest = Infinity;
      for (const c of chosen) {
        nearest = Math.min(nearest, Math.abs(c.x - cell.x) + Math.abs(c.y - cell.y));
      }
      if (nearest > bestDistance) {
        bestDistance = nearest;
        bestCell = cell;
      }
    }
    chosen.push({ x: bestCell.x, y: bestCell.y });
  }
  const chosenKeys = new Set(chosen.map((c) => `${c.x},${c.y}`));
  const nameOffset = options.seed % GENERATED_CITY_NAMES.length;
  const cities: CityDef[] = chosen.map((cell, index) => ({
    id: `city-${index + 1}`,
    name:
      GENERATED_CITY_NAMES[(nameOffset + index) % GENERATED_CITY_NAMES.length],
    x: cell.x,
    y: cell.y,
    tier: "small" as CityTier,
    income: 10,
    treasury: 20,
  }));

  // Spread capitals and large cities across the map so small towns sit between
  // major powers and create rivalry corridors.
  const capitalCount =
    cityCount <= 2
      ? cityCount
      : Math.min(6, Math.max(2, Math.floor(cityCount / 2)));
  const remainingAfterCapitals = cityCount - capitalCount;
  const largeCount = Math.min(
    remainingAfterCapitals,
    Math.floor(cityCount / 4),
  );
  const selectedTierIndices: number[] = [];
  const assignFarthest = (num: number, tier: CityTier) => {
    for (let n = 0; n < num; n += 1) {
      let bestIndex = -1;
      let bestDistance = -1;
      for (let i = 0; i < cities.length; i += 1) {
        if (selectedTierIndices.includes(i)) continue;
        let nearest = Infinity;
        if (selectedTierIndices.length === 0) {
          nearest = i === 0 ? 1 : 0;
        } else {
          for (const selectedIndex of selectedTierIndices) {
            nearest = Math.min(
              nearest,
              hexDistance(cities[i], cities[selectedIndex]),
            );
          }
        }
        if (nearest > bestDistance + 1e-9) {
          bestDistance = nearest;
          bestIndex = i;
        }
      }
      if (bestIndex < 0) break;
      selectedTierIndices.push(bestIndex);
      cities[bestIndex].tier = tier;
    }
  };
  assignFarthest(capitalCount, "capital");
  assignFarthest(largeCount, "large");

  // 2. Mountain ridges with gaps, scattered mountains, highland blobs.
  const setTerrain = (x: number, y: number, type: TerrainType) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    if (chosenKeys.has(`${x},${y}`)) return;
    terrain[y * width + x] = type;
  };

  const ridgeCount = 1 + randomInt(2);
  for (let r = 0; r < ridgeCount; r += 1) {
    const horizontal = rand() < 0.5;
    let x = horizontal ? (rand() < 0.5 ? 0 : width - 1) : randomInt(width);
    let y = horizontal ? randomInt(height) : rand() < 0.5 ? 0 : height - 1;
    const length = Math.floor((horizontal ? width : height) * (0.55 + rand() * 0.3));
    for (let step = 0; step < length; step += 1) {
      const gapped = rand() < 0.18;
      if (!gapped && x >= 0 && y >= 0 && x < width && y < height) {
        setTerrain(x, y, "mountain");
      }
      const drift = rand() < 0.24 ? (rand() < 0.5 ? -1 : 1) : 0;
      if (horizontal) {
        x += 1;
        y += drift;
      } else {
        y += 1;
        x += drift;
      }
      if (x < 0 || y < 0 || x >= width || y >= height) break;
    }
  }

  const mountainTarget = Math.round(
    width * height * Math.min(100, Math.max(0, options.mountainDensity)) * 0.01,
  );
  let placed = terrain.filter((t) => t === "mountain").length;
  let attempts = 0;
  while (placed < mountainTarget && attempts < mountainTarget * 8 + 20) {
    attempts += 1;
    const x = randomInt(width);
    const y = randomInt(height);
    if (chosenKeys.has(`${x},${y}`)) continue;
    const idx = y * width + x;
    if (terrain[idx] === "mountain") continue;
    terrain[idx] = "mountain";
    placed += 1;
  }

  const highlandTarget = Math.round(
    width * height * Math.min(100, Math.max(0, options.highlandDensity)) * 0.01,
  );
  const blobCount = Math.max(1, Math.round(highlandTarget / 7));
  let highlandPlaced = 0;
  const scatterHighland = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    if (chosenKeys.has(`${x},${y}`)) return;
    const idx = y * width + x;
    if (terrain[idx] !== "plain") return;
    terrain[idx] = "highland";
    highlandPlaced += 1;
  };
  for (let b = 0; b < blobCount && highlandPlaced < highlandTarget; b += 1) {
    const cx = randomInt(width);
    const cy = randomInt(height);
    const radius = rand() < 0.5 ? 1 : 2;
    for (let dy = -radius; dy <= radius; dy += 1) {
      for (let dx = -radius; dx <= radius; dx += 1) {
        if (Math.abs(dx) + Math.abs(dy) > radius) continue;
        if (highlandPlaced >= highlandTarget) break;
        scatterHighland(cx + dx, cy + dy);
      }
    }
  }
  attempts = 0;
  while (highlandPlaced < highlandTarget && attempts < highlandTarget * 6 + 20) {
    attempts += 1;
    scatterHighland(randomInt(width), randomInt(height));
  }

  // 3. Minimum spanning tree over cities, preferring existing roads.
  const layRoad = (path: Coord[]) => {
    for (const cell of path) {
      const idx = cell.y * width + cell.x;
      terrain[idx] = "road";
    }
  };
  const inTree = new Array<boolean>(cityCount).fill(false);
  inTree[0] = true;
  let treeSize = 1;
  while (treeSize < cityCount) {
    let bestCost = Infinity;
    let bestPath: Coord[] = [];
    let bestTarget = -1;
    for (let a = 0; a < cityCount; a += 1) {
      if (!inTree[a]) continue;
      for (let b = 0; b < cityCount; b += 1) {
        if (inTree[b]) continue;
        const result = weightedPath(width, height, terrain, cities[a], cities[b]);
        if (result.cost < bestCost - 1e-9) {
          bestCost = result.cost;
          bestPath = result.path;
          bestTarget = b;
        }
      }
    }
    if (bestTarget === -1 || bestPath.length === 0) {
      break;
    }
    layRoad(bestPath);
    inTree[bestTarget] = true;
    treeSize += 1;
  }

  const extraEdges = Math.floor(
    ((cityCount - 1) * Math.min(100, Math.max(0, options.roadDensity))) / 50,
  );
  for (let i = 0; i < extraEdges; i += 1) {
    let a = randomInt(cityCount);
    let b = randomInt(cityCount);
    if (a === b) b = (b + 1) % cityCount;
    if (a > b) [a, b] = [b, a];
    const result = weightedPath(width, height, terrain, cities[a], cities[b]);
    if (result.path.length > 0) {
      layRoad(result.path);
    }
  }

  // 4. Guarantee all cities are connected through passable cells.
  let repairAttempts = 0;
  while (
    !citiesConnected(width, height, terrain, cities) &&
    repairAttempts < 12
  ) {
    repairAttempts += 1;
    const result = weightedPath(width, height, terrain, cities[0], cities[cityCount - 1]);
    if (result.path.length > 0) {
      layRoad(result.path);
    } else {
      break;
    }
  }
  if (!citiesConnected(width, height, terrain, cities)) {
    const target = cities[cityCount - 1];
    let x = cities[0].x;
    let y = cities[0].y;
    while (x !== target.x || y !== target.y) {
      const idx = y * width + x;
      terrain[idx] = "road";
      if (x !== target.x) x += x < target.x ? 1 : -1;
      else y += y < target.y ? 1 : -1;
    }
    terrain[target.y * width + target.x] = "road";
  }

  // Cities are never mountains.
  for (const city of cities) {
    const idx = city.y * width + city.x;
    if (terrain[idx] === "mountain") terrain[idx] = "plain";
  }

  const mapId = options.id ?? `random-${options.seed}-${width}x${height}`;
  return {
    id: mapId,
    name: options.name?.trim() || "Generated Realm",
    description: `Generated ${width}×${height} map with ${cityCount} cities (seed ${options.seed}).`,
    width,
    height,
    terrain,
    cities,
    isCustom: true,
  };
}
