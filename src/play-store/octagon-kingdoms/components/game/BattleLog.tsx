"use client";

import { useEffect, useRef } from "react";
import type { GameState, LogKind } from "../../engine/types";
import { SectionTitle } from "../ui";

const LOG_COLORS: Record<LogKind, string> = {
  info: "text-[#3a2a18]",
  combat: "text-[#7d1f18] font-semibold",
  economy: "text-[#6d4a10]",
  city: "text-[#1d446f]",
  caravan: "text-[#6b4a14]",
  system: "text-[#3b1f0d] font-bold",
  elimination: "text-[#7a1510] font-bold",
};

export default function BattleLog({ state }: { state: GameState }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const lastId = state.log.length > 0 ? state.log[state.log.length - 1].id : 0;

  useEffect(() => {
    const node = containerRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [lastId]);

  return (
    <section className="flex flex-col gap-2">
      <SectionTitle>Battle Chronicle</SectionTitle>
      <div
        ref={containerRef}
        className="ok-chronicle ok-scroll h-60 overflow-y-auto p-3.5"
        aria-live="polite"
        aria-label="Battle log"
      >
        {state.log.length === 0 ? (
          <p className="text-xs italic text-[#5d472f]">No events yet.</p>
        ) : (
          <ol className="flex flex-col gap-1.5 text-[11px] leading-4">
            {state.log.map((entry) => {
              const color = entry.factionId
                ? state.setup.factions[entry.factionId]?.color
                : undefined;
              return (
                <li key={entry.id} className={LOG_COLORS[entry.kind]}>
                  <span className="mr-1.5 inline-flex items-center gap-1 font-mono text-[9px] text-[#6f583c]">
                    {color ? (
                      <span
                        className="inline-block h-1.5 w-1.5 rounded-full border border-black/40"
                        style={{ backgroundColor: color }}
                      />
                    ) : null}
                    R{entry.round}
                  </span>
                  {entry.text}
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </section>
  );
}
