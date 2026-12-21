"use client";

import { useMemo, useState } from "react";
import { EMBLEMS, PRESET_FACTIONS } from "../../data/factions";
import {
  BUILTIN_UNITS,
  CUSTOM_UNIT_STAT_LIMITS,
  unitTraitLabels,
  validateUnitDef,
} from "../../data/units";
import { BUILTIN_UNIT_MAP } from "../../data/units";
import type {
  EmblemId,
  FactionDef,
  UnitDef,
} from "../../engine/types";
import { createPrefixedId, nowMs } from "../../ids";
import {
  useCustomFactions,
  useCustomUnits,
} from "../../persistence/hooks";
import {
  deleteCustomFaction,
  deleteCustomUnit,
  saveCustomFaction,
  saveCustomUnit,
} from "../../persistence/repository";
import UnitModel from "../board/UnitModel";
import {
  Banner,
  Button,
  Field,
  Modal,
  PageHeader,
  Panel,
  SectionTitle,
  Tabs,
  cx,
} from "../ui";
import { Emblem } from "../ui/icons";
import UnitModelPicker from "./UnitModelPicker";

interface UnitDraft {
  id: string | null;
  name: string;
  model: number;
  atk: number;
  def: number;
  life: number;
  speed: number;
  range: number;
  cost: number;
  cavalry: boolean;
  siege: boolean;
}

function blankUnitDraft(source?: UnitDef): UnitDraft {
  if (source) {
    return {
      id: null,
      name: `${source.name} Copy`,
      model: source.model,
      atk: source.atk,
      def: source.def,
      life: source.life,
      speed: source.speed,
      range: source.range,
      cost: source.cost,
      cavalry: source.traits.includes("cavalry"),
      siege: source.traits.includes("siege"),
    };
  }
  return {
    id: null,
    name: "",
    model: 1,
    atk: 2,
    def: 1,
    life: 3,
    speed: 4,
    range: 1,
    cost: 8,
    cavalry: false,
    siege: false,
  };
}

function unitFromDraft(draft: UnitDraft): UnitDef {
  const traits: UnitDef["traits"] = [];
  if (draft.range > 1) traits.push("ranged");
  if (draft.cavalry) traits.push("cavalry");
  if (draft.siege) traits.push("siege");
  return {
    id: draft.id ?? "",
    name: draft.name.trim(),
    model: draft.model,
    atk: draft.atk,
    def: draft.def,
    life: draft.life,
    speed: draft.speed,
    range: draft.range,
    traits,
    cost: draft.cost,
    isCustom: true,
  };
}

interface FactionDraft {
  id: string | null;
  name: string;
  theme: string;
  color: string;
  accent: string;
  emblem: EmblemId;
  roster: string[];
}

function blankFactionDraft(source?: FactionDef): FactionDraft {
  if (source) {
    return {
      id: null,
      name: `${source.name} Copy`,
      theme: source.theme,
      color: source.color,
      accent: source.accent,
      emblem: source.emblem,
      roster: [...source.roster],
    };
  }
  return {
    id: null,
    name: "",
    theme: "",
    color: "#3b6fd4",
    accent: "#f2e3bb",
    emblem: "crown",
    roster: [],
  };
}

