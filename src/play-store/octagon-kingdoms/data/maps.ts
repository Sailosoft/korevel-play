import type { Coord, MapDef, TerrainType } from "../engine/types";

interface PresetCitySpec {
  id: string;
  name: string;
  x: number;
  y: number;
}

interface PresetMapSpec {
  id: string;
  name: string;
  description: string;
  width: number;
  height: number;
  cities: PresetCitySpec[];
  roads?: Coord[];
  highlands?: Coord[];
  mountains?: Coord[];
}

function line(x1: number, y1: number, x2: number, y2: number): Coord[] {
  const cells: Coord[] = [];
  if (x1 === x2) {
    const start = Math.min(y1, y2);
    const end = Math.max(y1, y2);
    for (let y = start; y <= end; y += 1) cells.push({ x: x1, y });
    return cells;
  }
  if (y1 === y2) {
    const start = Math.min(x1, x2);
    const end = Math.max(x1, x2);
    for (let x = start; x <= end; x += 1) cells.push({ x, y: y1 });
    return cells;
  }
  throw new Error("line() expects an orthogonal segment");
}

function buildPresetMap(spec: PresetMapSpec): MapDef {
  const terrain: TerrainType[] = Array.from(
    { length: spec.width * spec.height },
    () => "plain",
  );
  const set = (x: number, y: number, type: TerrainType, force = false) => {
    if (x < 0 || y < 0 || x >= spec.width || y >= spec.height) return;
    const idx = y * spec.width + x;
    if (force || terrain[idx] !== "mountain") {
      terrain[idx] = type;
    }
  };
  const cityKeys = new Set(spec.cities.map((c) => `${c.x},${c.y}`));

  for (const m of spec.mountains ?? []) {
    if (!cityKeys.has(`${m.x},${m.y}`)) {
      set(m.x, m.y, "mountain", true);
    }
  }
  for (const h of spec.highlands ?? []) {
    if (!cityKeys.has(`${h.x},${h.y}`)) {
      set(h.x, h.y, "highland");
    }
  }
  for (const r of spec.roads ?? []) {
    set(r.x, r.y, "road");
  }

  return {
    id: spec.id,
    name: spec.name,
    description: spec.description,
    width: spec.width,
    height: spec.height,
    terrain,
    cities: spec.cities.map((city) => ({
      id: city.id,
      name: city.name,
      x: city.x,
      y: city.y,
      income: 10,
      treasury: 20,
    })),
  };
}

