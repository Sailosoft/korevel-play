"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import {
  useCompletedMatches,
  useCustomFactions,
  useCustomMaps,
  useCustomUnits,
  useInProgressMatches,
  useSaves,
} from "../../persistence/hooks";
import { Emblem } from "../ui/icons";
import {
  CoinIcon,
  CrownIcon,
  HammerIcon,
  ShieldIcon,
  SwordsIcon,
} from "../ui/icons";

interface ActionCard {
  href: string;
  title: string;
  description: string;
  primary?: boolean;
  icon: ReactNode;
}

const ACTIONS: ActionCard[] = [
  {
    href: "/play-store/octagon-kingdoms/new",
    title: "New Game",
    description:
      "Set up a skirmish for 2-6 factions on a preset, generated, or custom map.",
    primary: true,
    icon: <SwordsIcon size={22} />,
  },
  {
    href: "/play-store/octagon-kingdoms/world-editor",
    title: "World Editor",
    description:
      "Paint terrain, place cities, validate connectivity, and save custom maps.",
    icon: <HammerIcon size={20} active />,
  },
  {
    href: "/play-store/octagon-kingdoms/factions",
    title: "Factions Editor",
    description:
      "Create custom units with 10 visual models and build custom faction rosters.",
    icon: <ShieldIcon size={20} />,
  },
  {
    href: "/play-store/octagon-kingdoms/saved",
    title: "Saved Games",
    description:
      "Resume autosaves, load manual saves into a forked match, or delete old saves.",
    icon: <CoinIcon size={20} />,
  },
  {
    href: "/play-store/octagon-kingdoms/replays",
    title: "Replays",
    description:
      "Watch completed campaigns step by step with dice rolls and battle logs.",
    icon: <CrownIcon size={20} />,
  },
];

