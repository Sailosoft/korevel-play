import { getCityTierInfo } from "../data/cities";
import { hexDistance, hexNeighborDeltas, inBounds } from "./hex";
import type { CityTier, GameState } from "./types";

function tierRank(tier: CityTier | undefined): number {
  if (tier === "capital") return 3;
  if (tier === "large") return 2;
  return 1;
}

/**
 * Computes a faction controller per hex for the colored territory overlay.
 * Owned cities project influence by tier (small 1, large 2, capital 3). Units
 * control their own tile and claim adjacent uncontrolled land, so borders
 * follow armies as they travel. Contested empty tiles between different
 * factions remain unclaimed.
 */
export function computeTerritoryControl(state: GameState): Array<string | null> {
  const map = state.setup.map;
  const width = map.width;
  const height = map.height;
  const size = width * height;
  const control: Array<string | null> = new Array(size).fill(null);

  const cityBest: Array<{
    factionId: string;
    rank: number;
    dist: number;
    cityId: string;
  } | null> = new Array(size).fill(null);

  for (const city of state.cities) {
    if (!city.ownerFactionId) continue;
    const info = getCityTierInfo(city.tier);
    const rank = tierRank(city.tier);
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const dist = hexDistance(city, { x, y });
        if (dist > info.influenceRadius) continue;
        const idx = y * width + x;
        const current = cityBest[idx];
        if (
          !current ||
          rank > current.rank ||
          (rank === current.rank &&
            (dist < current.dist ||
              (dist === current.dist && city.id < current.cityId)))
        ) {
          cityBest[idx] = {
            factionId: city.ownerFactionId,
            rank,
            dist,
            cityId: city.id,
          };
        }
      }
    }
  }
  for (let i = 0; i < size; i += 1) {
    const best = cityBest[i];
    if (best) control[i] = best.factionId;
  }

  const direct: Array<string | null> = new Array(size).fill(null);
  const adjacent: Array<string[] | null> = new Array(size).fill(null);
  for (const unit of state.units) {
    const idx = unit.y * width + unit.x;
    if (!direct[idx]) direct[idx] = unit.factionId;
    for (const delta of hexNeighborDeltas(unit.y)) {
      const nx = unit.x + delta.x;
      const ny = unit.y + delta.y;
      if (!inBounds({ x: nx, y: ny }, width, height)) continue;
      const nidx = ny * width + nx;
      if (nidx === idx) continue;
      const list = adjacent[nidx] ?? [];
      if (!list.includes(unit.factionId)) list.push(unit.factionId);
      adjacent[nidx] = list;
    }
  }

  for (let i = 0; i < size; i += 1) {
    if (direct[i]) {
      control[i] = direct[i];
      continue;
    }
    if (control[i]) continue;
    const candidates = adjacent[i];
    if (candidates && candidates.length === 1) {
      control[i] = candidates[0];
    }
  }

  return control;
}
