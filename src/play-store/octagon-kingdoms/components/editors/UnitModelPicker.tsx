"use client";

import { UNIT_MODEL_INFO } from "../../data/units";
import UnitModel from "../board/UnitModel";

export default function UnitModelPicker({
  value,
  onChange,
  color = "#3b6fd4",
  accent = "#f2e3bb",
}: {
  value: number;
  onChange: (model: number) => void;
  color?: string;
  accent?: string;
}) {
  return (
    <div className="grid grid-cols-5 gap-2" role="group" aria-label="Unit model">
      {UNIT_MODEL_INFO.map((info) => {
        const selected = info.model === value;
        return (
          <button
            key={info.model}
            type="button"
            aria-pressed={selected}
            title={`${info.name}: ${info.hint}`}
            onClick={() => onChange(info.model)}
            className={`flex flex-col items-center gap-1 rounded border p-1.5 transition ${
              selected
                ? "border-[var(--ok-gold)] bg-[rgba(214,169,72,0.14)]"
                : "border-[var(--ok-border)] bg-black/20 hover:border-[var(--ok-gold-dim)]"
            }`}
          >
            <UnitModel
              model={info.model}
              color={color}
              accent={accent}
              className="h-12 w-12"
            />
            <span className="text-center text-[9px] leading-tight text-[var(--ok-text)]">
              {info.name}
            </span>
            <span className="text-[8px] text-[var(--ok-text-dim)]">#{info.model}</span>
          </button>
        );
      })}
    </div>
  );
}