export default function FactionUnitEditor() {
  const [tab, setTab] = useState<"units" | "factions">("units");
  const customUnitRecords = useCustomUnits();
  const customFactionRecords = useCustomFactions();
  const [unitDraft, setUnitDraft] = useState<UnitDraft | null>(null);
  const [factionDraft, setFactionDraft] = useState<FactionDraft | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmDeleteUnit, setConfirmDeleteUnit] = useState<{ id: string; name: string } | null>(null);
  const [confirmDeleteFaction, setConfirmDeleteFaction] = useState<{ id: string; name: string } | null>(null);

  const allUnits = useMemo<UnitDef[]>(
    () => [
      ...BUILTIN_UNITS,
      ...customUnitRecords.map((record) => ({
        id: record.id,
        name: record.name,
        model: record.model,
        atk: record.atk,
        def: record.def,
        life: record.life,
        speed: record.speed,
        range: record.range,
        traits: [...record.traits],
        cost: record.cost,
        isCustom: true,
      })),
    ],
    [customUnitRecords],
  );
  const unitById = useMemo(() => {
    const map: Record<string, UnitDef> = {};
    for (const unit of allUnits) map[unit.id] = unit;
    return map;
  }, [allUnits]);

  const draftDef = unitDraft ? unitFromDraft(unitDraft) : null;
  const unitErrors = draftDef ? validateUnitDef(draftDef) : [];

  const saveUnitDraft = async () => {
    if (!unitDraft || !draftDef || unitErrors.length > 0) return;
    const now = nowMs();
    const id = unitDraft.id ?? createPrefixedId("unit");
    const existing = customUnitRecords.find((r) => r.id === unitDraft.id);
    await saveCustomUnit({
      ...draftDef,
      id,
      isCustom: true,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    });
    setUnitDraft(null);
    setError(null);
    setMessage(`Saved custom unit "${draftDef.name}".`);
  };

  const factionDraftDef = useMemo<FactionDef | null>(() => {
    if (!factionDraft) return null;
    return {
      id: factionDraft.id ?? "",
      name: factionDraft.name.trim(),
      theme: factionDraft.theme.trim() || "Custom faction",
      color: factionDraft.color,
      accent: factionDraft.accent,
      emblem: factionDraft.emblem,
      roster: factionDraft.roster.filter((id) => Boolean(unitById[id])),
      isCustom: true,
    };
  }, [factionDraft, unitById]);

  const factionErrors = useMemo(() => {
    if (!factionDraft || !factionDraftDef) return [];
    const errors: string[] = [];
    if (!factionDraftDef.name) errors.push("Faction name is required.");
    if (factionDraftDef.roster.length === 0) {
      errors.push("Include at least one unit in the roster.");
    }
    if (!/^#[0-9a-fA-F]{6}$/.test(factionDraftDef.color)) {
      errors.push("Primary color must be a 6-digit hex value.");
    }
    if (!/^#[0-9a-fA-F]{6}$/.test(factionDraftDef.accent)) {
      errors.push("Accent color must be a 6-digit hex value.");
    }
    return errors;
  }, [factionDraft, factionDraftDef]);

  const saveFactionDraft = async () => {
    if (!factionDraft || !factionDraftDef || factionErrors.length > 0) return;
    const now = nowMs();
    const id = factionDraft.id ?? createPrefixedId("faction");
    const existing = customFactionRecords.find((r) => r.id === factionDraft.id);
    await saveCustomFaction({
      ...factionDraftDef,
      id,
      isCustom: true,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    });
    setFactionDraft(null);
    setError(null);
    setMessage(`Saved custom faction "${factionDraftDef.name}".`);
  };

  return (
    <div className="ok-root flex flex-col gap-4">
      <PageHeader
        eyebrow="Heraldry & Muster"
        title="Factions & Units"
        description="Built-in content is read-only; duplicate it or create custom units and factions. Existing matches keep their own snapshots."
        actions={
          <Tabs
            label="Editor tabs"
            value={tab}
            onChange={setTab}
            tabs={[
              { id: "units", label: `Units (${customUnitRecords.length} custom)` },
              {
                id: "factions",
                label: `Factions (${customFactionRecords.length} custom)`,
              },
            ]}
          />
        }
      />

      {message ? (
        <Banner
          kind="success"
          action={
            <Button variant="ghost" onClick={() => setMessage(null)}>
              Dismiss
            </Button>
          }
        >
          {message}
        </Banner>
      ) : null}
      {error ? (
        <Banner
          kind="error"
          role="alert"
          action={
            <Button variant="ghost" onClick={() => setError(null)}>
              Dismiss
            </Button>
          }
        >
          {error}
        </Banner>
      ) : null}

      {tab === "units" ? (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_24rem]">
          <div className="flex flex-col gap-4">
            <Panel>
              <div className="flex items-center justify-between gap-2">
                <SectionTitle>Custom Units</SectionTitle>
                <Button
                  variant="primary"
                  onClick={() => {
                    setUnitDraft(blankUnitDraft());
                    setError(null);
                  }}
                >
                  New Unit
                </Button>
              </div>
              {customUnitRecords.length === 0 ? (
                <p className="mt-2 text-xs text-[var(--ok-text-dim)]">
                  No custom units yet. Create one or duplicate a built-in below.
                </p>
              ) : (
                <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                  {customUnitRecords.map((record) => (
                    <li
                      key={record.id}
                      className="flex items-center gap-2 rounded border border-[var(--ok-border)] bg-black/20 p-2"
                    >
                      <UnitModel
                        model={record.model}
                        color="#7a4fb0"
                        accent="#e8dcf5"
                        className="h-12 w-12 shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-[var(--ok-text)]">
                          {record.name}
                        </p>
                        <p className="text-[10px] text-[var(--ok-text-dim)]">
                          A{record.atk} D{record.def} L{record.life} S
                          {record.speed} R{record.range} · {record.cost}g
                          {unitTraitLabels(record).length
                            ? ` · ${unitTraitLabels(record).join(", ")}`
                            : ""}
                        </p>
                      </div>
                      <div className="flex flex-col gap-1">
                        <Button
                          className="px-2 py-1 text-[10px]"
                          onClick={() => {
                            setUnitDraft({
                              id: record.id,
                              name: record.name,
                              model: record.model,
                              atk: record.atk,
                              def: record.def,
                              life: record.life,
                              speed: record.speed,
                              range: record.range,
                              cost: record.cost,
                              cavalry: record.traits.includes("cavalry"),
                              siege: record.traits.includes("siege"),
                            });
                            setError(null);
                          }}
                        >
                          Edit
                        </Button>
                        <Button
                          variant="danger"
                          className="px-2 py-1 text-[10px]"
                          onClick={() =>
                            setConfirmDeleteUnit({ id: record.id, name: record.name })
                          }
                        >
                          Delete
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>

            <Panel>
              <SectionTitle>Built-in Units</SectionTitle>
              <ul className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                {(Object.values(BUILTIN_UNIT_MAP) as UnitDef[]).map((unit) => (
                  <li
                    key={unit.id}
                    className="flex items-center gap-2 rounded border border-[var(--ok-border)] bg-black/15 p-2"
                  >
                    <UnitModel
                      model={unit.model}
                      color="#7d6a50"
                      accent="#f2e3bb"
                      className="h-11 w-11 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-[var(--ok-text)]">
                        {unit.name}
                      </p>
                      <p className="text-[10px] text-[var(--ok-text-dim)]">
                        A{unit.atk} D{unit.def} L{unit.life} S{unit.speed} R
                        {unit.range} · {unit.cost}g
                      </p>
                    </div>
                    <Button
                      className="px-2 py-1 text-[10px]"
                      onClick={() => {
                        setUnitDraft(blankUnitDraft(unit));
                        setError(null);
                      }}
                    >
                      Duplicate
                    </Button>
                  </li>
                ))}
              </ul>
            </Panel>
          </div>

          <div className="flex flex-col gap-4">
            <Panel className="sticky top-4">
              <SectionTitle>
                {unitDraft?.id ? "Edit Unit" : "Unit Editor"}
              </SectionTitle>
              {!unitDraft ? (
                <p className="mt-2 text-xs text-[var(--ok-text-dim)]">
                  Select New Unit, Edit, or Duplicate to open the unit form.
                </p>
              ) : (
                <div className="mt-3 flex flex-col gap-3">
                  <div className="flex items-center gap-3">
                    <UnitModel
                      model={unitDraft.model}
                      color="#7a4fb0"
                      accent="#e8dcf5"
                      className="h-16 w-16"
                    />
                    <div className="flex-1">
                      <Field label="Name" htmlFor="unit-name">
                        <input
                          id="unit-name"
                          className="ok-input"
                          value={unitDraft.name}
                          onChange={(event) =>
                            setUnitDraft({ ...unitDraft, name: event.target.value })
                          }
                        />
                      </Field>
                    </div>
                  </div>
                  <div>
                    <p className="ok-label">Model (1-10)</p>
                    <UnitModelPicker
                      value={unitDraft.model}
                      onChange={(model) => setUnitDraft({ ...unitDraft, model })}
                      color="#7a4fb0"
                      accent="#e8dcf5"
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        ["atk", "Attack"],
                        ["def", "Defense"],
                        ["life", "Life"],
                        ["speed", "Speed"],
                        ["range", "Range"],
                        ["cost", "Cost"],
                      ] as const
                    ).map(([key, label]) => (
                      <Field
                        key={key}
                        label={label}
                        htmlFor={`unit-${key}`}
                        hint={`${CUSTOM_UNIT_STAT_LIMITS[key].min}-${CUSTOM_UNIT_STAT_LIMITS[key].max}`}
                      >
                        <input
                          id={`unit-${key}`}
                          className="ok-input"
                          type="number"
                          min={CUSTOM_UNIT_STAT_LIMITS[key].min}
                          max={CUSTOM_UNIT_STAT_LIMITS[key].max}
                          value={unitDraft[key]}
                          onChange={(event) =>
                            setUnitDraft({
                              ...unitDraft,
                              [key]: Number(event.target.value),
                            })
                          }
                        />
                      </Field>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-4 text-[11px]">
                    <label className="flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={unitDraft.cavalry}
                        onChange={(event) =>
                          setUnitDraft({
                            ...unitDraft,
                            cavalry: event.target.checked,
                          })
                        }
                      />
                      Cavalry (penalty vs highland/city)
                    </label>
                    <label className="flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={unitDraft.siege}
                        onChange={(event) =>
                          setUnitDraft({ ...unitDraft, siege: event.target.checked })
                        }
                      />
                      Siege (+1 attack vs city)
                    </label>
                  </div>
                  <p className="text-[10px] text-[var(--ok-text-dim)]">
                    Ranged is automatic when Range is greater than 1. Traits:{" "}
                    {draftDef ? unitTraitLabels(draftDef).join(", ") || "none" : "none"}.
                  </p>
                  {unitErrors.length > 0 ? (
                    <ul className="flex flex-col gap-0.5 text-[10px] text-[#ffb3a8]">
                      {unitErrors.map((err) => (
                        <li key={err}>• {err}</li>
                      ))}
                    </ul>
                  ) : null}
                  <div className="flex justify-end gap-2">
                    <Button variant="ghost" onClick={() => setUnitDraft(null)}>
                      Cancel
                    </Button>
                    <Button
                      variant="primary"
                      disabled={unitErrors.length > 0}
                      onClick={() => {
                        void saveUnitDraft();
                      }}
                    >
                      Save Unit
                    </Button>
                  </div>
                </div>
              )}
            </Panel>
          </div>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_24rem]">
          <div className="flex flex-col gap-4">
            <Panel>
              <div className="flex items-center justify-between gap-2">
                <SectionTitle>Custom Factions</SectionTitle>
                <Button
                  variant="primary"
                  onClick={() => {
                    setFactionDraft(blankFactionDraft());
                    setError(null);
                  }}
                >
                  New Faction
                </Button>
              </div>
              {customFactionRecords.length === 0 ? (
                <p className="mt-2 text-xs text-[var(--ok-text-dim)]">
                  No custom factions yet. Create one or duplicate a preset below.
                </p>
              ) : (
                <ul className="mt-3 flex flex-col gap-2">
                  {customFactionRecords.map((faction) => (
                    <li
                      key={faction.id}
                      className="flex items-center gap-2 rounded border border-[var(--ok-border)] bg-black/20 p-2"
                      style={{ borderLeft: `4px solid ${faction.color}` }}
                    >
                      <Emblem
                        emblem={faction.emblem}
                        color={faction.color}
                        accent={faction.accent}
                        size={28}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-[var(--ok-text)]">
                          {faction.name}
                        </p>
                        <p className="truncate text-[10px] text-[var(--ok-text-dim)]">
                          {faction.theme} · {faction.roster.length} units
                        </p>
                      </div>
                      <Button
                        className="px-2 py-1 text-[10px]"
                        onClick={() => {
                          setFactionDraft({
                            id: faction.id,
                            name: faction.name,
                            theme: faction.theme,
                            color: faction.color,
                            accent: faction.accent,
                            emblem: faction.emblem,
                            roster: [...faction.roster],
                          });
                          setError(null);
                        }}
                      >
                        Edit
                      </Button>
                      <Button
                        variant="danger"
                        className="px-2 py-1 text-[10px]"
                        onClick={() =>
                          setConfirmDeleteFaction({
                            id: faction.id,
                            name: faction.name,
                          })
                        }
                      >
                        Delete
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>

            <Panel>
              <SectionTitle>Preset Factions</SectionTitle>
              <ul className="mt-3 flex flex-col gap-2">
                {PRESET_FACTIONS.map((faction) => (
                  <li
                    key={faction.id}
                    className="flex items-center gap-2 rounded border border-[var(--ok-border)] bg-black/15 p-2"
                    style={{ borderLeft: `4px solid ${faction.color}` }}
                  >
                    <Emblem
                      emblem={faction.emblem}
                      color={faction.color}
                      accent={faction.accent}
                      size={26}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-[var(--ok-text)]">
                        {faction.name}
                      </p>
                      <p className="text-[10px] text-[var(--ok-text-dim)]">
                        {faction.theme}
                      </p>
                    </div>
                    <Button
                      className="px-2 py-1 text-[10px]"
                      onClick={() => {
                        setFactionDraft(blankFactionDraft(faction));
                        setError(null);
                      }}
                    >
                      Duplicate
                    </Button>
                  </li>
                ))}
              </ul>
            </Panel>
          </div>

          <div className="flex flex-col gap-4">
            <Panel className="sticky top-4">
              <SectionTitle>
                {factionDraft?.id ? "Edit Faction" : "Faction Editor"}
              </SectionTitle>
              {!factionDraft ? (
                <p className="mt-2 text-xs text-[var(--ok-text-dim)]">
                  Select New Faction, Edit, or Duplicate to open the faction
                  form.
                </p>
              ) : (
                <div className="mt-3 flex flex-col gap-3">
                  <div className="flex items-center gap-3">
                    <Emblem
                      emblem={factionDraft.emblem}
                      color={factionDraft.color}
                      accent={factionDraft.accent}
                      size={42}
                    />
                    <div className="flex-1">
                      <Field label="Name" htmlFor="faction-name">
                        <input
                          id="faction-name"
                          className="ok-input"
                          value={factionDraft.name}
                          onChange={(event) =>
                            setFactionDraft({
                              ...factionDraft,
                              name: event.target.value,
                            })
                          }
                        />
                      </Field>
                    </div>
                  </div>
                  <Field label="Theme" htmlFor="faction-theme">
                    <input
                      id="faction-theme"
                      className="ok-input"
                      value={factionDraft.theme}
                      placeholder="e.g. River raiders, indigo"
                      onChange={(event) =>
                        setFactionDraft({
                          ...factionDraft,
                          theme: event.target.value,
                        })
                      }
                    />
                  </Field>
                  <div className="grid grid-cols-2 gap-2">
                    <Field label="Primary color" htmlFor="faction-color">
                      <div className="flex items-center gap-1.5">
                        <input
                          id="faction-color"
                          type="color"
                          value={factionDraft.color}
                          onChange={(event) =>
                            setFactionDraft({
                              ...factionDraft,
                              color: event.target.value,
                            })
                          }
                        />
                        <input
                          className="ok-input"
                          value={factionDraft.color}
                          onChange={(event) =>
                            setFactionDraft({
                              ...factionDraft,
                              color: event.target.value,
                            })
                          }
                        />
                      </div>
                    </Field>
                    <Field label="Accent color" htmlFor="faction-accent">
                      <div className="flex items-center gap-1.5">
                        <input
                          id="faction-accent"
                          type="color"
                          value={factionDraft.accent}
                          onChange={(event) =>
                            setFactionDraft({
                              ...factionDraft,
                              accent: event.target.value,
                            })
                          }
                        />
                        <input
                          className="ok-input"
                          value={factionDraft.accent}
                          onChange={(event) =>
                            setFactionDraft({
                              ...factionDraft,
                              accent: event.target.value,
                            })
                          }
                        />
                      </div>
                    </Field>
                  </div>
                  <Field label="Emblem" htmlFor="faction-emblem">
                    <select
                      id="faction-emblem"
                      className="ok-select"
                      value={factionDraft.emblem}
                      onChange={(event) =>
                        setFactionDraft({
                          ...factionDraft,
                          emblem: event.target.value as EmblemId,
                        })
                      }
                    >
                      {EMBLEMS.map((emblem) => (
                        <option key={emblem.id} value={emblem.id}>
                          {emblem.label}
                        </option>
                      ))}
                    </select>
                  </Field>

                  <div>
                    <p className="ok-label">Roster ({factionDraft.roster.length})</p>
                    <div className="ok-scroll flex max-h-64 flex-col gap-1 overflow-y-auto rounded border border-[var(--ok-border)] bg-black/20 p-2">
                      {allUnits.map((unit) => {
                        const checked = factionDraft.roster.includes(unit.id);
                        return (
                          <label
                            key={unit.id}
                            className={cx(
                              "flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-[11px]",
                              checked && "bg-[rgba(214,169,72,0.12)]",
                            )}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(event) => {
                                setFactionDraft({
                                  ...factionDraft,
                                  roster: event.target.checked
                                    ? [...factionDraft.roster, unit.id]
                                    : factionDraft.roster.filter(
                                        (id) => id !== unit.id,
                                      ),
                                });
                              }}
                            />
                            <UnitModel
                              model={unit.model}
                              color={factionDraft.color}
                              accent={factionDraft.accent}
                              className="h-7 w-7"
                            />
                            <span className="flex-1">{unit.name}</span>
                            <span className="text-[10px] text-[var(--ok-text-dim)]">
                              {unit.cost}g{unit.isCustom ? " · custom" : ""}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  {factionErrors.length > 0 ? (
                    <ul className="flex flex-col gap-0.5 text-[10px] text-[#ffb3a8]">
                      {factionErrors.map((err) => (
                        <li key={err}>• {err}</li>
                      ))}
                    </ul>
                  ) : null}
                  <div className="flex justify-end gap-2">
                    <Button variant="ghost" onClick={() => setFactionDraft(null)}>
                      Cancel
                    </Button>
                    <Button
                      variant="primary"
                      disabled={factionErrors.length > 0}
                      onClick={() => {
                        void saveFactionDraft();
                      }}
                    >
                      Save Faction
                    </Button>
                  </div>
                </div>
              )}
            </Panel>
          </div>
        </div>
      )}

      <Modal
        open={Boolean(confirmDeleteUnit)}
        title="Delete custom unit?"
        onClose={() => setConfirmDeleteUnit(null)}
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmDeleteUnit(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                if (!confirmDeleteUnit) return;
                void deleteCustomUnit(confirmDeleteUnit.id).then((result) => {
                  if (!result.ok) setError(result.error);
                  else {
                    setError(null);
                    setMessage("Custom unit deleted.");
                  }
                  setConfirmDeleteUnit(null);
                });
              }}
            >
              Delete
            </Button>
          </>
        }
      >
        <p className="text-xs leading-5 text-[var(--ok-text-dim)]">
          Deleting a custom unit that is included in a custom faction is blocked.
          Existing matches keep their own snapshots regardless.
        </p>
      </Modal>

      <Modal
        open={Boolean(confirmDeleteFaction)}
        title="Delete custom faction?"
        onClose={() => setConfirmDeleteFaction(null)}
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmDeleteFaction(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                if (!confirmDeleteFaction) return;
                void deleteCustomFaction(confirmDeleteFaction.id).then(() => {
                  setMessage("Custom faction deleted.");
                  setConfirmDeleteFaction(null);
                });
              }}
            >
              Delete
            </Button>
          </>
        }
      >
        <p className="text-xs leading-5 text-[var(--ok-text-dim)]">
          Existing matches and saves hold snapshots, so deleting a custom faction
          never alters an old campaign.
        </p>
      </Modal>
    </div>
  );
}