export default function Hub() {
  const customUnits = useCustomUnits();
  const customFactions = useCustomFactions();
  const customMaps = useCustomMaps();
  const saves = useSaves();
  const inProgress = useInProgressMatches();
  const completed = useCompletedMatches();

  const latestMatch = inProgress[0] ?? null;
  const latestSave = latestMatch
    ? saves.find(
        (save) => save.matchId === latestMatch.id && save.kind === "autosave",
      )
    : null;
  const manualSaveCount = saves.filter((save) => save.kind === "manual").length;
  const autosaveCount = saves.filter((save) => save.kind === "autosave").length;

  return (
    <div className="ok-root flex flex-col gap-6">
      <section className="ok-hub-hero">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <div className="max-w-2xl">
            <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.3em] text-[var(--ok-gold)]">
              <span className="text-[var(--ok-gold-dim)]">◆</span>
              Korevel Play · Medieval Conquest
              <span className="text-[var(--ok-gold-dim)]">◆</span>
            </p>
            <h1 className="ok-title mt-2 text-4xl font-bold sm:text-5xl">
              Octagon Kingdoms
            </h1>
            <p className="mt-3 text-sm leading-6 text-[var(--ok-text-dim)] sm:text-base">
              Command ten medieval unit models across six factions on a
              hexagonal realm. March across the honeycomb in six directions,
              manage each city&apos;s treasury, recruit garrisons, dispatch
              caravans, and fight for the crown.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <span className="ok-chip">2–6 Factions</span>
              <span className="ok-chip">Hex-Grid Movement</span>
              <span className="ok-chip">Per-City Treasuries</span>
              <span className="ok-chip">Caravans &amp; Plunder</span>
              <span className="ok-chip">Map &amp; Faction Editors</span>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="ok-hero-medallion">
              <Emblem
                emblem="crown"
                color="#7c211a"
                accent="#f6dc95"
                size={56}
              />
            </div>
            <div className="hidden text-[10px] uppercase tracking-[0.22em] text-[var(--ok-text-dim)] md:block">
              <p className="text-[var(--ok-gold-bright)]">Three Victories</p>
              <p className="mt-1">Annihilation</p>
              <p>City Target</p>
              <p>Priority City</p>
            </div>
          </div>
        </div>
      </section>

      {latestMatch ? (
        <section className="ok-parchment p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0">
              <h2 className="ok-section-title">Quick Resume</h2>
              <p className="mt-2 text-lg font-bold text-[#3a2510]">
                {latestMatch.name}
              </p>
              <p className="text-xs text-[#4c3824]">
                {latestMatch.initialState.setup.map.name} ·{" "}
                {latestMatch.initialState.setup.victory.mode.replace("-", " ")}
                {latestSave
                  ? ` · Round ${latestSave.metadata.round} · ${latestSave.metadata.activeFactionName ?? "—"}`
                  : ""}
              </p>
              {latestSave ? (
                <p className="mt-1 text-[10px] text-[#5c452d]">
                  {latestSave.metadata.controllerSummary}
                </p>
              ) : null}
            </div>
            <Link
              href={`/play-store/octagon-kingdoms/play?match=${encodeURIComponent(latestMatch.id)}`}
              className="ok-btn ok-btn-primary shrink-0"
            >
              Resume Campaign →
            </Link>
          </div>
        </section>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {ACTIONS.map((action) => (
          <Link
            key={action.href}
            href={action.href}
            className={`ok-panel ok-card-link group flex flex-col gap-3 p-4 ${
              action.primary ? "border-[var(--ok-gold-dim)]" : ""
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div
                className="ok-hero-medallion"
                style={{ width: 44, height: 44 }}
              >
                <span className="text-[var(--ok-gold-bright)]">
                  {action.icon}
                </span>
              </div>
              <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--ok-gold-dim)]">
                {action.primary ? "War Table" : "Library"}
              </span>
            </div>
            <div>
              <h2 className="ok-heading text-lg font-bold">{action.title}</h2>
              <p className="mt-1 text-xs leading-5 text-[var(--ok-text-dim)]">
                {action.description}
              </p>
            </div>
            <span className="mt-auto inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--ok-gold)] transition group-hover:translate-x-0.5 group-hover:text-[var(--ok-gold-bright)]">
              {action.primary ? "Begin Here" : "Enter"} <span>→</span>
            </span>
          </Link>
        ))}
      </div>

      <section className="ok-panel p-4">
        <h2 className="ok-section-title">Library Counts</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <div className="ok-stat-plaque p-3">
            <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--ok-text-dim)]">
              <CoinIcon size={12} /> In-Progress
            </p>
            <p className="mt-1 text-2xl font-bold text-[var(--ok-gold-bright)]">
              {inProgress.length}
            </p>
            <p className="text-[10px] text-[var(--ok-text-dim)]">
              {autosaveCount} autosave{autosaveCount === 1 ? "" : "s"}
            </p>
          </div>
          <div className="ok-stat-plaque p-3">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--ok-text-dim)]">
              Manual Saves
            </p>
            <p className="mt-1 text-2xl font-bold text-[var(--ok-gold-bright)]">
              {manualSaveCount}
            </p>
            <p className="text-[10px] text-[var(--ok-text-dim)]">
              Fork cleanly when loaded
            </p>
          </div>
          <div className="ok-stat-plaque p-3">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--ok-text-dim)]">
              Completed Matches
            </p>
            <p className="mt-1 text-2xl font-bold text-[var(--ok-gold-bright)]">
              {completed.length}
            </p>
            <p className="text-[10px] text-[var(--ok-text-dim)]">
              Replay library
            </p>
          </div>
          <div className="ok-stat-plaque p-3">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--ok-text-dim)]">
              Custom Units
            </p>
            <p className="mt-1 text-2xl font-bold text-[var(--ok-gold-bright)]">
              {customUnits.length}
            </p>
            <p className="text-[10px] text-[var(--ok-text-dim)]">
              {customFactions.length} faction
              {customFactions.length === 1 ? "" : "s"}
            </p>
          </div>
          <div className="ok-stat-plaque p-3">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--ok-text-dim)]">
              Custom Maps
            </p>
            <p className="mt-1 text-2xl font-bold text-[var(--ok-gold-bright)]">
              {customMaps.length}
            </p>
            <p className="text-[10px] text-[var(--ok-text-dim)]">
              Editable in World Editor
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
