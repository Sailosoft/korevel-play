import type { EmblemId, FactionDef } from "../engine/types";

export const EMBLEMS: Array<{ id: EmblemId; label: string }> = [
  { id: "crown", label: "Crown" },
  { id: "mountain", label: "Mountain" },
  { id: "eagle", label: "Eagle" },
  { id: "scales", label: "Scales" },
  { id: "horse", label: "Horse" },
  { id: "leaf", label: "Leaf" },
];

export const PRESET_FACTIONS: FactionDef[] = [
  {
    id: "crown-of-alden",
    name: "Crown of Alden",
    theme: "Balanced royal blue",
    color: "#3b6fd4",
    accent: "#b9d0ff",
    emblem: "crown",
    roster: [
      "levy",
      "spearman",
      "swordsman",
      "archer",
      "knight",
      "trebuchet",
    ],
  },
  {
    id: "highland-clans",
    name: "Highland Clans",
    theme: "Highland defense, moss green",
    color: "#4f7f3a",
    accent: "#c2dca4",
    emblem: "mountain",
    roster: [
      "spearman",
      "pikeman",
      "archer",
      "foot-guard",
      "light-cavalry",
    ],
  },
  {
    id: "iron-legion",
    name: "Iron Legion",
    theme: "Heavy infantry, crimson",
    color: "#a83232",
    accent: "#efb0a8",
    emblem: "eagle",
    roster: [
      "swordsman",
      "pikeman",
      "crossbowman",
      "foot-guard",
      "trebuchet",
    ],
  },
  {
    id: "free-cities",
    name: "Free Cities",
    theme: "Mercantile and ranged, teal",
    color: "#1f8a8a",
    accent: "#a7e6df",
    emblem: "scales",
    roster: ["levy", "spearman", "crossbowman", "light-cavalry", "knight"],
  },
  {
    id: "steppe-horde",
    name: "Steppe Horde",
    theme: "Mobility, ochre",
    color: "#b8862b",
    accent: "#f4d98c",
    emblem: "horse",
    roster: ["levy", "archer", "light-cavalry", "knight", "swordsman"],
  },
  {
    id: "ashwood-wardens",
    name: "Ashwood Wardens",
    theme: "Skirmishers, violet",
    color: "#7a4fb0",
    accent: "#d7c2f2",
    emblem: "leaf",
    roster: ["spearman", "archer", "crossbowman", "light-cavalry", "foot-guard"],
  },
];

export const PRESET_FACTION_MAP: Record<string, FactionDef> = Object.fromEntries(
  PRESET_FACTIONS.map((faction) => [faction.id, faction]),
);

export const FACTION_COLOR_SWATCHES = [
  "#3b6fd4",
  "#4f7f3a",
  "#a83232",
  "#1f8a8a",
  "#b8862b",
  "#7a4fb0",
  "#b04f7a",
  "#4a5a6a",
  "#c26a26",
  "#2f7f5f",
];

export function presetFaction(id: string): FactionDef | undefined {
  return PRESET_FACTION_MAP[id];
}
