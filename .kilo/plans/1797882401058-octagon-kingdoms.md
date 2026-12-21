# Octagon Kingdoms — 2D medieval octagon conquest

## Outcome

Add a new catalog game, working title **Octagon Kingdoms** (`octagon-kingdoms`), that is a complete local 2D turn-based conquest game:

- Octagon-cell maps with terrain, cities, roads, high ground, and steep mountains.
- Per-city treasuries, recruitment, healing, and caravan gold transfers with interception.
- Ten 2D medieval unit models, six preset factions, and custom factions/units.
- Preset, randomly generated, and custom maps with a full world editor.
- Skirmish setup for 2-6 factions with human/AI controllers and teams/allies.
- Three victory modes: Annihilation, City Target, and Priority City.
- A deterministic AI that uses pathfinding, combat-odds evaluation, city objectives, and caravans.
- Dexie/IndexedDB persistence for custom content, in-progress and manual saves, completed match records, and deterministic replays.
- A hub with New Game, World Editor, Factions Editor, Saved Games, and Replays.

Repository convention (strict): **all game logic lives under `src/play-store/octagon-kingdoms/`** — engine, data, AI, state, UI, board rendering, editors, persistence, and scoped styles. Files under `src/app/play-store/` are **routing only**: thin Next.js route wrappers that declare metadata/route params and return the matching screen component exported from `@/play-store/octagon-kingdoms`. They must not contain game rules, state, Dexie access, board/UI markup, styles, or helper logic. Register the app in `src/play-store/registry.ts`.

## Constraints

- 2D only: SVG/DOM board, no Three.js.
- Pure deterministic engine: no React, DOM, `Math.random`, `Date`, `Map`/`Set`, or class instances in serializable state. All randomness updates a serialized `rngState`.
- Every state change goes through a validated command reducer so saves, AI, and replays use identical rules.
- Browser-only persistence. Dexie imports must never enter the server module graph: use a `"use client"` wrapper with `dynamic(() => import(...), { ssr: false })`, following the existing client-only pattern.
- Add `dexie` and `dexie-react-hooks` to `package.json` using `bun add`; no other runtime dependencies.
- Follow `AGENTS.md` and read the relevant Next 16 docs under `node_modules/next/dist/docs/` before writing route code.
- Do not change `hero-arena`; shared changes are limited to `registry.ts`, `package.json`, and any minimal scoped styles.

## Locked design decisions

### Grid and terrain

- A map is a `width × height` grid of **octagon cells** (`x`, `y`), max 20×20, min 6×6.
- Render the 4.8.8 truncated-square tiling: regular octagons at cell centers with small decorative squares in the corner gaps. Corner squares are **not playable**.
- Logical adjacency is orthogonal only: north, east, south, west. Range and distances are Manhattan distances. No diagonal movement.
- No line-of-sight rules; terrain blocks movement only.
- Terrain table:

| Terrain | Move cost | Combat / effects |
| --- | --- | --- |
| Plain | 2 | None |
| Road | 1 | None; roads only affect movement |
| Highland | 3 | Defender gets +1 defense multiplier; ranged attacker standing on highland gets +1 attack multiplier |
| Mountain | Impassable | Blocks movement; no unit or city can occupy it |
| City overlay | Base terrain cost | Defender gets +1 defense multiplier; heals friendly units at turn start; capture objective; per-city economy |

- Cities are an overlay on a passable terrain cell, not a terrain type. A city on highland can therefore grant both bonuses. Cities cannot be placed on mountains.
- City capture, healing, and defense bonuses use "friendly city" = owned by the unit's faction or an allied faction. Only the city owner may recruit or dispatch caravans.
- One combat unit per tile. Friendly combat units may be passed through during movement but not ended on. Hostile units, hostile caravans, and mountains block movement. Hostile/neutral empty cities can be entered to capture (terminal move). See movement below.

### Units and combat

- Built-in roster of 10 models. `life` is always 2-5, common value 3.

