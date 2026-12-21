import { describe, expect, test } from "bun:test";
import {
  attackProbabilities,
  computeAttackMultipliers,
  resolveAttackRolls,
} from "./combat";

const baseAttacker = {
  atk: 3,
  range: 1,
  isSiege: false,
  isCavalry: false,
  onHighland: false,
  onCity: false,
};

const baseDefender = {
  def: 2,
  onHighland: false,
  onCity: false,
};

describe("attack multipliers", () => {
  test("uses base stats with no modifiers", () => {
    const result = computeAttackMultipliers(baseAttacker, baseDefender);
    expect(result.attackMult).toBe(3);
    expect(result.defenseMult).toBe(2);
    expect(result.reasons).toEqual([]);
  });

  test("defender on highland and city gets both bonuses", () => {
    const highland = computeAttackMultipliers(baseAttacker, {
      ...baseDefender,
      onHighland: true,
    });
    expect(highland.defenseMult).toBe(3);
    expect(highland.highlandDefenseBonus).toBe(1);

    const city = computeAttackMultipliers(baseAttacker, {
      ...baseDefender,
      onCity: true,
    });
    expect(city.defenseMult).toBe(3);
    expect(city.cityDefenseBonus).toBe(1);

    const both = computeAttackMultipliers(baseAttacker, {
      ...baseDefender,
      onHighland: true,
      onCity: true,
    });
    expect(both.defenseMult).toBe(4);
  });

  test("ranged attacker on highland gets +1 attack", () => {
    const result = computeAttackMultipliers(
      { ...baseAttacker, range: 2, onHighland: true },
      baseDefender,
    );
    expect(result.attackMult).toBe(4);
    expect(result.rangedHighlandBonus).toBe(1);
    expect(result.reasons.join(" ")).toContain("Ranged attacker on highland");
  });

  test("siege gets +1 against a city tile", () => {
    const result = computeAttackMultipliers(
      { ...baseAttacker, isSiege: true, atk: 5 },
      { ...baseDefender, onCity: true },
    );
    expect(result.attackMult).toBe(6);
    expect(result.siegeCityBonus).toBe(1);
    expect(result.reasons.join(" ")).toContain("Siege");
  });

  test("cavalry suffers -1 against highland or city", () => {
    const highland = computeAttackMultipliers(
      { ...baseAttacker, isCavalry: true, atk: 4 },
      { ...baseDefender, onHighland: true },
    );
    expect(highland.attackMult).toBe(3);
    expect(highland.cavalryPenalty).toBe(1);

    const city = computeAttackMultipliers(
      { ...baseAttacker, isCavalry: true, atk: 4 },
      { ...baseDefender, onCity: true },
    );
    expect(city.attackMult).toBe(3);
  });

  test("surround bonus raises the attack multiplier and is capped at +2", () => {
    const surrounded = computeAttackMultipliers(
      { ...baseAttacker, surroundBonus: 2 },
      baseDefender,
    );
    expect(surrounded.surroundBonus).toBe(2);
    expect(surrounded.attackMult).toBe(5);
    expect(surrounded.reasons.join(" ")).toContain("Surrounded enemy unit");
    const capped = computeAttackMultipliers(
      { ...baseAttacker, surroundBonus: 9 },
      baseDefender,
    );
    expect(capped.surroundBonus).toBe(2);
    expect(capped.attackMult).toBe(5);
  });

  test("clamps multipliers to a minimum of 1", () => {
    const result = computeAttackMultipliers(
      { ...baseAttacker, isCavalry: true, atk: 1 },
      { ...baseDefender, onHighland: true },
    );
    expect(result.attackMult).toBe(1);
    const defense = computeAttackMultipliers(baseAttacker, {
      def: 0,
      onHighland: false,
      onCity: false,
    });
    expect(defense.defenseMult).toBe(1);
  });
});

describe("attack resolution", () => {
  test("fixed rolls determine win, tie, and loss", () => {
    expect(resolveAttackRolls(3, 2, 4, 5).outcome).toBe("attacker");
    expect(resolveAttackRolls(3, 2, 4, 5).attackerTotal).toBe(12);
    expect(resolveAttackRolls(3, 2, 4, 5).defenderTotal).toBe(10);
    expect(resolveAttackRolls(2, 3, 4, 3).outcome).toBe("defender");
    expect(resolveAttackRolls(2, 2, 5, 5).outcome).toBe("tie");
  });

  test("36-roll distribution sums to one", () => {
    const distribution = attackProbabilities(3, 2);
    expect(distribution.win + distribution.tie + distribution.loss).toBe(36);
    expect(
      distribution.winProbability +
        distribution.tieProbability +
        distribution.lossProbability,
    ).toBeCloseTo(1, 10);
  });

  test("equal multipliers split wins and losses symmetrically", () => {
    const distribution = attackProbabilities(2, 2);
    expect(distribution.tie).toBe(6);
    expect(distribution.win).toBe(15);
    expect(distribution.loss).toBe(15);
  });

  test("stronger multiplier has higher win probability", () => {
    const strong = attackProbabilities(4, 2);
    const weak = attackProbabilities(2, 4);
    expect(strong.winProbability).toBeGreaterThan(weak.winProbability);
    expect(strong.winProbability).toBeGreaterThan(0.7);
    expect(weak.winProbability).toBeLessThan(0.2);
  });
});