export const PRESET_MAPS: MapDef[] = [
  buildPresetMap({
    id: "preset-kings-highway",
    name: "King's Highway",
    description:
      "A broad central road network linking six towns. Open plains make room for fast strikes, with highland shoulders and a few mountain crags.",
    width: 12,
    height: 8,
    cities: [
      { id: "city-1", name: "Aldenhold", x: 1, y: 1 },
      { id: "city-2", name: "Rivergate", x: 10, y: 1 },
      { id: "city-3", name: "Highspire", x: 5, y: 2 },
      { id: "city-4", name: "Oakvale", x: 1, y: 6 },
      { id: "city-5", name: "Ironwatch", x: 10, y: 6 },
      { id: "city-6", name: "Dawnmere", x: 5, y: 6 },
    ],
    roads: [
      ...line(1, 1, 1, 6),
      ...line(10, 1, 10, 6),
      ...line(1, 2, 10, 2),
      ...line(5, 2, 5, 6),
      ...line(1, 6, 10, 6),
    ],
    highlands: [
      { x: 3, y: 4 },
      { x: 4, y: 4 },
      { x: 3, y: 5 },
      { x: 8, y: 4 },
      { x: 9, y: 4 },
      { x: 8, y: 3 },
      { x: 6, y: 1 },
      { x: 7, y: 1 },
      { x: 4, y: 1 },
      { x: 7, y: 7 },
    ],
    mountains: [
      { x: 0, y: 0 },
      { x: 11, y: 0 },
      { x: 0, y: 7 },
      { x: 11, y: 7 },
      { x: 0, y: 3 },
      { x: 11, y: 4 },
      { x: 6, y: 5 },
      { x: 7, y: 4 },
      { x: 11, y: 2 },
      { x: 0, y: 5 },
    ],
  }),
  buildPresetMap({
    id: "preset-highland-pass",
    name: "Highland Pass",
    description:
      "A mountain spine splits the realm, leaving two highland passes as the only crossings. Control a pass and you control the war.",
    width: 12,
    height: 9,
    cities: [
      { id: "city-1", name: "Stonemere", x: 1, y: 2 },
      { id: "city-2", name: "Briarwatch", x: 2, y: 5 },
      { id: "city-3", name: "Glenford", x: 1, y: 7 },
      { id: "city-4", name: "Sunreach", x: 10, y: 2 },
      { id: "city-5", name: "Redgate", x: 9, y: 5 },
      { id: "city-6", name: "Eastholm", x: 10, y: 7 },
    ],
    roads: [
      ...line(1, 2, 10, 2),
      ...line(1, 6, 10, 6),
      ...line(1, 2, 1, 7),
      ...line(10, 2, 10, 7),
      ...line(2, 2, 2, 6),
      ...line(9, 2, 9, 6),
      { x: 1, y: 6 },
      { x: 10, y: 6 },
    ],
    highlands: [
      { x: 5, y: 1 },
      { x: 7, y: 1 },
      { x: 5, y: 2 },
      { x: 7, y: 2 },
      { x: 5, y: 3 },
      { x: 7, y: 3 },
      { x: 4, y: 4 },
      { x: 8, y: 4 },
      { x: 5, y: 5 },
      { x: 7, y: 5 },
      { x: 5, y: 6 },
      { x: 7, y: 6 },
      { x: 5, y: 7 },
      { x: 7, y: 7 },
      { x: 4, y: 0 },
      { x: 4, y: 8 },
      { x: 8, y: 0 },
      { x: 8, y: 8 },
      { x: 3, y: 4 },
      { x: 9, y: 4 },
    ],
    mountains: [
      { x: 6, y: 0 },
      { x: 6, y: 1 },
      { x: 6, y: 3 },
      { x: 6, y: 4 },
      { x: 6, y: 5 },
      { x: 6, y: 7 },
      { x: 6, y: 8 },
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 11, y: 0 },
      { x: 10, y: 0 },
      { x: 0, y: 8 },
      { x: 1, y: 8 },
      { x: 11, y: 8 },
      { x: 10, y: 8 },
      { x: 3, y: 0 },
      { x: 9, y: 0 },
      { x: 3, y: 8 },
      { x: 9, y: 8 },
    ],
  }),
  buildPresetMap({
    id: "preset-wide-realm",
    name: "The Wide Realm",
    description:
      "A large, open frontier with eight cities, long dashes of road, highland ridges, and scattered mountain bastions. Built for six factions and long campaigns.",
    width: 16,
    height: 12,
    cities: [
      { id: "city-1", name: "Northwatch", x: 2, y: 2 },
      { id: "city-2", name: "Kingsport", x: 8, y: 1 },
      { id: "city-3", name: "Greyfell", x: 13, y: 2 },
      { id: "city-4", name: "Westmarch", x: 2, y: 9 },
      { id: "city-5", name: "Greenfield", x: 6, y: 6 },
      { id: "city-6", name: "Goldmere", x: 10, y: 5 },
      { id: "city-7", name: "Redcliff", x: 13, y: 9 },
      { id: "city-8", name: "Southgate", x: 8, y: 10 },
    ],
    roads: [
      ...line(2, 2, 13, 2),
      ...line(2, 2, 2, 9),
      ...line(13, 2, 13, 9),
      ...line(8, 1, 8, 10),
      ...line(2, 6, 13, 6),
      ...line(2, 9, 13, 9),
      ...line(10, 5, 10, 6),
    ],
    highlands: [
      { x: 4, y: 3 },
      { x: 4, y: 4 },
      { x: 5, y: 4 },
      { x: 11, y: 3 },
      { x: 12, y: 3 },
      { x: 11, y: 4 },
      { x: 4, y: 7 },
      { x: 5, y: 7 },
      { x: 4, y: 8 },
      { x: 11, y: 10 },
      { x: 12, y: 10 },
      { x: 14, y: 4 },
      { x: 14, y: 5 },
      { x: 14, y: 6 },
      { x: 1, y: 4 },
      { x: 1, y: 5 },
      { x: 6, y: 3 },
      { x: 7, y: 8 },
      { x: 9, y: 7 },
      { x: 10, y: 10 },
    ],
    mountains: [
      { x: 0, y: 0 },
      { x: 15, y: 0 },
      { x: 0, y: 11 },
      { x: 15, y: 11 },
      { x: 4, y: 0 },
      { x: 5, y: 0 },
      { x: 10, y: 0 },
      { x: 11, y: 0 },
      { x: 0, y: 2 },
      { x: 1, y: 2 },
      { x: 14, y: 2 },
      { x: 15, y: 2 },
      { x: 6, y: 4 },
      { x: 7, y: 4 },
      { x: 9, y: 4 },
      { x: 10, y: 4 },
      { x: 0, y: 6 },
      { x: 1, y: 6 },
      { x: 14, y: 6 },
      { x: 15, y: 6 },
      { x: 5, y: 8 },
      { x: 6, y: 8 },
      { x: 10, y: 8 },
      { x: 11, y: 8 },
      { x: 0, y: 9 },
      { x: 1, y: 9 },
      { x: 14, y: 9 },
      { x: 15, y: 9 },
      { x: 3, y: 11 },
      { x: 12, y: 11 },
      { x: 3, y: 0 },
      { x: 12, y: 0 },
    ],
  }),
];

export const PRESET_MAP_MAP: Record<string, MapDef> = Object.fromEntries(
  PRESET_MAPS.map((map) => [map.id, map]),
);

export function presetMap(id: string): MapDef | undefined {
  return PRESET_MAP_MAP[id];
}

export function cloneMap(map: MapDef): MapDef {
  return {
    ...map,
    terrain: [...map.terrain],
    cities: map.cities.map((city) => ({ ...city })),
  };
}