| # | Model | Atk | Def | Life | Speed | Range | Traits | Cost |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | ---: |
| 1 | Levy | 2 | 1 | 3 | 4 | 1 | — | 8 |
| 2 | Spearman | 2 | 2 | 3 | 3 | 1 | — | 12 |
| 3 | Swordsman | 3 | 2 | 3 | 3 | 1 | — | 16 |
| 4 | Pikeman | 3 | 3 | 3 | 2 | 1 | — | 20 |
| 5 | Archer | 3 | 1 | 2 | 3 | 2 | ranged | 16 |
| 6 | Crossbowman | 4 | 1 | 2 | 2 | 2 | ranged | 20 |
| 7 | Light Cavalry | 3 | 2 | 3 | 6 | 1 | cavalry | 22 |
| 8 | Knight | 4 | 3 | 4 | 5 | 1 | cavalry | 32 |
| 9 | Trebuchet | 5 | 1 | 2 | 2 | 3 | ranged, siege | 36 |
| 10 | Foot Guard | 4 | 4 | 5 | 3 | 1 | — | 40 |

- Traits: `ranged` applies when range > 1; `cavalry` and `siege` are explicit flags. Custom units use model 1-10, Atk/Def 1-6, Life 2-5, Speed 2-6, Range 1-3, cost 1-99.
- Trait effects:
  - Ranged on highland: +1 attack multiplier.
  - Siege attacking a target on a city tile: +1 attack multiplier.
  - Cavalry attacking a target on highland or a city tile: -1 attack multiplier.
- Effective multipliers (minimum 1, computed from attacker and target positions before rolling):

```
attackMult = max(1, atk
  + (range > 1 && attacker on highland ? 1 : 0)
  + (siege && target on city ? 1 : 0)
  - (cavalry && (target on highland || target on city) ? 1 : 0))

defenseMult = max(1, def
  + (defender on highland ? 1 : 0)
  + (defender on city ? 1 : 0))
```

- Attack resolution: attacker rolls d6 × `attackMult`, defender rolls d6 × `defenseMult`.
  - Attacker total higher: defender loses 1 life.
  - Defender total higher: attacker loses 1 life.
  - Tie: both lose 1 life.
  - No retaliation, no extra damage, no partial damage. Remove units/caravans at 0 life.
- An attack does not capture a city or move the attacker. A city changes hands only when a combat unit enters an empty (of combat units) enemy or neutral city tile.
- Attack is legal if the target is an enemy unit/caravan within `range` Manhattan distance and the attacker has not acted. No line of sight.
- Turn actions:
  - Move once up to `speed` movement points; capture on entering a capturable city and end the unit's actions. `hasMoved = true`.
  - Attack before or after moving, once per turn; sets both `hasMoved` and `hasActed`.
  - `wait` ends the unit for the turn.
  - A newly recruited unit starts with both flags true and cannot act until its owner's next turn.
- Turn start for the active faction: collect each owned city's income into that city's treasury, heal +1 life to each friendly unit standing in a friendly city (own or allied), reset city `productionUsed`, and reset its units' flags. Caravans do not heal.
- Turn end: advance that faction's caravans, then pass to the next living faction in the turn order; increment the round when wrapping. Eliminated factions are skipped.
- Turn order is computed at setup. In team games, alternate teams as evenly as possible; otherwise use setup slot order. Display the order in setup.

### Per-city economy and caravans

User-selected economy: **every city owns a separate treasury**.

