"use client";

import { useMemo } from "react";
import { PRESET_MAPS } from "../../data/maps";
import type { MapIssue, RandomMapOptions } from "../../engine/maps";
import { RANDOM_MAP_LIMITS } from "../../engine/maps";
import { boardPixelSize } from "../../engine/hex";
import type { MapDef } from "../../engine/types";
import MapSurface from "../board/MapSurface";
import { Button, Field, Tabs } from "../ui";

export type MapSource = "presets" | "generated" | "custom";

export interface MapPickerProps {
  source: MapSource;
  onSourceChange: (source: MapSource) => void;
  presetId: string;
  onPresetChange: (id: string) => void;
  customMapId: string;
  onCustomMapChange: (id: string) => void;
  customMaps: Array<{ id: string; name: string; width: number; height: number; cities: Array<unknown> }>;
  generatedOptions: RandomMapOptions;
  onGeneratedChange: (options: RandomMapOptions) => void;
  onReroll: () => void;
  selectedMap: MapDef | null;
  issues: MapIssue[];
}

export default function MapPicker({
  source,
  onSourceChange,
  presetId,
  onPresetChange,
  customMapId,
  onCustomMapChange,
  customMaps,
  generatedOptions,
  onGeneratedChange,
  onReroll,
  selectedMap,
  issues,
}: MapPickerProps) {
  const previewSize = selectedMap
    ? boardPixelSize(selectedMap.width, selectedMap.height)
    : { width: 1, height: 1 };
  const viewWidth = previewSize.width;
  const viewHeight = previewSize.height;
  const update = (patch: Partial<RandomMapOptions>) => {
    onGeneratedChange({ ...generatedOptions, ...patch });
  };

  const selectOptions = useMemo(
    () =>
      PRESET_MAPS.map((map) => ({
        id: map.id,
        label: `${map.name} (${map.width}×${map.height}, ${map.cities.length} cities)`,
      })),
    [],
  );

  return (
    <section className="flex flex-col gap-3">
      <Tabs
        label="Map source"
        value={source}
        onChange={onSourceChange}
        tabs={[
          { id: "presets", label: "Presets" },
          { id: "generated", label: "Generated" },
          { id: "custom", label: "My Maps" },
        ]}
      />

      {source === "presets" ? (
        <Field label="Preset map" htmlFor="preset-map">
          <select
            id="preset-map"
            className="ok-select"
            value={presetId}
            onChange={(event) => onPresetChange(event.target.value)}
          >
            {selectOptions.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
              </option>
            ))}
          </select>
        </Field>
      ) : null}

      {source === "custom" ? (
        customMaps.length === 0 ? (
          <p className="text-xs text-[var(--ok-text-dim)]">
            No custom maps yet. Create one in the World Editor, then return here
            to play on it.
          </p>
        ) : (
          <Field label="Custom map" htmlFor="custom-map">
            <select
              id="custom-map"
              className="ok-select"
              value={customMapId}
              onChange={(event) => onCustomMapChange(event.target.value)}
            >
              {customMaps.map((map) => (
                <option key={map.id} value={map.id}>
                  {map.name} ({map.width}×{map.height}, {map.cities.length} cities)
                </option>
              ))}
            </select>
          </Field>
        )
      ) : null}

      {source === "generated" ? (
        <div className="flex flex-col gap-3 rounded border border-[var(--ok-border)] bg-black/20 p-3">
          <div className="flex flex-wrap items-end gap-2">
            <Field label="Seed" htmlFor="generated-seed">
              <input
                id="generated-seed"
                className="ok-input w-40"
                type="number"
                value={generatedOptions.seed}
                onChange={(event) =>
                  update({ seed: Number(event.target.value) >>> 0 })
                }
              />
            </Field>
            <Button onClick={onReroll}>Reroll seed</Button>
            <Field label="Map name" htmlFor="generated-name">
              <input
                id="generated-name"
                className="ok-input w-48"
                value={generatedOptions.name ?? ""}
                placeholder="Generated Realm"
                onChange={(event) => update({ name: event.target.value })}
              />
            </Field>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-[11px]">
              <span className="ok-label">
                Width: {generatedOptions.width}
              </span>
              <input
                className="w-full"
                type="range"
                min={RANDOM_MAP_LIMITS.width.min}
                max={RANDOM_MAP_LIMITS.width.max}
                value={generatedOptions.width}
                onChange={(event) => update({ width: Number(event.target.value) })}
              />
            </label>
            <label className="text-[11px]">
              <span className="ok-label">
                Height: {generatedOptions.height}
              </span>
              <input
                className="w-full"
                type="range"
                min={RANDOM_MAP_LIMITS.height.min}
                max={RANDOM_MAP_LIMITS.height.max}
                value={generatedOptions.height}
                onChange={(event) => update({ height: Number(event.target.value) })}
              />
            </label>
            <label className="text-[11px]">
              <span className="ok-label">
                Cities: {generatedOptions.cityCount}
              </span>
              <input
                className="w-full"
                type="range"
                min={RANDOM_MAP_LIMITS.cityCount.min}
                max={RANDOM_MAP_LIMITS.cityCount.max}
                value={generatedOptions.cityCount}
                onChange={(event) =>
                  update({ cityCount: Number(event.target.value) })
                }
              />
            </label>
            <label className="text-[11px]">
              <span className="ok-label">
                Road density: {generatedOptions.roadDensity}%
              </span>
              <input
                className="w-full"
                type="range"
                min={0}
                max={RANDOM_MAP_LIMITS.density.max}
                value={generatedOptions.roadDensity}
                onChange={(event) =>
                  update({ roadDensity: Number(event.target.value) })
                }
              />
            </label>
            <label className="text-[11px]">
              <span className="ok-label">
                Highland density: {generatedOptions.highlandDensity}%
              </span>
              <input
                className="w-full"
                type="range"
                min={0}
                max={RANDOM_MAP_LIMITS.density.max}
                value={generatedOptions.highlandDensity}
                onChange={(event) =>
                  update({ highlandDensity: Number(event.target.value) })
                }
              />
            </label>
            <label className="text-[11px]">
              <span className="ok-label">
                Mountain density: {generatedOptions.mountainDensity}%
              </span>
              <input
                className="w-full"
                type="range"
                min={0}
                max={RANDOM_MAP_LIMITS.density.max}
                value={generatedOptions.mountainDensity}
                onChange={(event) =>
                  update({ mountainDensity: Number(event.target.value) })
                }
              />
            </label>
          </div>
        </div>
      ) : null}

      <div
        className="ok-panel relative flex w-full items-center justify-center overflow-hidden p-1"
        style={{
          aspectRatio: `${Math.max(1, viewWidth)} / ${Math.max(1, viewHeight)}`,
          maxHeight: 360,
        }}
      >
        {selectedMap ? (
          <MapSurface map={selectedMap} responsive showCities />
        ) : (
          <p className="p-6 text-xs text-[var(--ok-text-dim)]">
            Select a map to preview it.
          </p>
        )}
      </div>

      {selectedMap ? (
        <div className="text-[11px] text-[var(--ok-text-dim)]">
          <p className="font-semibold text-[var(--ok-text)]">
            {selectedMap.name} · {selectedMap.width}×{selectedMap.height} ·{" "}
            {selectedMap.cities.length} cities
          </p>
          <p className="mt-1 leading-4">{selectedMap.description}</p>
        </div>
      ) : null}

      {issues.length > 0 ? (
        <ul className="flex flex-col gap-0.5 text-[11px]">
          {issues.map((issue) => (
            <li
              key={`${issue.severity}-${issue.message}`}
              className={
                issue.severity === "error" ? "text-[#ffb3a8]" : "text-[#ffeab8]"
              }
            >
              • {issue.message}
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
