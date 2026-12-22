import type { TerrainType } from "../engine/types";

export interface TerrainInfo {
  type: TerrainType;
  label: string;
  /** Movement points needed to enter the cell; null means impassable. */
  moveCost: number | null;
  description: string;
  defenseBonus: number;
  rangedAttackBonus: number;
  color: string;
}

export const TERRAIN_INFO: Record<TerrainType, TerrainInfo> = {
  plain: {
    type: "plain",
    label: "Plain",
    moveCost: 2,
    description: "Open ground with no combat modifiers.",
    defenseBonus: 0,
    rangedAttackBonus: 0,
    color: "#b7a77a",
  },
  road: {
    type: "road",
    label: "Road",
    moveCost: 2,
    description:
      "Open traveled ground. Roads neither slow units nor grant extra movement beyond plains.",
    defenseBonus: 0,
    rangedAttackBonus: 0,
    color: "#c9b98f",
  },
  highland: {
    type: "highland",
    label: "Highland",
    moveCost: 3,
    description:
      "Defenders get +1 defense. Ranged attackers standing here get +1 attack. Costs 3 to enter.",
    defenseBonus: 1,
    rangedAttackBonus: 1,
    color: "#8f9a6a",
  },
  mountain: {
    type: "mountain",
    label: "Mountain",
    moveCost: null,
    description: "Impassable ridge. No unit or city can occupy it.",
    defenseBonus: 0,
    rangedAttackBonus: 0,
    color: "#66605c",
  },
};

export const TERRAIN_TYPES: TerrainType[] = [
  "plain",
  "road",
  "highland",
  "mountain",
];

export function terrainInfo(terrain: TerrainType): TerrainInfo {
  return TERRAIN_INFO[terrain];
}

export function terrainMoveCost(terrain: TerrainType): number | null {
  return TERRAIN_INFO[terrain].moveCost;
}

export function terrainLabel(terrain: TerrainType): string {
  return TERRAIN_INFO[terrain].label;
}