- Each map city defines `income` (default 10, allowed 5-20) and initial `treasury` (default 20, allowed 0-100). Neutral cities keep their own treasury until captured.
- At the start of a faction's turn, each owned city adds its income to its own treasury. There is no shared faction gold.
- A city's production can be used **once per turn**, for either recruiting one unit or dispatching one caravan. `productionUsed` resets at the owner's turn start.
- Recruiting: owner only, `productionUsed === false`, no combat unit on the city tile (caravans do not block), roster unit affordable from **that city's treasury**. Deduct the cost, spawn the unit on the city tile with both action flags true, and mark production used.
- Capturing a city keeps its existing treasury in place under the new owner, marks production used, and turns the capturing unit's remaining turn off. Income starts on the new owner's next turn. A city can only be captured after any garrison unit and hostile caravan on it are removed.
- Caravan entity: `{ id, factionId, originCityId, destinationCityId, x, y, cargo, life: 2, maxLife: 2 }`. Base defense is 1, speed is 4, no attack, cannot capture or recruit. Uses the same highland/city defense bonuses as a unit.
- Dispatch command: source city owned by faction, production unused, destination is another owned city, `1 <= amount <= source treasury`, and a route currently exists. Deduct the amount from the source immediately, create the caravan on the source city tile, and mark production used. A route preview and estimated turns are shown before confirming.
- Caravans are a non-blocking friendly marker layer: they may share tiles with friendly units, cities, and other friendly caravans. Hostile units/caravans block enemy movement; enemy units may attack caravans but cannot move onto their tile. Render stacked caravans as one badge with a list in the sidebar.
- At the end of the owner's turn, each own caravan (stable id order) recomputes a route and advances up to 4 movement points:
  - Route cost uses terrain move costs. Mountains, enemy units, enemy caravans, and cities not owned by the caravan's faction are blocked. Friendly units/cities/caravans and empty capturable cities are not used as shortcuts; only own cities are traversable.
  - On reaching the destination tile while the destination is still owned, credit `cargo` to that city's treasury and remove the caravan.
  - If the destination is no longer owned, retarget the nearest owned city (by path cost; tie-break by city id). If none exists, remove the caravan and its cargo.
  - If the route is temporarily blocked, the caravan waits on its current tile and retains its cargo.
- Interception: any enemy combat unit in attack range can attack a caravan through the normal attack command. Resolve with the same d6 × multiplier rules:
  - If the caravan is destroyed, its cargo is plundered into the attacking faction's nearest owned city (path cost, then city id). If the attacker owns no city, the cargo is lost. This happens even on a tie that destroys both.
  - If the caravan survives, it keeps its cargo. It never heals.
- Log all dispatches, deliveries, waiting/reroutes, interceptions, and plunder amounts. "When possible" interception means any in-range enemy unit can attack it on its turn; the AI actively prioritizes killable caravans with valuable cargo.

### Factions, setup, and teams

Six read-only preset factions, each with a distinct color and roster (presets can be duplicated for editing):

| Faction | Theme | Roster |
| --- | --- | --- |
| Crown of Alden | Balanced royal blue | Levy, Spearman, Swordsman, Archer, Knight, Trebuchet |
| Highland Clans | Highland defense, moss green | Spearman, Pikeman, Archer, Foot Guard, Light Cavalry |
| Iron Legion | Heavy infantry, crimson | Swordsman, Pikeman, Crossbowman, Foot Guard, Trebuchet |
| Free Cities | Mercantile/ranged, teal | Levy, Spearman, Crossbowman, Light Cavalry, Knight |
| Steppe Horde | Mobility, ochre | Levy, Archer, Light Cavalry, Knight, Swordsman |
| Ashwood Wardens | Skirmishers, violet | Spearman, Archer, Crossbowman, Light Cavalry, Foot Guard |

- Skirmish setup: 2-6 slots. Each slot selects a preset or custom faction, a starting city (distinct per slot), controller (`Human` or `AI`), and team assignment. Team modes must leave at least two teams; at least one slot must be Human.
- Starting cities are assigned by default using farthest-point spacing. Each faction starts with one free unit: the cheapest unit in its roster, placed on its starting city. Starting city is the faction's capital.
- Default teams are solo (every faction for itself). Players may group factions into shared teams; allies cannot attack each other, share victory, and their units/cities count as friendly for movement, healing, and city defense.
- Human hotseat is supported by assigning Human to multiple slots. No hidden information, so no pass-device screen is required.

### Victory modes

