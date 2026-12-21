"use client";

import type { AttackPreview as AttackPreviewData } from "../../engine/types";
import { Button, SectionTitle } from "../ui";
import { SwordsIcon } from "../ui/icons";

function PercentBar({
  label,
  probability,
  color,
}: {
  label: string;
  probability: number;
  color: string;
}) {
  const pct = Math.round(probability * 100);
  return (
    <div className="flex flex-col gap-0.5">
      <div className="flex items-center justify-between text-[10px] text-[var(--ok-text-dim)]">
        <span>{label}</span>
        <span className="font-mono">{pct}%</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-black/50">
        <div
          className="h-full rounded-full"
          style={{ width: `${pct}%`, backgroundColor: color }}
        />
      </div>
    </div>
  );
}

export default function AttackPreview({
  preview,
  onConfirm,
  onCancel,
  canConfirm,
}: {
  preview: AttackPreviewData;
  onConfirm: () => void;
  onCancel: () => void;
  canConfirm: boolean;
}) {
  const { breakdown, probabilities } = preview;
  return (
    <section className="ok-panel border-[var(--ok-red)] p-4">
      <div className="flex items-center justify-between gap-2">
        <SectionTitle className="flex items-center gap-1.5">
          <SwordsIcon size={14} /> Attack Preview
        </SectionTitle>
        <Button variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
        <div>
          <p className="font-semibold text-[var(--ok-text)]">{preview.attackerName}</p>
          <p className="text-[11px] text-[var(--ok-text-dim)]">
            Life {preview.attackerLife}/{preview.attackerMaxLife}
          </p>
          <p className="mt-1 font-mono text-[11px] text-[var(--ok-gold-bright)]">
            d6 × {breakdown.attackMult}
          </p>
        </div>
        <div className="text-right">
          <p className="font-semibold text-[var(--ok-text)]">{preview.targetName}</p>
          <p className="text-[11px] text-[var(--ok-text-dim)]">
            Life {preview.targetLife}/{preview.targetMaxLife}
          </p>
          <p className="mt-1 font-mono text-[11px] text-[#ffb3a8]">
            d6 × {breakdown.defenseMult}
          </p>
        </div>
      </div>

      <div className="mt-3 rounded border border-[var(--ok-border)] bg-black/25 p-2 text-[11px]">
        <p>
          Attack: {breakdown.attackBase}
          {breakdown.rangedHighlandBonus
            ? ` +${breakdown.rangedHighlandBonus} highland ranged`
            : ""}
          {breakdown.siegeCityBonus ? ` +${breakdown.siegeCityBonus} siege` : ""}
          {breakdown.surroundBonus ? ` +${breakdown.surroundBonus} surround` : ""}
          {breakdown.cavalryPenalty ? ` -${breakdown.cavalryPenalty} cavalry` : ""}{" "}
          = <strong>{breakdown.attackMult}</strong>
        </p>
        <p className="mt-0.5">
          Defense: {breakdown.defenseBase}
          {breakdown.highlandDefenseBonus
            ? ` +${breakdown.highlandDefenseBonus} highland`
            : ""}
          {breakdown.cityDefenseBonus
            ? ` +${breakdown.cityDefenseBonus} city`
            : ""}{" "}
          = <strong>{breakdown.defenseMult}</strong>
        </p>
        {breakdown.reasons.length > 0 ? (
          <ul className="mt-1 list-inside list-disc text-[10px] text-[var(--ok-text-dim)]">
            {breakdown.reasons.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
        ) : null}
      </div>

      <div className="mt-3 flex flex-col gap-2">
        <PercentBar label="Attacker wins exchange" probability={probabilities.winProbability} color="#7bc96f" />
        <PercentBar label="Tie — both lose 1 life" probability={probabilities.tieProbability} color="#e3b85c" />
        <PercentBar label="Defender wins exchange" probability={probabilities.lossProbability} color="#c95a50" />
      </div>

      <p className="mt-2 text-[10px] leading-4 text-[var(--ok-text-dim)]">
        Out of 36 roll pairs: {preview.targetLosesOn} hurt the target,{" "}
        {preview.attackerLosesOn} hurt the attacker, {probabilities.tie} tie.
        {preview.targetLife === 1
          ? " The target is destroyed whenever it loses a life (including ties)."
          : ""}
        {preview.attackerLife === 1
          ? " Your unit is destroyed if it loses a life (including ties)."
          : ""}
      </p>

      <div className="mt-3 flex justify-end gap-2">
        <Button onClick={onCancel}>Cancel</Button>
        <Button variant="danger" onClick={onConfirm} disabled={!canConfirm}>
          <SwordsIcon size={13} /> Attack
        </Button>
      </div>
    </section>
  );
}
