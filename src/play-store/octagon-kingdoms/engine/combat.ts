import type {
  AttackModifierBreakdown,
  AttackOutcome,
  AttackProbabilities,
} from "./types";

export interface AttackerProfile {
  atk: number;
  range: number;
  isSiege: boolean;
  isCavalry: boolean;
  onHighland: boolean;
  onCity: boolean;
  /** Flanking bonus from friendly units surrounding the target unit. */
  surroundBonus?: number;
}

export interface DefenderProfile {
  def: number;
  onHighland: boolean;
  onCity: boolean;
  /** Fortification bonus from the city tier; defaults to 1 when omitted. */
  cityDefenseBonus?: number;
  cityLabel?: string;
}

/**
 * Effective attack/defense multipliers for one combat roll, computed from
 * attacker and target positions before rolling dice.
 */
export function computeAttackMultipliers(
  attacker: AttackerProfile,
  defender: DefenderProfile,
): AttackModifierBreakdown {
  const reasons: string[] = [];

  let rangedHighlandBonus = 0;
  if (attacker.range > 1 && attacker.onHighland) {
    rangedHighlandBonus = 1;
    reasons.push("Ranged attacker on highland: +1 attack");
  }

  let siegeCityBonus = 0;
  if (attacker.isSiege && defender.onCity) {
    siegeCityBonus = 1;
    reasons.push("Siege attacking a city tile: +1 attack");
  }

  let cavalryPenalty = 0;
  if (attacker.isCavalry && (defender.onHighland || defender.onCity)) {
    cavalryPenalty = 1;
    reasons.push("Cavalry attacking highland or a city: -1 attack");
  }

  const surroundBonus = Math.max(0, Math.min(2, attacker.surroundBonus ?? 0));
  if (surroundBonus > 0) {
    reasons.push(`Surrounded enemy unit: +${surroundBonus} attack`);
  }

  const rawAttack =
    attacker.atk +
    rangedHighlandBonus +
    siegeCityBonus -
    cavalryPenalty +
    surroundBonus;
  const attackMult = Math.max(1, rawAttack);
  if (rawAttack < 1) {
    reasons.push("Attack multiplier clamped to minimum 1");
  }

  let highlandDefenseBonus = 0;
  if (defender.onHighland) {
    highlandDefenseBonus = 1;
    reasons.push("Defender on highland: +1 defense");
  }
  let cityDefenseBonus = 0;
  if (defender.onCity) {
    cityDefenseBonus = Math.max(0, defender.cityDefenseBonus ?? 1);
    if (cityDefenseBonus > 0) {
      reasons.push(
        `Defender in ${defender.cityLabel ?? "a city"}: +${cityDefenseBonus} defense`,
      );
    }
  }
  const rawDefense = defender.def + highlandDefenseBonus + cityDefenseBonus;
  const defenseMult = Math.max(1, rawDefense);
  if (rawDefense < 1) {
    reasons.push("Defense multiplier clamped to minimum 1");
  }

  return {
    attackBase: attacker.atk,
    rangedHighlandBonus,
    siegeCityBonus,
    cavalryPenalty,
    surroundBonus,
    attackMult,
    defenseBase: defender.def,
    highlandDefenseBonus,
    cityDefenseBonus,
    defenseMult,
    reasons,
  };
}

export interface RollResolution {
  attackerTotal: number;
  defenderTotal: number;
  outcome: AttackOutcome;
}

/** Resolves an explicit pair of d6 rolls through the multipliers. */
export function resolveAttackRolls(
  attackMult: number,
  defenseMult: number,
  attackerDie: number,
  defenderDie: number,
): RollResolution {
  const attackerTotal = attackerDie * attackMult;
  const defenderTotal = defenderDie * defenseMult;
  let outcome: AttackOutcome;
  if (attackerTotal > defenderTotal) outcome = "attacker";
  else if (defenderTotal > attackerTotal) outcome = "defender";
  else outcome = "tie";
  return { attackerTotal, defenderTotal, outcome };
}

/** Exact distribution over all 36 d6 pairs. */
export function attackProbabilities(
  attackMult: number,
  defenseMult: number,
): AttackProbabilities {
  let win = 0;
  let tie = 0;
  let loss = 0;
  for (let attackerDie = 1; attackerDie <= 6; attackerDie += 1) {
    for (let defenderDie = 1; defenderDie <= 6; defenderDie += 1) {
      const outcome = resolveAttackRolls(
        attackMult,
        defenseMult,
        attackerDie,
        defenderDie,
      ).outcome;
      if (outcome === "attacker") win += 1;
      else if (outcome === "tie") tie += 1;
      else loss += 1;
    }
  }
  return {
    win,
    tie,
    loss,
    winProbability: win / 36,
    tieProbability: tie / 36,
    lossProbability: loss / 36,
  };
}

/** Number of d6 faces (out of 6) that would beat a given defender die. */
export function winningAttackFaces(
  attackMult: number,
  defenseMult: number,
  defenderDie: number,
): number {
  let count = 0;
  for (let attackerDie = 1; attackerDie <= 6; attackerDie += 1) {
    if (attackerDie * attackMult > defenderDie * defenseMult) count += 1;
  }
  return count;
}