Evaluated after every command and at end of turn; keep `status`, `winnerTeamId`, and `eliminated` flags in state.

- **Annihilation**: a faction is eliminated when it owns no cities and has no living combat units; remove its caravans. A faction with only units (no cities) is still alive and can capture a city. Last team with any non-eliminated faction wins.
- **City Target**: setup chooses an integer target city count, default majority `floor(totalCities / 2) + 1`. It must be at least 2 and greater than the largest team's starting city count. First team whose living factions own at least that many cities immediately wins.
- **Priority City**: every faction's starting city is its priority city/capital. If another faction captures it, that faction is immediately eliminated: remove all its units and caravans, and set all its other cities to neutral (treasuries stay in those cities, production used). In all modes, losing all cities and combat units also eliminates a faction. Last team with a living faction wins.
- If no team remains alive, record a draw. Starting must require at least two teams.

## Architecture

### File map

```
src/play-store/octagon-kingdoms/
  meta.ts
  index.tsx                       # "use client" entry; exports OctagonKingdomsRoute({ screen, id })
  GameShell.tsx                   # screen switch, breadcrumbs, page chrome, Dexie graph
  data/
    terrain.ts                    # terrain table + labels
    units.ts                      # 10 built-in unit defs + model metadata
    factions.ts                   # 6 preset factions + emblem/color data
    maps.ts                       # 3 handcrafted preset maps
  engine/
    types.ts                      # defs, setup snapshot, state, commands, events, summaries
    rng.ts                        # pure mulberry32-style state stepper; nextDie
    octagon.ts                    # cell centers, vertices, neighbors, range, geometry
    maps.ts                       # map validation + deterministic random generator
    combat.ts                     # multipliers, dice distribution, attack resolution
    movement.ts                   # Dijkstra reachability, paths, terrain costs
    caravans.ts                   # route finding, dispatch, advance, reroute, plunder target
    rules.ts                      # createGame, beginTurn, applyCommand, capture, recruit, victory
    ai.ts                         # nextAiCommand + heuristics
    codec.ts                      # snapshot validation, version checks, JSON-safe encoding
    *.test.ts                     # unit tests colocated with engine
  persistence/
    db.ts                         # Dexie schema
    repository.ts                 # CRUD, autosave, match/save lifecycle, custom content
    hooks.ts                      # useLiveQuery wrappers (client only)
  components/
    ui/                           # Button, Panel, Tabs, Modal, Field, Banner, icons
    board/                        # Board, MapSurface, BoardViewport, CityBadge, UnitToken,
                                  # UnitModel (10 SVGs), CaravanToken, highlights
    game/                         # GameView, UnitPanel, CityPanel, AttackPreview, CaravanPanel,
                                  # TurnBanner, BattleLog, GameOverOverlay
    setup/                        # SkirmishSetup, MapPicker, FactionSlotEditor
    editors/                      # MapEditor, FactionUnitEditor, UnitModelPicker
    library/                      # SavedGames, MatchHistory, ReplayViewer, Hub
  state/
    useGameSession.ts             # reducer dispatch, autosave, AI step timer, load/resume

src/app/play-store/octagon-kingdoms/   # routing only
  page.tsx                        # metadata + <OctagonKingdomsRoute screen="hub" />
  new/page.tsx                    # metadata + <OctagonKingdomsRoute screen="new" />
  play/page.tsx                   # metadata + screen="play"; forwards search param match
  world-editor/page.tsx           # metadata + screen="world-editor"
  factions/page.tsx               # metadata + screen="factions"
  saved/page.tsx                  # metadata + screen="saved"
  replays/page.tsx                # metadata + screen="replays"
  replays/[id]/page.tsx           # metadata + screen="replay"; awaits params and forwards id
```

No component, hook, reducer, Dexie call, style, or game constant may be declared under `src/app/play-store/octagon-kingdoms/`; those route files only wire URLs/params/metadata to `OctagonKingdomsRoute`.

### State and command contract

