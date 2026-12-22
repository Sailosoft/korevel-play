import type { CityTier, Coord, MapDef, TerrainType } from "../engine/types";

interface PresetCitySpec {
  id: string;
  name: string;
  x: number;
  y: number;
  tier: CityTier;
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
      tier: city.tier,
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
      "A broad 14×10 kingdom of six main capitals, three walled large cities, and four small market towns. Open plains around the capitals leave room for grand armies while the smaller towns become hard-fought prizes.",
    width: 14,
    height: 10,
    cities: [
      { id: "city-1", name: "Aldenhold", x: 2, y: 2, tier: "capital" },
      { id: "city-2", name: "Rivergate", x: 12, y: 2, tier: "capital" },
      { id: "city-3", name: "Highspire", x: 5, y: 4, tier: "capital" },
      { id: "city-4", name: "Dawnmere", x: 9, y: 4, tier: "capital" },
      { id: "city-5", name: "Oakvale", x: 2, y: 8, tier: "capital" },
      { id: "city-6", name: "Ironwatch", x: 12, y: 8, tier: "capital" },
      { id: "city-7", name: "Greybridge", x: 4, y: 6, tier: "large" },
      { id: "city-8", name: "Redford", x: 10, y: 6, tier: "large" },
      { id: "city-9", name: "Stonegate", x: 7, y: 2, tier: "large" },
      { id: "city-10", name: "Millbrook", x: 1, y: 5, tier: "small" },
      { id: "city-11", name: "Fenwick", x: 8, y: 1, tier: "small" },
      { id: "city-12", name: "Thistledown", x: 13, y: 5, tier: "small" },
      { id: "city-13", name: "Fairmeadow", x: 7, y: 9, tier: "small" },
    ],
    roads: [
      ...line(2, 2, 12, 2),
      ...line(2, 2, 2, 8),
      ...line(12, 2, 12, 8),
      ...line(2, 8, 12, 8),
      ...line(5, 4, 9, 4),
      ...line(5, 4, 5, 8),
      ...line(4, 6, 4, 8),
      ...line(9, 4, 10, 4),
      ...line(10, 4, 10, 8),
      ...line(8, 1, 8, 2),
      ...line(7, 8, 7, 9),
      ...line(1, 5, 2, 5),
      ...line(12, 5, 13, 5),
    ],
    highlands: [
      { x: 3, y: 5 },
      { x: 11, y: 4 },
      { x: 11, y: 5 },
      { x: 4, y: 0 },
      { x: 5, y: 0 },
      { x: 10, y: 0 },
      { x: 11, y: 0 },
      { x: 4, y: 9 },
      { x: 9, y: 9 },
      { x: 10, y: 9 },
    ],
    mountains: [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 13, y: 0 },
      { x: 12, y: 0 },
      { x: 0, y: 9 },
      { x: 1, y: 9 },
      { x: 13, y: 9 },
      { x: 12, y: 9 },
      { x: 0, y: 3 },
      { x: 13, y: 1 },
      { x: 0, y: 6 },
      { x: 13, y: 6 },
      { x: 6, y: 6 },
      { x: 8, y: 7 },
    ],
  }),
  buildPresetMap({
    id: "preset-highland-pass",
    name: "Highland Pass",
    description:
      "A 14×11 mountain frontier split by two highland passes. Six capitals and three large cities guard the approaches, while small towns along the roads spark constant border rivalry.",
    width: 14,
    height: 11,
    cities: [
      { id: "city-1", name: "Stonemere", x: 1, y: 2, tier: "capital" },
      { id: "city-2", name: "Briarwatch", x: 3, y: 5, tier: "capital" },
      { id: "city-3", name: "Glenford", x: 1, y: 9, tier: "capital" },
      { id: "city-4", name: "Sunreach", x: 12, y: 2, tier: "capital" },
      { id: "city-5", name: "Redgate", x: 10, y: 5, tier: "capital" },
      { id: "city-6", name: "Eastholm", x: 12, y: 9, tier: "capital" },
      { id: "city-7", name: "Greyfort", x: 5, y: 6, tier: "large" },
      { id: "city-8", name: "Highgate", x: 9, y: 3, tier: "large" },
      { id: "city-9", name: "Southwatch", x: 9, y: 8, tier: "large" },
      { id: "city-10", name: "Millstone", x: 2, y: 7, tier: "small" },
      { id: "city-11", name: "Coldbrook", x: 4, y: 1, tier: "small" },
      { id: "city-12", name: "Eastmere", x: 11, y: 7, tier: "small" },
      { id: "city-13", name: "Pinecrest", x: 10, y: 10, tier: "small" },
    ],
    roads: [
      ...line(1, 2, 12, 2),
      ...line(1, 8, 12, 8),
      ...line(1, 2, 1, 9),
      ...line(12, 2, 12, 9),
      ...line(1, 7, 2, 7),
      ...line(11, 7, 12, 7),
      ...line(3, 2, 3, 8),
      ...line(5, 2, 5, 8),
      ...line(4, 1, 4, 2),
      ...line(9, 2, 9, 8),
      ...line(10, 2, 10, 10),
    ],
    highlands: [
      { x: 6, y: 1 },
      { x: 8, y: 1 },
      { x: 6, y: 3 },
      { x: 8, y: 4 },
      { x: 5, y: 9 },
      { x: 6, y: 9 },
      { x: 4, y: 10 },
      { x: 0, y: 4 },
      { x: 13, y: 4 },
      { x: 0, y: 7 },
      { x: 13, y: 7 },
    ],
    mountains: [
      { x: 7, y: 0 },
      { x: 7, y: 1 },
      { x: 7, y: 3 },
      { x: 7, y: 4 },
      { x: 7, y: 5 },
      { x: 7, y: 6 },
      { x: 7, y: 7 },
      { x: 7, y: 9 },
      { x: 7, y: 10 },
      { x: 6, y: 4 },
      { x: 6, y: 5 },
      { x: 8, y: 5 },
      { x: 8, y: 6 },
      { x: 6, y: 0 },
      { x: 8, y: 0 },
      { x: 6, y: 10 },
      { x: 8, y: 10 },
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 13, y: 0 },
      { x: 12, y: 0 },
      { x: 0, y: 10 },
      { x: 1, y: 10 },
      { x: 13, y: 10 },
      { x: 12, y: 10 },
      { x: 2, y: 0 },
      { x: 11, y: 0 },
    ],
  }),
  buildPresetMap({
    id: "preset-wide-realm",
    name: "The Wide Realm",
    description:
      "An 18×14 frontier of sixteen cities: six main capitals, four great walled cities, and six small towns scattered across long plains for sprawling six-faction wars.",
    width: 18,
    height: 14,
    cities: [
      { id: "city-1", name: "Northwatch", x: 2, y: 2, tier: "capital" },
      { id: "city-2", name: "Kingsport", x: 15, y: 2, tier: "capital" },
      { id: "city-3", name: "Greenfield", x: 5, y: 6, tier: "capital" },
      { id: "city-4", name: "Goldmere", x: 12, y: 6, tier: "capital" },
      { id: "city-5", name: "Westmarch", x: 2, y: 11, tier: "capital" },
      { id: "city-6", name: "Redcliff", x: 15, y: 11, tier: "capital" },
      { id: "city-7", name: "Silverford", x: 9, y: 4, tier: "large" },
      { id: "city-8", name: "Eastgate", x: 8, y: 8, tier: "large" },
      { id: "city-9", name: "Stormvale", x: 4, y: 9, tier: "large" },
      { id: "city-10", name: "Highcairn", x: 13, y: 9, tier: "large" },
      { id: "city-11", name: "Applewick", x: 5, y: 1, tier: "small" },
      { id: "city-12", name: "Mirefall", x: 11, y: 2, tier: "small" },
      { id: "city-13", name: "Southgate", x: 9, y: 12, tier: "small" },
      { id: "city-14", name: "Foxbridge", x: 1, y: 6, tier: "small" },
      { id: "city-15", name: "Thornfield", x: 16, y: 6, tier: "small" },
      { id: "city-16", name: "Larkspur", x: 8, y: 11, tier: "small" },
    ],
    roads: [
      ...line(2, 2, 15, 2),
      ...line(2, 11, 15, 11),
      ...line(2, 2, 2, 11),
      ...line(15, 2, 15, 11),
      ...line(2, 6, 15, 6),
      ...line(5, 1, 5, 2),
      ...line(5, 2, 5, 6),
      ...line(9, 2, 9, 12),
      ...line(8, 6, 8, 11),
      ...line(8, 8, 9, 8),
      ...line(4, 9, 4, 11),
      ...line(13, 9, 13, 11),
      ...line(1, 6, 2, 6),
      ...line(15, 6, 16, 6),
    ],
    highlands: [
      { x: 6, y: 3 },
      { x: 6, y: 4 },
      { x: 7, y: 3 },
      { x: 10, y: 7 },
      { x: 11, y: 8 },
      { x: 6, y: 10 },
      { x: 14, y: 4 },
      { x: 14, y: 5 },
      { x: 1, y: 9 },
      { x: 0, y: 4 },
      { x: 17, y: 4 },
      { x: 0, y: 9 },
      { x: 17, y: 9 },
      { x: 14, y: 8 },
      { x: 5, y: 8 },
      { x: 3, y: 7 },
    ],
    mountains: [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 17, y: 0 },
      { x: 16, y: 0 },
      { x: 0, y: 13 },
      { x: 1, y: 13 },
      { x: 17, y: 13 },
      { x: 16, y: 13 },
      { x: 4, y: 0 },
      { x: 11, y: 0 },
      { x: 6, y: 13 },
      { x: 12, y: 13 },
      { x: 17, y: 5 },
      { x: 0, y: 10 },
      { x: 17, y: 10 },
      { x: 7, y: 5 },
      { x: 10, y: 10 },
      { x: 6, y: 12 },
      { x: 14, y: 7 },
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
