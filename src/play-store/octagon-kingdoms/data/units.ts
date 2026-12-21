import type { UnitDef, UnitTrait } from "../engine/types";

export interface UnitModelInfo {
  model: number;
  name: string;
  hint: string;
}

export const UNIT_MODEL_INFO: UnitModelInfo[] = [
  { model: 1, name: "Levy", hint: "Pitchfork and kettle helm" },
  { model: 2, name: "Spearman", hint: "Braced spear and round shield" },
  { model: 3, name: "Swordsman", hint: "Arming sword and heater shield" },
  { model: 4, name: "Pikeman", hint: "Long pike and tower shield" },
  { model: 5, name: "Archer", hint: "Recurve bow and hood" },
  { model: 6, name: "Crossbowman", hint: "Crossbow and pavise" },
  { model: 7, name: "Light Cavalry", hint: "Fast horse and saber" },
  { model: 8, name: "Knight", hint: "Barded horse and lance" },
  { model: 9, name: "Trebuchet", hint: "Siege engine and sling" },
  { model: 10, name: "Foot Guard", hint: "Crested helm and halberd" },
];

export const BUILTIN_UNITS: UnitDef[] = [
  {
    id: "levy",
    name: "Levy",
    model: 1,
    atk: 2,
    def: 1,
    life: 3,
    speed: 4,
    range: 1,
    traits: [],
    cost: 8,
  },
  {
    id: "spearman",
    name: "Spearman",
    model: 2,
    atk: 2,
    def: 2,
    life: 3,
    speed: 3,
    range: 1,
    traits: [],
    cost: 12,
  },
  {
    id: "swordsman",
    name: "Swordsman",
    model: 3,
    atk: 3,
    def: 2,
    life: 3,
    speed: 3,
    range: 1,
    traits: [],
    cost: 16,
  },
  {
    id: "pikeman",
    name: "Pikeman",
    model: 4,
    atk: 3,
    def: 3,
    life: 3,
    speed: 2,
    range: 1,
    traits: [],
    cost: 20,
  },
  {
    id: "archer",
    name: "Archer",
    model: 5,
    atk: 3,
    def: 1,
    life: 2,
    speed: 3,
    range: 2,
    traits: ["ranged"],
    cost: 16,
  },
  {
    id: "crossbowman",
    name: "Crossbowman",
    model: 6,
    atk: 4,
    def: 1,
    life: 2,
    speed: 2,
    range: 2,
    traits: ["ranged"],
    cost: 20,
  },
  {
    id: "light-cavalry",
    name: "Light Cavalry",
    model: 7,
    atk: 3,
    def: 2,
    life: 3,
    speed: 6,
    range: 1,
    traits: ["cavalry"],
    cost: 22,
  },
  {
    id: "knight",
    name: "Knight",
    model: 8,
    atk: 4,
    def: 3,
    life: 4,
    speed: 5,
    range: 1,
    traits: ["cavalry"],
    cost: 32,
  },
  {
    id: "trebuchet",
    name: "Trebuchet",
    model: 9,
    atk: 5,
    def: 1,
    life: 2,
    speed: 2,
    range: 3,
    traits: ["ranged", "siege"],
    cost: 36,
  },
  {
    id: "foot-guard",
    name: "Foot Guard",
    model: 10,
    atk: 4,
    def: 4,
    life: 5,
    speed: 3,
    range: 1,
    traits: [],
    cost: 40,
  },
];

export const BUILTIN_UNIT_MAP: Record<string, UnitDef> = Object.fromEntries(
  BUILTIN_UNITS.map((unit) => [unit.id, unit]),
);

export function builtinUnit(id: string): UnitDef | undefined {
  return BUILTIN_UNIT_MAP[id];
}

/** Ranged is always derived from range > 1; explicit flags are cavalry/siege. */
export function isRangedUnit(def: UnitDef): boolean {
  return def.range > 1;
}

export function hasTrait(def: UnitDef, trait: UnitTrait): boolean {
  if (trait === "ranged") {
    return isRangedUnit(def);
  }
  return def.traits.includes(trait);
}

export function unitTraitLabels(def: UnitDef): string[] {
  const labels: string[] = [];
  if (isRangedUnit(def)) labels.push("Ranged");
  if (def.traits.includes("cavalry")) labels.push("Cavalry");
  if (def.traits.includes("siege")) labels.push("Siege");
  return labels;
}

export const CUSTOM_UNIT_STAT_LIMITS = {
  atk: { min: 1, max: 6 },
  def: { min: 1, max: 6 },
  life: { min: 2, max: 5 },
  speed: { min: 2, max: 6 },
  range: { min: 1, max: 3 },
  cost: { min: 1, max: 99 },
  model: { min: 1, max: 10 },
} as const;

export function validateUnitDef(def: UnitDef): string[] {
  const errors: string[] = [];
  if (!def.name.trim()) errors.push("Unit name is required.");
  if (!Number.isInteger(def.model) || def.model < 1 || def.model > 10) {
    errors.push("Model must be between 1 and 10.");
  }
  const check = (key: keyof typeof CUSTOM_UNIT_STAT_LIMITS, value: number, label: string) => {
    const limit = CUSTOM_UNIT_STAT_LIMITS[key];
    if (!Number.isInteger(value) || value < limit.min || value > limit.max) {
      errors.push(`${label} must be an integer between ${limit.min} and ${limit.max}.`);
    }
  };
  check("atk", def.atk, "Attack");
  check("def", def.def, "Defense");
  check("life", def.life, "Life");
  check("speed", def.speed, "Speed");
  check("range", def.range, "Range");
  check("cost", def.cost, "Cost");
  if (def.traits.includes("ranged") !== isRangedUnit(def)) {
    // Traits are normalized; ranged is derived from range > 1.
  }
  return errors;
}