- `GameState` contains the immutable setup snapshot (map, resolved unit/faction definitions, slots, teams, mode config) plus mutable state: round, active faction, turn order, faction records (`eliminated`, `teamId`), units, cities, caravans, `rngState`, capped log, stats, status/winner, and deterministic id counters. Everything must survive structured clone.
- `GameCommand` union:
  - `move { factionId, unitId, to }`
  - `attack { factionId, attackerId, target: { kind: "unit", id } | { kind: "caravan", id } }`
  - `wait { factionId, unitId }`
  - `recruit { factionId, cityId, unitDefId }`
  - `dispatchCaravan { factionId, fromCityId, toCityId, amount }`
  - `endTurn { factionId }`
- `applyCommand(state, command)` is pure and returns `{ ok: true, state, events }` or `{ ok: false, error }`. Validate phase, active faction, ownership, range, path, funds, production flag, team relations, and ids. Never mutate input.
- Expose pure selectors for UI: `getReachableTiles`, `getPath`, `getAttackPreview` (including 36-roll win/tie/loss probabilities and modifier breakdown), `getCaravanRoute`, `getLegalRecruitOptions`, and `getCitySummary`.
- Combat roll pairs are drawn from the serialized RNG, updating `state.rngState`. Provide pure helpers taking explicit rolls for tests and distribution previews. No `Math.random` anywhere in `engine/`.
- Commands are recorded in order by the session layer. AI runs through the same command API; replay applies recorded commands rather than re-running AI.

### AI (`engine/ai.ts`)

- `nextAiCommand(state, factionId): GameCommand | null` chooses exactly one command using the current state. The UI calls it repeatedly with a short delay, re-evaluating after each result, so random combat outcomes are respected. Always returns `endTurn` when no useful action remains, and the session enforces a command cap per turn as a safety net.
- Distance fields: Dijkstra from each city (terrain costs) gives deterministic reachability and travel-turn estimates. Priority City mode adds own-capital defense threat checks and enemy-capital attack values; other modes value nearest/weakest cities by distance minus garrison strength plus income/treasury reward.
- Unit phase: consider reachable tiles and attack targets. Score attacks with exact win/tie/loss probabilities, target remaining life/cost, own remaining life/cost, and kill bonuses. Attack when expected value is positive and the risk is acceptable; prefer "nearest beatable" targets with high win probability. Do not make clearly suicidal attacks when repositioning or waiting is available. Prefer moving onto a capturable city when it is safe/valuable. Otherwise move toward the best objective along the distance field.
- City phase: use only local city treasuries. Recruit when the city tile is empty, production is available, and a roster unit is affordable; threatened cities prioritize immediate defenders, otherwise save toward a desired unit. Dispatch a caravan from a safe, surplus city to a needy/forward city only when a route exists and no enemy is close enough to likely intercept. Newly recruited units are spent and cannot be ordered this turn.
- Interception: enemy caravans in range with cargo worth taking and a positive kill chance are high-priority targets, especially if interception does not expose the capital. Plunder value goes to the nearest own city.
- Avoid infinite loops by ignoring done units, using city production flags, ordering idle units to `wait`, and always finishing with `endTurn`.

### Random maps and validation

- Random generator inputs: seed, width/height, city count, road density, highland density, mountain density. Same seed + inputs always produce the same map. Algorithm:
  1. Fill plains; place cities with seeded farthest-point spacing away from edges.
  2. Generate 1-2 mountain ridge random walks with gaps/passes; scatter highland blobs; ensure cities are never on blocked terrain.
  3. Build a minimum spanning tree over cities using weighted paths that prefer existing roads and avoid mountains; carve passes if needed. Add extra loops according to road density.
  4. Flood-fill all cities through passable cells; if disconnected, carve a pass and retry within a bounded attempt count.
  5. Assign deterministic city names, default income 10, treasury 20. Optionally save generated maps to custom maps.
