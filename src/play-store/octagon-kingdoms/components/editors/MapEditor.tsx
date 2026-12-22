"use client";

import { useMemo, useState } from "react";
import { PRESET_MAPS, cloneMap } from "../../data/maps";
import {
  CITY_TIER_INFO,
  CITY_TIERS,
  effectiveCityIncome,
  effectiveCityTreasury,
} from "../../data/cities";
import { TERRAIN_INFO, TERRAIN_TYPES } from "../../data/terrain";
import { generateRandomMap, validateMap } from "../../engine/maps";
import {
  boardPixelSize,
  cellCenter,
  HEX_RADIUS,
  HEX_WIDTH,
} from "../../engine/hex";
import type {
  CityDef,
  CityTier,
  MapDef,
  TerrainType,
} from "../../engine/types";
import { createPrefixedId, nowMs, randomSeed } from "../../ids";
import { useCustomMaps } from "../../persistence/hooks";
import type { CustomMapRecord } from "../../persistence/db";
import {
  deleteCustomMap,
  saveCustomMap,
} from "../../persistence/repository";
import BoardViewport from "../board/BoardViewport";
import MapSurface from "../board/MapSurface";
import {
  Banner,
  Button,
  Field,
  Modal,
  PageHeader,
  Panel,
  SectionTitle,
  cx,
} from "../ui";
import { CoinIcon } from "../ui/icons";

type EditorTool = "terrain" | "city";

function recordToMap(record: CustomMapRecord): MapDef {
  return {
    id: record.id,
    name: record.name,
    description: record.description,
    width: record.width,
    height: record.height,
    terrain: [...record.terrain],
    cities: record.cities.map((city) => ({
      ...city,
      tier: city.tier ?? "small",
    })),
    isCustom: true,
  };
}

function newBlankMap(): MapDef {
  const width = 10;
  const height = 8;
  return {
    id: createPrefixedId("map"),
    name: "New Map",
    description: "",
    width,
    height,
    terrain: new Array<TerrainType>(width * height).fill("plain"),
    cities: [
      {
        id: "city-1",
        name: "Capital 1",
        x: 1,
        y: 1,
        tier: "capital",
        income: 10,
        treasury: 20,
      },
      {
        id: "city-2",
        name: "Capital 2",
        x: 8,
        y: 6,
        tier: "capital",
        income: 10,
        treasury: 20,
      },
    ],
    isCustom: true,
  };
}

