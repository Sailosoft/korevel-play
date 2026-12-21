"use client";

import { getCaravanCurrentRoute } from "../../engine/rules";
import type { GameState } from "../../engine/types";
import { Button, SectionTitle, StatPips } from "../ui";
import { CartIcon, CoinIcon } from "../ui/icons";

export default function CaravanPanel({
  state,
  caravanId,
  onSelectCaravan,
  onClear,
}: {
  state: GameState;
  caravanId: string;
  onSelectCaravan?: (caravanId: string) => void;
  onClear: () => void;
}) {
  const caravan = state.caravans.find((c) => c.id === caravanId);
  if (!caravan) return null;
  const faction = state.setup.factions[caravan.factionId];
  const origin = state.cities.find((c) => c.id === caravan.originCityId);
  const destination = state.cities.find(
    (c) => c.id === caravan.destinationCityId,
  );
  const destinationOwned = destination?.ownerFactionId === caravan.factionId;
  const route = getCaravanCurrentRoute(state, caravanId);
  const sameTile = state.caravans.filter(
    (c) => c.x === caravan.x && c.y === caravan.y,
  );

  return (
    <section className="ok-panel p-4">
      <div className="flex items-center justify-between gap-2">
        <SectionTitle className="flex items-center gap-1.5">
          <CartIcon size={18} color={faction?.color} /> Caravan
        </SectionTitle>
        <Button variant="ghost" onClick={onClear}>
          Close
        </Button>
      </div>
      <div className="mt-2 flex items-center gap-3 text-xs">
        <div
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded border-2"
          style={{
            borderColor: faction?.color ?? "#888",
            backgroundColor: "rgba(0,0,0,0.3)",
          }}
        >
          <CartIcon size={34} color={faction?.color} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-bold text-[var(--ok-text)]">
            {faction?.name ?? caravan.factionId} caravan
          </p>
          <p className="flex items-center gap-1 text-[var(--ok-gold-bright)]">
            <CoinIcon size={12} /> {caravan.cargo} gold cargo
          </p>
          <div className="mt-1 flex items-center gap-2">
            <StatPips value={caravan.life} max={caravan.maxLife} />
            <span className="text-[11px] text-[var(--ok-text-dim)]">
              Life {caravan.life}/{caravan.maxLife}
            </span>
          </div>
        </div>
      </div>

      <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[11px]">
        <dt className="text-[var(--ok-text-dim)]">Position</dt>
        <dd>
          ({caravan.x},{caravan.y})
        </dd>
        <dt className="text-[var(--ok-text-dim)]">Origin</dt>
        <dd>{origin?.name ?? caravan.originCityId}</dd>
        <dt className="text-[var(--ok-text-dim)]">Destination</dt>
        <dd>
          {destination?.name ?? caravan.destinationCityId}{" "}
          {destinationOwned ? "" : "(lost — will reroute)"}
        </dd>
        <dt className="text-[var(--ok-text-dim)]">Route</dt>
        <dd>
          {route
            ? `${route.cost} movement · ETA ${route.estimatedTurns} turn${
                route.estimatedTurns === 1 ? "" : "s"
              }`
            : destinationOwned
              ? "Blocked — will wait on its tile"
              : "No current route to destination"}
        </dd>
      </dl>

      <p className="mt-2 text-[10px] leading-4 text-[var(--ok-text-dim)]">
        Caravans move up to 4 movement points at the end of their owner&apos;s
        turn. They share tiles with friendly units and never block friendly
        movement; enemies may attack them to plunder their cargo. Caravans do
        not heal.
      </p>

      {sameTile.length > 1 ? (
        <div className="mt-3">
          <p className="ok-label">Stacked on this tile</p>
          <ul className="flex flex-col gap-1">
            {sameTile.map((other) => (
              <li key={other.id}>
                <button
                  type="button"
                  onClick={() => onSelectCaravan?.(other.id)}
                  className={`flex w-full items-center justify-between rounded border px-2 py-1 text-[11px] ${
                    other.id === caravan.id
                      ? "border-[var(--ok-gold)] bg-black/30"
                      : "border-[var(--ok-border)] bg-black/15 hover:border-[var(--ok-gold-dim)]"
                  }`}
                >
                  <span>{other.id}</span>
                  <span className="text-[var(--ok-gold-bright)]">
                    {other.cargo}g · life {other.life}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