- Shared validator for presets, generated, and custom maps: dimensions 6-20, at least 2 cities, unique city ids/coordinates, cities on passable cells, all cities connected through passable cells, unique city names recommended, valid income/treasury.
- Three preset maps: a central-highway map, a highland-pass map, and a larger open map with more cities. All must pass the same validator.
- Editor rules: terrain brush (plain/road/highland/mountain), city placement/edit/remove, pan/zoom, undo/redo, live issue list, save disabled while invalid. Block painting mountain on a city tile. Provide "Randomize" and "Duplicate".

## Persistence (Dexie)

Database name `korevel-play-octagon-kingdoms`, schema version 1. Use plain serializable objects only.

| Table | Key / indexes | Stores |
| --- | --- | --- |
| `customUnits` | `id, updatedAt, name, model` | Custom `UnitDef` + timestamps |
| `customFactions` | `id, updatedAt, name` | Custom `FactionDef` with roster unit ids + timestamps |
| `customMaps` | `id, updatedAt, name` | Custom `MapDef` + timestamps |
| `saves` | `id, matchId, updatedAt, kind, createdAt` | Self-contained checkpoint: `initialState`, `commands` prefix, `state`, metadata (name, map, mode, active faction, round, controller slots), `kind: "autosave" \| "manual"` |
| `matches` | `id, status, createdAt, updatedAt, mode` | `initialState`, ordered `commands`, final summary/status (`in-progress`, `completed`, `abandoned`), timestamps |

Lifecycle:

- Starting a skirmish builds the resolved snapshot, creates `initialState`, writes an `in-progress` match and its autosave, then opens the play screen. The active session is keyed by match id, so multiple in-progress games can coexist.
- After each applied command (auto and manual), persist the current `state` and command prefix to that match's autosave and update the match's commands. Throttle writes if needed, flush on turn end and unmount; never block gameplay on a failed write.
- Manual save copies the current self-contained checkpoint as a separate `kind: "manual"` record. Loading an autosave resumes the same match. Loading a manual save forks a new match id from the saved initial snapshot + command prefix so the original timeline/replay is preserved.
- On victory, set the match `completed`, build a summary (winner, round count, factions/teams, city counts, casualties/cities captured, duration), and remove that match's autosave. Completed matches are the replay library; in-progress saves appear under Saved Games. "Quit" leaves the match in-progress and resumable; no resign command.
- Built-in and custom definitions are snapshotted into match/save state. Later edits or deletions of custom content never alter an existing save or replay.
- Custom content CRUD: built-ins are read-only; custom ids are generated in the UI layer with `crypto.randomUUID()` and prefixed. Deleting a custom unit referenced by a custom faction is blocked with an explanation; deleting custom factions/maps is allowed because active games hold snapshots.
- Handwritten validator in `engine/codec.ts` for state version and shape; reject incompatible saves with a clear message instead of crashing. Dexie errors/quota/private-mode failures show a non-blocking banner ("Saving unavailable; this session will not persist") and play continues in memory.
- Replay data = `initialState` + `commands`. Replay viewer re-applies commands with `applyCommand`; verify the reconstructed final state matches any stored summary/hash and report a mismatch rather than showing corrupt history.

## Screens and routes

Route files under `src/app/play-store/octagon-kingdoms/` are routing-only server components. Each file exports `metadata` (where applicable), resolves route params such as `id`, and renders the shared `OctagonKingdomsRoute` component from `src/play-store/octagon-kingdoms/` with a `screen` prop (and optional ids). Breadcrumbs, page chrome, loading UI, and every screen live under `src/play-store/`; the app directory contains no other logic. Client screens switch on `screen` inside the play-store entry so all Dexie access stays in the client bundle.

| Route | Screen |
| --- | --- |
| `/play-store/octagon-kingdoms` | Hub: New Game, World Editor, Factions Editor, Saved Games, Replays; live counts and quick resume |
| `.../new` | Skirmish setup |
| `.../play?match=<id>` | Active game (or resume prompt if no id; deep-linkable save/match id) |
| `.../world-editor` | Map list + map editor |
| `.../factions` | Units and Factions editor (two tabs) |
| `.../saved` | Saved games: autosaves + manual saves, resume/load/delete |
| `.../replays` | Completed match records; select to watch |
| `.../replays/[id]` | Read-only replay viewer |

