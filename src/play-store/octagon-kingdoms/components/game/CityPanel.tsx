"use client";

import { useState } from "react";
import {
  getCaravanRoute,
  getCitySummary,
  getLegalRecruitOptions,
} from "../../engine/rules";
import { getTeamName } from "../../engine/rules";
import { getCityTierInfo } from "../../data/cities";
import { unitTraitLabels } from "../../data/units";
import type { GameState } from "../../engine/types";
import UnitModel from "../board/UnitModel";
import { Button, Field, SectionTitle } from "../ui";
import { CoinIcon, CrownIcon, Emblem, HammerIcon, ShieldIcon } from "../ui/icons";

export default function CityPanel({
  state,
  cityId,
  canAct,
  onRecruit,
  onDispatch,
  onClear,
  readOnly = false,
}: {
  state: GameState;
  cityId: string;
  canAct: boolean;
  onRecruit: (unitDefId: string) => void;
  onDispatch: (toCityId: string, amount: number) => void;
  onClear: () => void;
  readOnly?: boolean;
}) {
  const city = state.cities.find((c) => c.id === cityId);
  const summary = getCitySummary(state, cityId);
  const ownerId = city?.ownerFactionId ?? null;
  const owner = ownerId ? state.setup.factions[ownerId] : undefined;
  const destinations = state.cities
    .filter(
      (other) =>
        ownerId !== null &&
        other.ownerFactionId === ownerId &&
        other.id !== cityId,
    )
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const firstDestinationId = destinations[0]?.id ?? "";
  const [destinationId, setDestinationId] = useState<string>(firstDestinationId);
  const [amountInput, setAmountInput] = useState<string>(() =>
    String(Math.max(1, Math.min(10, city?.treasury ?? 1))),
  );

  if (!city || !summary) return null;

  const tierInfo = getCityTierInfo(summary.tier);
  const options = getLegalRecruitOptions(state, cityId);
  const parseAmount = () => Number.parseInt(amountInput, 10);
  const currentAmount = parseAmount();
  const effectiveDestinationId = destinations.some(
    (destination) => destination.id === destinationId,
  )
    ? destinationId
    : firstDestinationId;
  const currentDestination = destinations.find(
    (d) => d.id === effectiveDestinationId,
  );
  const routePreview =
    ownerId && currentDestination
      ? getCaravanRoute(state, ownerId, city.id, currentDestination.id)
      : null;
  const amountValid =
    Number.isInteger(currentAmount) &&
    currentAmount >= 1 &&
    currentAmount <= city.treasury;
  const dispatchReasons: string[] = [];
  if (readOnly) dispatchReasons.push("Replay is read-only.");
  else if (!canAct) dispatchReasons.push("Not this faction's turn.");
  if (city.productionUsed) dispatchReasons.push("Production already used this turn.");
  if (!currentDestination) dispatchReasons.push("No other owned city to receive a caravan.");
  if (currentDestination && !routePreview) dispatchReasons.push("No route to that city right now.");
  if (!amountValid) dispatchReasons.push("Amount must be between 1 and the city treasury.");
  const canDispatch = dispatchReasons.length === 0;

  return (
    <section className="ok-panel p-4">
      <div className="flex items-center justify-between gap-2">
        <SectionTitle>City</SectionTitle>
        <Button variant="ghost" onClick={onClear}>
          Close
        </Button>
      </div>

      <div className="mt-2 flex items-center gap-3">
        <Emblem
          emblem={owner?.emblem ?? "scales"}
          color={owner?.color ?? "#6d6458"}
          accent={owner?.accent ?? "#d6cdbb"}
          size={34}
        />
        <div className="min-w-0 flex-1">
          <h3 className="text-base font-bold text-[var(--ok-text)]">{city.name}</h3>
          <p className="text-[11px]" style={{ color: owner?.accent ?? "#b7a586" }}>
            {owner ? `${owner.name} · ${getTeamName(state, state.factions[owner.id]?.teamId ?? null)}` : "Neutral stronghold"}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            <span
              className="ok-chip"
              style={{ borderColor: tierInfo.accent, color: tierInfo.accent }}
            >
              {tierInfo.label}
            </span>
            <span className="ok-chip">Defense +{tierInfo.defenseBonus}</span>
            <span className="ok-chip">Income ×{tierInfo.incomeMultiplier}</span>
          </div>
        </div>
        {city.priorityFactionId ? (
          <span
            className="flex items-center gap-1 text-[10px] text-[var(--ok-gold-bright)]"
            title="Priority capital"
          >
            <CrownIcon size={14} /> Priority
          </span>
        ) : null}
      </div>
      <p className="mt-2 rounded border border-[var(--ok-border)] bg-black/20 p-2 text-[10px] leading-4 text-[var(--ok-text-dim)]">
        {tierInfo.description} Defenders in this city gain{" "}
        <strong className="text-[var(--ok-text)]">
          +{tierInfo.defenseBonus} defense
        </strong>{" "}
        and the city projects {tierInfo.influenceRadius} hex radius of territory.
      </p>

      <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
        <div className="rounded border border-[var(--ok-border)] bg-black/25 p-2">
          <p className="flex items-center gap-1 text-[10px] uppercase tracking-wide text-[var(--ok-text-dim)]">
            <CoinIcon size={12} /> Treasury
          </p>
          <p className="mt-0.5 text-base font-bold text-[var(--ok-gold-bright)]">
            {city.treasury}
          </p>
          <p className="text-[10px] text-[var(--ok-text-dim)]">
            +{city.income} income at turn start
          </p>
        </div>
        <div className="rounded border border-[var(--ok-border)] bg-black/25 p-2">
          <p className="flex items-center gap-1 text-[10px] uppercase tracking-wide text-[var(--ok-text-dim)]">
            <HammerIcon size={12} active={!city.productionUsed} /> Production
          </p>
          <p className="mt-0.5 text-sm font-semibold">
            {city.productionUsed ? "Spent this turn" : "Available"}
          </p>
          <p className="flex items-center gap-1 text-[10px] text-[var(--ok-text-dim)]">
            <ShieldIcon size={10} />
            {summary.garrisonLife !== null
              ? `Garrison life ${summary.garrisonLife}`
              : "No garrison"}
          </p>
        </div>
      </div>
      <p className="mt-2 text-[10px] leading-4 text-[var(--ok-text-dim)]">
        Friendly units standing here heal +1 life at the start of their owner&apos;s
        turn (allied cities count as friendly). Capturing keeps this city&apos;s
        treasury and spends its production.
        {readOnly ? " This is a replay; orders are read-only." : ""}
      </p>

      <div className="ok-divider my-3" />

      <div>
        <h4 className="ok-heading text-[11px] font-bold uppercase tracking-widest">
          Recruit
        </h4>
        {options.length === 0 ? (
          <p className="mt-1 text-[11px] text-[var(--ok-text-dim)]">
            {ownerId ? "No roster available." : "Neutral cities cannot recruit."}
          </p>
        ) : (
          <ul className="mt-2 flex flex-col gap-1.5">
            {options.map((option) => {
              const traits = unitTraitLabels(option.unitDef);
              return (
                <li
                  key={option.unitDef.id}
                  className="flex items-center gap-2 rounded border border-[var(--ok-border)] bg-black/20 p-1.5"
                >
                  <UnitModel
                    model={option.unitDef.model}
                    color={owner?.color}
                    accent={owner?.accent}
                    className="h-9 w-9 shrink-0"
                  />
                  <div className="min-w-0 flex-1 text-[11px]">
                    <p className="font-semibold text-[var(--ok-text)]">
                      {option.unitDef.name}{" "}
                      <span className="font-normal text-[var(--ok-gold-bright)]">
                        {option.unitDef.cost}g
                      </span>
                    </p>
                    <p className="text-[10px] text-[var(--ok-text-dim)]">
                      A{option.unitDef.atk} D{option.unitDef.def} L
                      {option.unitDef.life} S{option.unitDef.speed} R
                      {option.unitDef.range}
                      {traits.length ? ` · ${traits.join(", ")}` : ""}
                    </p>
                    {option.reason ? (
                      <p className="text-[10px] text-[#ffb3a8]">{option.reason}</p>
                    ) : null}
                  </div>
                  <Button
                    variant="primary"
                    className="px-2 py-1 text-[10px]"
                    disabled={!option.enabled || !canAct}
                    onClick={() => onRecruit(option.unitDef.id)}
                  >
                    Recruit
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="ok-divider my-3" />

      <div>
        <h4 className="ok-heading text-[11px] font-bold uppercase tracking-widest">
          Dispatch Caravan
        </h4>
        {destinations.length === 0 ? (
          <p className="mt-1 text-[11px] text-[var(--ok-text-dim)]">
            No other owned city is available as a destination.
          </p>
        ) : (
          <div className="mt-2 flex flex-col gap-2">
            <div className="grid gap-2 sm:grid-cols-2">
              <Field label="Destination" htmlFor={`destination-${city.id}`}>
                <select
                  id={`destination-${city.id}`}
                  className="ok-select"
                  value={effectiveDestinationId}
                  onChange={(event) => setDestinationId(event.target.value)}
                >
                  {destinations.map((destination) => (
                    <option key={destination.id} value={destination.id}>
                      {destination.name} ({destination.treasury}g)
                    </option>
                  ))}
                </select>
              </Field>
              <Field
                label="Amount"
                htmlFor={`amount-${city.id}`}
                hint={`Max ${city.treasury}g`}
              >
                <input
                  id={`amount-${city.id}`}
                  className="ok-input"
                  type="number"
                  min={1}
                  max={Math.max(1, city.treasury)}
                  value={amountInput}
                  onChange={(event) => setAmountInput(event.target.value)}
                />
              </Field>
            </div>
            {currentDestination ? (
              <p className="text-[10px] leading-4 text-[var(--ok-text-dim)]">
                {routePreview
                  ? `Route to ${currentDestination.name}: ${routePreview.cost} movement, estimated ${routePreview.estimatedTurns} turn${routePreview.estimatedTurns === 1 ? "" : "s"}.`
                  : `No route to ${currentDestination.name} right now.`}
              </p>
            ) : null}
            {dispatchReasons.length > 0 ? (
              <ul className="flex flex-col gap-0.5 text-[10px] text-[#ffb3a8]">
                {dispatchReasons.map((reason) => (
                  <li key={reason}>• {reason}</li>
                ))}
              </ul>
            ) : null}
            <div className="flex justify-end">
              <Button
                variant="primary"
                disabled={!canDispatch}
                onClick={() => {
                  if (currentDestination && canDispatch) {
                    onDispatch(currentDestination.id, currentAmount);
                  }
                }}
              >
                Dispatch {amountValid ? `${currentAmount}g` : "Caravan"}
              </Button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
