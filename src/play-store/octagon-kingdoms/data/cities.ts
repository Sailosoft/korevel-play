import type { CityTier } from "../engine/types";

export interface CityTierInfo {
  id: CityTier;
  label: string;
  shortLabel: string;
  description: string;
  /** Extra defense multiplier granted to defenders standing in this city. */
  defenseBonus: number;
  incomeMultiplier: number;
  treasuryMultiplier: number;
  /** Hex radius of territory projected by an owned city. */
  influenceRadius: number;
  accent: string;
}

export const CITY_TIERS: CityTier[] = ["small", "large", "capital"];

export const CITY_TIER_INFO: Record<CityTier, CityTierInfo> = {
  small: {
    id: "small",
    label: "Small Town",
    shortLabel: "Town",
    description:
      "A modest market town. Cheap to hold and a common prize in border rivalries.",
    defenseBonus: 1,
    incomeMultiplier: 1.5,
    treasuryMultiplier: 1,
    influenceRadius: 1,
    accent: "#8ba36a",
  },
  large: {
    id: "large",
    label: "Large City",
    shortLabel: "City",
    description:
      "A walled trade city with a strong garrison bonus and a much richer treasury.",
    defenseBonus: 2,
    incomeMultiplier: 2,
    treasuryMultiplier: 1.25,
    influenceRadius: 2,
    accent: "#6fa7e0",
  },
  capital: {
    id: "capital",
    label: "Main Capital",
    shortLabel: "Capital",
    description:
      "A royal seat with grand fortifications, the strongest economy, and the widest territory.",
    defenseBonus: 3,
    incomeMultiplier: 3,
    treasuryMultiplier: 1.5,
    influenceRadius: 3,
    accent: "#e6be63",
  },
};

export function getCityTierInfo(tier: CityTier | undefined): CityTierInfo {
  if (tier && CITY_TIER_INFO[tier]) return CITY_TIER_INFO[tier];
  return CITY_TIER_INFO.small;
}

export function effectiveCityIncome(
  baseIncome: number,
  tier: CityTier | undefined,
): number {
  return Math.round(baseIncome * getCityTierInfo(tier).incomeMultiplier);
}

export function effectiveCityTreasury(
  baseTreasury: number,
  tier: CityTier | undefined,
): number {
  return Math.round(baseTreasury * getCityTierInfo(tier).treasuryMultiplier);
}