Key UI behavior:

- **Board**: shared `octagon.ts` geometry drives an SVG terrain layer (tiles, road texture, highland contours, mountain peaks, city structures, decorative corner squares) and a DOM overlay layer for accessible unit/city/caravan buttons and highlights. Pan/zoom with buttons, drag, and wheel; reset/fit. Reachable tiles are blue, valid attack targets red, selected tile gold, hover path dotted.
- **City badges (per-city UI)**: always visible on the map — owner color/crest, coin badge with current treasury, `+income` detail, production hammer available/spent, crown/star for priority capital, and garrison life. Selecting the city badge opens the city panel: treasury, income, production status, heal note, recruitment roster with disabled reasons, and caravan dispatch form (destination, amount, route preview, estimated turns, warnings).
- **Unit selection**: highlight movement range and targets; hover/click a target to open `AttackPreview` with multipliers and reasons (highland, city, cavalry, siege), each side's d6, and exact win/tie/loss probabilities; confirm with Attack. Move by clicking a reachable tile. Wait / End Turn controls. Clicking a tile with no target clears selection.
- **Caravans**: distinct cart token with cargo badge; selecting shows route, cargo, life, destination, and ETA; stacked caravans list in the sidebar. Enemy caravans are selectable only as attack targets.
- **Game chrome**: match/map name, round, active faction crest and team, controller indicator, mode progress (cities held vs target / capitals remaining), Save, Menu, AI-thinking state, battle log, turn banner, and end overlay with summary + Watch Replay / New Skirmish.
- **Setup**: map source tabs (Presets / Generated / My Maps); generated controls (size, cities, densities, seed, reroll) with live preview; mode cards and target input or capital explanation; faction slots with roster preview, starting-city dropdown, controller, team, add/remove, auto-assign; validation messages before Start.
- **Editors**: unit editor includes the 1-10 model picker rendered as the actual 2D models and live stat preview; faction editor includes color/emblem choice and roster checkboxes from built-ins + custom units; map editor uses the same board with transparent cell hit targets. Built-ins show Duplicate, not Edit.
- **Replay viewer**: same board read-only, timeline slider, step back/forward, first/last, play/pause with speed choices, battle log and panels. No autosave.
- **Visual direction**: medieval parchment/ink, dark wood/stone panels, heraldic faction colors, gold accents, scoped CSS variables plus Tailwind v4 utilities. No external art/fonts. Ten inline SVG unit models in a consistent 64×64 style, readable at token size: Levy, Spearman, Swordsman, Pikeman, Archer, Crossbowman, Light Cavalry, Knight, Trebuchet, Foot Guard. Faction color accents, owner rings, selection/acted states, and life pips.
- **Responsive/accessibility**: desktop board + sidebar; mobile stacks board (pannable) above panels. Interactive controls are real buttons with labels/focus rings; ownership uses color plus crest/name, not color alone; log uses `aria-live`; reduced-motion support.

## Implementation order