export default function MapEditor() {
  const customMaps = useCustomMaps();
  const [draft, setDraft] = useState<MapDef | null>(null);
  const [undoStack, setUndoStack] = useState<MapDef[]>([]);
  const [redoStack, setRedoStack] = useState<MapDef[]>([]);
  const [tool, setTool] = useState<EditorTool>("terrain");
  const [brush, setBrush] = useState<TerrainType>("plain");
  const [cityTierBrush, setCityTierBrush] = useState<CityTier>("small");
  const [selectedCityId, setSelectedCityId] = useState<string | null>(null);
  const [hoverTile, setHoverTile] = useState<{ x: number; y: number } | null>(
    null,
  );
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedMapId, setSavedMapId] = useState<string | null>(null);

  const validation = useMemo(
    () => (draft ? validateMap(draft) : null),
    [draft],
  );
  const selectedCity =
    draft?.cities.find((city) => city.id === selectedCityId) ?? null;

  const applyMapChange = (next: MapDef) => {
    if (!draft) return;
    setUndoStack((prev) => [...prev.slice(-29), cloneMap(draft)]);
    setRedoStack([]);
    setDraft(next);
    setSavedMapId(null);
  };

  const loadDraft = (next: MapDef) => {
    setDraft(next);
    setUndoStack([]);
    setRedoStack([]);
    setSelectedCityId(null);
    setHoverTile(null);
    setNotice(null);
    setError(null);
    setMessage(null);
    setSavedMapId(null);
  };

  const undo = () => {
    if (!draft || undoStack.length === 0) return;
    const previous = undoStack[undoStack.length - 1];
    setUndoStack((prev) => prev.slice(0, -1));
    setRedoStack((prev) => [...prev, cloneMap(draft)]);
    setDraft(previous);
    setSelectedCityId((current) =>
      previous.cities.some((city) => city.id === current) ? current : null,
    );
  };

  const redo = () => {
    if (!draft || redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((prev) => prev.slice(0, -1));
    setUndoStack((prev) => [...prev, cloneMap(draft)]);
    setDraft(next);
    setSelectedCityId((current) =>
      next.cities.some((city) => city.id === current) ? current : null,
    );
  };

  const updateField = (patch: Partial<MapDef>) => {
    if (!draft) return;
    applyMapChange({ ...draft, ...patch });
  };

  const resizeMap = (nextWidth: number, nextHeight: number) => {
    if (!draft) return;
    const width = Math.max(6, Math.min(20, Math.round(nextWidth || 6)));
    const height = Math.max(6, Math.min(20, Math.round(nextHeight || 6)));
    if (width === draft.width && height === draft.height) return;
    const terrain: TerrainType[] = new Array(width * height).fill("plain");
    for (let y = 0; y < Math.min(height, draft.height); y += 1) {
      for (let x = 0; x < Math.min(width, draft.width); x += 1) {
        terrain[y * width + x] = draft.terrain[y * draft.width + x] ?? "plain";
      }
    }
    const cities = draft.cities.filter(
      (city) => city.x < width && city.y < height,
    );
    applyMapChange({ ...draft, width, height, terrain, cities });
    if (selectedCityId && !cities.some((city) => city.id === selectedCityId)) {
      setSelectedCityId(null);
    }
  };

  const applyTileClick = (x: number, y: number) => {
    if (!draft) return;
    setMessage(null);
    setError(null);
    if (tool === "terrain") {
      const city = draft.cities.find((c) => c.x === x && c.y === y);
      if (brush === "mountain" && city) {
        setNotice(
          `Cannot paint mountain on ${city.name}. Move or remove the city first.`,
        );
        return;
      }
      const index = y * draft.width + x;
      if (draft.terrain[index] === brush) return;
      const terrain = [...draft.terrain];
      terrain[index] = brush;
      applyMapChange({ ...draft, terrain });
      setNotice(null);
      return;
    }
    const existing = draft.cities.find((c) => c.x === x && c.y === y);
    if (existing) {
      setSelectedCityId(existing.id);
      setNotice(null);
      return;
    }
    if (draft.terrain[y * draft.width + x] === "mountain") {
      setNotice("Cities cannot be placed on mountains.");
      return;
    }
    let index = 1;
    while (draft.cities.some((city) => city.id === `city-${index}`)) index += 1;
    let nameIndex = index;
    while (
      draft.cities.some(
        (city) => city.name.toLowerCase() === `city ${nameIndex}`.toLowerCase(),
      )
    ) {
      nameIndex += 1;
    }
    const newCity: CityDef = {
      id: `city-${index}`,
      name: `City ${nameIndex}`,
      x,
      y,
      tier: cityTierBrush,
      income: 10,
      treasury: 20,
    };
    applyMapChange({ ...draft, cities: [...draft.cities, newCity] });
    setSelectedCityId(newCity.id);
    setNotice(null);
  };

  const updateSelectedCity = (patch: Partial<CityDef>) => {
    if (!draft || !selectedCityId) return;
    applyMapChange({
      ...draft,
      cities: draft.cities.map((city) =>
        city.id === selectedCityId ? { ...city, ...patch } : city,
      ),
    });
  };

  const removeSelectedCity = () => {
    if (!draft || !selectedCityId) return;
    applyMapChange({
      ...draft,
      cities: draft.cities.filter((city) => city.id !== selectedCityId),
    });
    setSelectedCityId(null);
  };

  const randomize = () => {
    if (!draft) return;
    const map = generateRandomMap({
      seed: randomSeed(),
      width: draft.width,
      height: draft.height,
      cityCount: Math.max(2, Math.min(12, draft.cities.length)),
      roadDensity: 22,
      highlandDensity: 14,
      mountainDensity: 12,
      id: draft.id,
      name: draft.name,
    });
    const next: MapDef = { ...map, description: draft.description, isCustom: true };
    applyMapChange(next);
    setSelectedCityId(null);
    setNotice("Randomized terrain and cities.");
    setMessage(null);
  };

  const duplicateCurrent = () => {
    if (!draft) return;
    const copy = cloneMap(draft);
    copy.id = createPrefixedId("map");
    copy.name = `${draft.name} Copy`;
    copy.isCustom = true;
    loadDraft(copy);
    setMessage("Duplicated into a new draft. Save it to keep it.");
  };

  const saveDraft = async () => {
    if (!draft || !validation?.valid || saving) return;
    setSaving(true);
    setMessage(null);
    setError(null);
    try {
      const existing = customMaps.find((map) => map.id === draft.id);
      const now = nowMs();
      await saveCustomMap({
        ...draft,
        name: draft.name.trim() || "Custom Map",
        isCustom: true,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      });
      setSavedMapId(draft.id);
      setMessage(`Saved map "${draft.name}".`);
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Could not save the map.",
      );
    } finally {
      setSaving(false);
    }
  };

  const viewSize = draft
    ? boardPixelSize(draft.width, draft.height)
    : { width: 1, height: 1 };
  const viewWidth = viewSize.width;
  const viewHeight = viewSize.height;
  const selectedTile =
    selectedCity !== null
      ? { x: selectedCity.x, y: selectedCity.y }
      : null;

  return (
    <div className="ok-root flex flex-col gap-4">
      <PageHeader
        eyebrow="Cartographer's Table"
        title="World Editor"
        description="Paint terrain, place cities, validate connectivity, and save custom maps. Built-in presets are read-only; duplicate them to edit."
        actions={
          <Button
            variant="primary"
            onClick={() => {
              loadDraft(newBlankMap());
            }}
          >
            New Map
          </Button>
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

      <div className="grid gap-4 lg:grid-cols-[18rem_minmax(0,1fr)]">
        <div className="flex flex-col gap-4">
          <Panel>
            <SectionTitle>My Maps</SectionTitle>
            {customMaps.length === 0 ? (
              <p className="mt-2 text-xs text-[var(--ok-text-dim)]">
                No custom maps yet. Create a new map or duplicate a preset.
              </p>
            ) : (
              <ul className="mt-2 flex flex-col gap-2">
                {customMaps.map((record) => (
                  <li
                    key={record.id}
                    className={cx(
                      "rounded border p-2",
                      draft?.id === record.id
                        ? "border-[var(--ok-gold)] bg-[rgba(214,169,72,0.1)]"
                        : "border-[var(--ok-border)] bg-black/20",
                    )}
                  >
                    <p className="truncate text-xs font-semibold text-[var(--ok-text)]">
                      {record.name}
                    </p>
                    <p className="text-[10px] text-[var(--ok-text-dim)]">
                      {record.width}×{record.height} · {record.cities.length} cities
                    </p>
                    <div className="mt-1.5 flex gap-1.5">
                      <Button
                        className="px-2 py-1 text-[10px]"
                        variant={draft?.id === record.id ? "primary" : "default"}
                        onClick={() => loadDraft(recordToMap(record))}
                      >
                        Edit
                      </Button>
                      <Button
                        variant="danger"
                        className="px-2 py-1 text-[10px]"
                        onClick={() =>
                          setPendingDelete({ id: record.id, name: record.name })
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
            <SectionTitle>Preset Maps</SectionTitle>
            <ul className="mt-2 flex flex-col gap-2">
              {PRESET_MAPS.map((map) => (
                <li
                  key={map.id}
                  className="rounded border border-[var(--ok-border)] bg-black/15 p-2"
                >
                  <p className="truncate text-xs font-semibold text-[var(--ok-text)]">
                    {map.name}
                  </p>
                  <p className="text-[10px] text-[var(--ok-text-dim)]">
                    {map.width}×{map.height} · {map.cities.length} cities
                  </p>
                  <Button
                    className="mt-1.5 px-2 py-1 text-[10px]"
                    onClick={() => {
                      const copy = cloneMap(map);
                      copy.id = createPrefixedId("map");
                      copy.name = `${map.name} Copy`;
                      copy.isCustom = true;
                      loadDraft(copy);
                      setMessage(
                        "Duplicated preset into a new draft. Save it to keep it.",
                      );
                    }}
                  >
                    Duplicate
                  </Button>
                </li>
              ))}
            </ul>
          </Panel>
        </div>

        {!draft ? (
          <Panel className="flex min-h-80 flex-col items-center justify-center gap-3">
            <p className="text-sm text-[var(--ok-text-dim)]">
              Select Edit on a custom map, Duplicate a preset, or create a New
              Map to open the editor.
            </p>
            <Button
              variant="primary"
              onClick={() => {
                loadDraft(newBlankMap());
              }}
            >
              New Map
            </Button>
          </Panel>
        ) : (
          <div className="flex flex-col gap-4">
            <Panel className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <SectionTitle>
                  Editing: {draft.name}
                  {savedMapId === draft.id ? " (saved)" : ""}
                </SectionTitle>
                <div className="flex flex-wrap gap-1.5">
                  <Button onClick={undo} disabled={undoStack.length === 0}>
                    Undo
                  </Button>
                  <Button onClick={redo} disabled={redoStack.length === 0}>
                    Redo
                  </Button>
                  <Button onClick={randomize}>Randomize</Button>
                  <Button onClick={duplicateCurrent}>Duplicate</Button>
                  <Button
                    variant="primary"
                    onClick={() => {
                      void saveDraft();
                    }}
                    disabled={!validation?.valid || saving}
                    title={
                      validation?.valid
                        ? "Save custom map"
                        : "Fix validation errors before saving"
                    }
                  >
                    {saving ? "Saving…" : "Save Map"}
                  </Button>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <Field label="Name" htmlFor="editor-map-name">
                  <input
                    id="editor-map-name"
                    className="ok-input"
                    value={draft.name}
                    onChange={(event) => updateField({ name: event.target.value })}
                  />
                </Field>
                <Field label="Width (6-20)" htmlFor="editor-map-width">
                  <input
                    id="editor-map-width"
                    className="ok-input"
                    type="number"
                    min={6}
                    max={20}
                    value={draft.width}
                    onChange={(event) =>
                      resizeMap(Number(event.target.value), draft.height)
                    }
                  />
                </Field>
                <Field label="Height (6-20)" htmlFor="editor-map-height">
                  <input
                    id="editor-map-height"
                    className="ok-input"
                    type="number"
                    min={6}
                    max={20}
                    value={draft.height}
                    onChange={(event) =>
                      resizeMap(draft.width, Number(event.target.value))
                    }
                  />
                </Field>
                <Field label="Description" htmlFor="editor-map-desc">
                  <input
                    id="editor-map-desc"
                    className="ok-input"
                    value={draft.description}
                    onChange={(event) =>
                      updateField({ description: event.target.value })
                    }
                  />
                </Field>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="ok-label mb-0">Tool:</span>
                <Button
                  variant={tool === "terrain" ? "primary" : "default"}
                  onClick={() => setTool("terrain")}
                >
                  Terrain Brush
                </Button>
                <Button
                  variant={tool === "city" ? "primary" : "default"}
                  onClick={() => setTool("city")}
                >
                  City Tool
                </Button>
                {tool === "terrain" ? (
                  <>
                    <span className="ok-label mb-0 ml-2">Brush:</span>
                    {TERRAIN_TYPES.map((terrain) => (
                      <button
                        key={terrain}
                        type="button"
                        aria-pressed={brush === terrain}
                        onClick={() => setBrush(terrain)}
                        className={cx(
                          "ok-btn px-2 py-1 text-[10px]",
                          brush === terrain && "ok-btn-primary",
                        )}
                      >
                        <span
                          className="inline-block h-3 w-3 rounded-sm border border-black/40"
                          style={{ backgroundColor: TERRAIN_INFO[terrain].color }}
                        />
                        {TERRAIN_INFO[terrain].label}
                      </button>
                    ))}
                  </>
                ) : (
                  <>
                    <span className="ok-label mb-0 ml-2">Place as:</span>
                    {CITY_TIERS.map((tier) => {
                      const info = CITY_TIER_INFO[tier];
                      return (
                        <button
                          key={tier}
                          type="button"
                          aria-pressed={cityTierBrush === tier}
                          onClick={() => setCityTierBrush(tier)}
                          className={cx(
                            "ok-btn px-2 py-1 text-[10px]",
                            cityTierBrush === tier && "ok-btn-primary",
                          )}
                        >
                          <span
                            className="inline-block h-3 w-3 rounded-sm border border-black/40"
                            style={{ backgroundColor: info.accent }}
                          />
                          {info.label}
                        </button>
                      );
                    })}
                    <span className="text-[10px] text-[var(--ok-text-dim)]">
                      Click a passable tile to place a city, or click a city to
                      select it.
                    </span>
                  </>
                )}
              </div>
              {tool === "terrain" ? (
                <p className="text-[10px] text-[var(--ok-text-dim)]">
                  {TERRAIN_INFO[brush].description} Move cost:{" "}
                  {TERRAIN_INFO[brush].moveCost ?? "impassable"}.
                </p>
              ) : null}
              {notice ? (
                <Banner kind="warning">{notice}</Banner>
              ) : null}
            </Panel>

            <BoardViewport
              contentWidth={viewWidth}
              contentHeight={viewHeight}
            >
              <div
                className="relative"
                style={{ width: viewWidth, height: viewHeight }}
              >
                <MapSurface
                  map={draft}
                  selectedTile={selectedTile}
                  hoverTile={hoverTile}
                  showCities
                />
                <div
                  className="absolute left-0 top-0"
                  style={{ width: viewWidth, height: viewHeight }}
                >
                  {Array.from({ length: draft.height }, (_, y) =>
                    Array.from({ length: draft.width }, (_, x) => {
                      const center = cellCenter(x, y);
                      const terrain = draft.terrain[y * draft.width + x] ?? "plain";
                      return (
                        <button
                          key={`editor-cell-${x},${y}`}
                          type="button"
                          className="ok-cell"
                          aria-label={`Tile ${x},${y}, ${TERRAIN_INFO[terrain].label}`}
                          onClick={() => applyTileClick(x, y)}
                          onPointerEnter={() => setHoverTile({ x, y })}
                          onPointerLeave={() => setHoverTile(null)}
                          onFocus={() => setHoverTile({ x, y })}
                          onBlur={() => setHoverTile(null)}
                          style={{
                            left: center.x - HEX_WIDTH / 2,
                            top: center.y - HEX_RADIUS,
                            width: HEX_WIDTH,
                            height: HEX_RADIUS * 2,
                            zIndex: 10,
                          }}
                        />
                      );
                    }),
                  )}
                  {draft.cities.map((city) => {
                    const center = cellCenter(city.x, city.y);
                    const isSelected = city.id === selectedCityId;
                    return (
                      <button
                        key={city.id}
                        type="button"
                        className="ok-token"
                        onClick={(event) => {
                          event.stopPropagation();
                          setSelectedCityId(city.id);
                        }}
                        aria-label={`${city.name} at (${city.x},${city.y}), income ${city.income}, treasury ${city.treasury}`}
                        aria-pressed={isSelected}
                        title={`${city.name} (${CITY_TIER_INFO[city.tier ?? "small"].label}): base income ${city.income}, base treasury ${city.treasury}`}
                        style={{
                          left: center.x - 28,
                          top: center.y - 34,
                          width: 56,
                          height: 18,
                          zIndex: 20,
                          borderRadius: 4,
                        }}
                      >
                        <span
                          className="flex h-full w-full items-center justify-center gap-1 truncate rounded px-1 text-[9px] font-semibold"
                          style={{
                            backgroundColor: "rgba(18,12,8,0.85)",
                            color: "#f4d485",
                            border: `1px solid ${
                              isSelected
                                ? "#f4d485"
                                : CITY_TIER_INFO[city.tier ?? "small"].accent
                            }`,
                          }}
                        >
                          <CoinIcon size={9} />
                          <span className="truncate">{city.name}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </BoardViewport>

            <div className="grid gap-4 xl:grid-cols-2">
              <Panel>
                <SectionTitle>City</SectionTitle>
                {!selectedCity ? (
                  <p className="mt-2 text-xs text-[var(--ok-text-dim)]">
                    Choose the City Tool and click a city to edit its name,
                    income, and treasury. Click an empty tile to place a new
                    city.
                  </p>
                ) : (
                  <div className="mt-3 flex flex-col gap-3">
                    <div className="flex flex-wrap gap-1.5">
                      {CITY_TIERS.map((tier) => {
                        const info = CITY_TIER_INFO[tier];
                        return (
                          <button
                            key={tier}
                            type="button"
                            aria-pressed={(selectedCity.tier ?? "small") === tier}
                            onClick={() =>
                              updateSelectedCity({ tier })
                            }
                            className={cx(
                              "ok-btn px-2 py-1 text-[10px]",
                              (selectedCity.tier ?? "small") === tier &&
                                "ok-btn-primary",
                            )}
                          >
                            {info.label}
                          </button>
                        );
                      })}
                    </div>
                    <p className="rounded border border-[var(--ok-border)] bg-black/20 p-2 text-[10px] leading-4 text-[var(--ok-text-dim)]">
                      {CITY_TIER_INFO[selectedCity.tier ?? "small"].description}{" "}
                      Defense +{CITY_TIER_INFO[selectedCity.tier ?? "small"].defenseBonus}{" "}
                      · effective income{" "}
                      {effectiveCityIncome(
                        selectedCity.income,
                        selectedCity.tier ?? "small",
                      )}{" "}
                      · effective treasury{" "}
                      {effectiveCityTreasury(
                        selectedCity.treasury,
                        selectedCity.tier ?? "small",
                      )}
                    </p>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <Field label="City name" htmlFor="editor-city-name">
                        <input
                          id="editor-city-name"
                          className="ok-input"
                          value={selectedCity.name}
                          onChange={(event) =>
                            updateSelectedCity({ name: event.target.value })
                          }
                        />
                      </Field>
                      <Field label="Position">
                        <p className="rounded border border-[var(--ok-border)] bg-black/20 px-2 py-1.5 text-xs">
                          ({selectedCity.x}, {selectedCity.y})
                        </p>
                      </Field>
                      <Field
                        label="Base income (5-20)"
                        htmlFor="editor-city-income"
                      >
                        <input
                          id="editor-city-income"
                          className="ok-input"
                          type="number"
                          min={5}
                          max={20}
                          value={selectedCity.income}
                          onChange={(event) =>
                            updateSelectedCity({
                              income: Number(event.target.value),
                            })
                          }
                        />
                      </Field>
                      <Field
                        label="Base treasury (0-100)"
                        htmlFor="editor-city-treasury"
                      >
                        <input
                          id="editor-city-treasury"
                          className="ok-input"
                          type="number"
                          min={0}
                          max={100}
                          value={selectedCity.treasury}
                          onChange={(event) =>
                            updateSelectedCity({
                              treasury: Number(event.target.value),
                            })
                          }
                        />
                      </Field>
                    </div>
                    <div className="flex justify-end">
                      <Button variant="danger" onClick={removeSelectedCity}>
                        Remove City
                      </Button>
                    </div>
                  </div>
                )}
              </Panel>

              <Panel>
                <SectionTitle>Validation</SectionTitle>
                {validation && validation.issues.length === 0 ? (
                  <p className="mt-2 text-xs text-[#cfe8c2]">
                    Map is valid. Cities are connected and all values are in
                    range.
                  </p>
                ) : validation && validation.issues.length > 0 ? (
                  <ul className="mt-2 flex flex-col gap-1 text-[11px]">
                    {validation.issues.map((issue, index) => (
                      <li
                        key={`${issue.severity}-${issue.message}-${index}`}
                        className={
                          issue.severity === "error"
                            ? "text-[#ffb3a8]"
                            : "text-[#ffeab8]"
                        }
                      >
                        • {issue.severity === "error" ? "Error: " : "Warning: "}
                        {issue.message}
                      </li>
                    ))}
                  </ul>
                ) : null}
                <p className="mt-2 text-[10px] leading-4 text-[var(--ok-text-dim)]">
                  Save is disabled while validation errors remain. Cities must
                  be on passable tiles and connected to every other city.
                </p>
              </Panel>
            </div>
          </div>
        )}
      </div>

      <Modal
        open={Boolean(pendingDelete)}
        title="Delete custom map?"
        onClose={() => setPendingDelete(null)}
        footer={
          <>
            <Button variant="ghost" onClick={() => setPendingDelete(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                if (!pendingDelete) return;
                void deleteCustomMap(pendingDelete.id).then(() => {
                  if (draft?.id === pendingDelete.id) {
                    setDraft(null);
                    setSelectedCityId(null);
                  }
                  setMessage("Custom map deleted.");
                  setPendingDelete(null);
                });
              }}
            >
              Delete
            </Button>
          </>
        }
      >
        <p className="text-xs leading-5 text-[var(--ok-text-dim)]">
          Existing saves and replays snapshot the map, so deleting{" "}
          {pendingDelete?.name ?? "this map"} does not affect old campaigns.
        </p>
      </Modal>
    </div>
  );
}