1. **Scaffold and catalog**: add `dexie` + `dexie-react-hooks`; create `meta.ts`; register in `registry.ts`; add the shared play-store entry/screen shell, breadcrumbs, and scoped theme primitives; add routing-only pages under `src/app/play-store/octagon-kingdoms/` that only render the shared entry with the right screen/id props.
2. **Data model and content**: define `types.ts`, terrain, 10 unit defs, 6 factions, 3 preset maps; add octagon geometry, map validator, and seeded random map generator.
3. **Core rules**: implement pure RNG, combat multipliers/distribution/resolution, movement Dijkstra/reachability/capture, `createGame`, turn start/end, per-city income/healing/recruitment, teams/turn order, and all three victory modes.
4. **Caravans**: implement route finding, dispatch, end-turn advance/delivery/reroute, attack targeting, plunder-to-nearest-city, and stacked state handling.
5. **Engine tests**: cover map geometry/validation/generator determinism; combat modifiers/outcomes/probabilities; per-city treasury isolation, recruit/production/heal/capture; victory conditions and capital elimination; caravan travel/delivery/reroute/plunder; snapshot/codec round-trip.
6. **AI**: implement stepwise `nextAiCommand` with distance fields, odds-based combat, city targeting/capital defense, local-treasury recruitment, caravan dispatch, interception, and guaranteed termination; test legality, determinism, and behavior scenarios.
7. **Persistence**: Dexie schema/repository/live hooks; autosave and manual save/load/fork; match summary and replay records; snapshot version checks and graceful storage-failure fallback.
8. **Board visuals**: implement octagon layout, SVG map surface, viewport/pan/zoom, highlights, city badges, caravan tokens, and all 10 SVG unit models.
9. **Playable game**: setup screen → game view → unit/city/caravan panels, attack preview, log, end overlay, AI timer, hotseat, autosave; verify all three modes and teams.
10. **Editors**: world editor (terrain/city tools, undo/redo, validation, randomize, save/duplicate) and factions editor (custom units with model picker, custom factions with roster and color/emblem); add empty/error states.
11. **Library screens**: hub counts/quick resume, saved games, match history, replay viewer with full playback controls.
12. **Hardening and acceptance**: run validation, browser smoke checks, responsive and accessibility pass, then `bun run lint`, `bun test`, `bun run build`.

## Validation

Automated (bun tests, pure engine; no IndexedDB required):

- `octagon.test.ts`: neighbors/range/geometry; the corner squares are never playable.
- `maps.test.ts`: every preset validates; generator is deterministic per seed and invariants hold across several seeds (cities connected, never on mountains, valid counts).
- `combat.test.ts`: multiplier breakdown for highland, city, ranged, siege, cavalry; fixed-roll win/tie/loss; 36-outcome distribution sums to 1.
- `rules.test.ts`: per-city income and spending, production reset, recruit restrictions, heal in friendly cities, capture treasury retention, starting units, turn order/team relations, victory/elimination in all modes, draw handling.
- `caravan.test.ts`: dispatch legality/route preview, road-favored travel, delivery, blocked waiting, destination loss reroute, hostile interception and plunder to nearest city, tie destruction.
- `ai.test.ts`: every returned command is legal; AI turns terminate; prefers a beatable target and skips bad attacks; moves toward nearest/priority city; defends capital; recruits from the correct city treasury; dispatches and intercepts caravans when safe/profitable.
- `codec.test.ts`: snapshot round-trip, version rejection, replay determinism (same initialState + commands = identical state including RNG/log), save prefix truncation/fork.
- Existing hero-arena tests remain green.

Manual browser smoke:

- Start one match per mode on preset, generated, and custom maps; verify city badges show correct separate treasuries/income/production; recruit and dispatch from different cities; interrupt and plunder a caravan; watch a gold transfer arrive.
- Save mid-match, reload the page, resume; make a manual save, play further, load the manual save and confirm it forks cleanly; finish and watch the replay including dice results.
- Create a custom unit (each model preview), custom faction using it, custom map, then start a skirmish using all three; edit/delete custom content and confirm old saves/replays still open.
- Confirm AI completes turns, captures objectives, recruits using local gold, sends/intercepts caravans, and ends the match decisively.

Commands: `bun run lint`, `bun test`, `bun run build`.

## Out of scope

- Online or network multiplayer; local hotseat and AI only.
- Fog of war, line of sight, opportunity attacks, multi-tile units, stacking combat units.
- Unit experience/upgrades, city buildings/tech trees, upkeep, diplomacy beyond fixed teams, neutral AI factions.
- Import/export of custom content or saves, cloud sync, cross-device play.
- Sound, animated sprites, 3D rendering, campaign narrative, map scripting triggers.
- Undo in live play (replays have step-back).
