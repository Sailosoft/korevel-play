"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ATTACK_ANIMATION_MS, MOVE_ANIMATION_MS } from "../animation";
import { nextAiCommand } from "../engine/ai";
import { replayCommands, validateGameState } from "../engine/codec";
import { AI_TURN_COMMAND_CAP, applyCommand } from "../engine/rules";
import type {
  CommandResult,
  GameCommand,
  GameEvent,
  GameState,
} from "../engine/types";
import {
  autosaveMatch,
  completeMatch,
  createManualSave,
  getAutosaveForMatch,
  getMatch,
  probeStorage,
} from "../persistence/repository";

const AI_STEP_DELAY_MS = 600;
const AUTOSAVE_DELAY_MS = 250;

interface PendingAutosave {
  state: GameState;
  commands: GameCommand[];
}

export interface GameSession {
  loading: boolean;
  error: string | null;
  matchId: string | null;
  matchName: string;
  state: GameState | null;
  commands: GameCommand[];
  lastEvents: GameEvent[];
  lastAttack: {
    seq: number;
    event: Extract<GameEvent, { type: "attack" }>;
  } | null;
  lastMove: {
    seq: number;
    event: Extract<GameEvent, { type: "move" }>;
  } | null;
  isAiTurn: boolean;
  aiThinking: boolean;
  commandError: string | null;
  setCommandError: (message: string | null) => void;
  sendCommand: (command: GameCommand) => CommandResult;
  manualSaveNote: string | null;
  clearManualSaveNote: () => void;
  manualSave: () => Promise<{ ok: boolean; error?: string; id?: string }>;
  flush: () => Promise<void>;
}

export function useGameSession(matchId: string | null): GameSession {
  const [loading, setLoading] = useState<boolean>(Boolean(matchId));
  const [error, setError] = useState<string | null>(null);
  const [matchName, setMatchName] = useState<string>("");
  const [state, setState] = useState<GameState | null>(null);
  const [commands, setCommands] = useState<GameCommand[]>([]);
  const [lastEvents, setLastEvents] = useState<GameEvent[]>([]);
  const [lastAttack, setLastAttack] = useState<{
    seq: number;
    event: Extract<GameEvent, { type: "attack" }>;
  } | null>(null);
  const [lastMove, setLastMove] = useState<{
    seq: number;
    event: Extract<GameEvent, { type: "move" }>;
  } | null>(null);
  const [commandError, setCommandError] = useState<string | null>(null);
  const [manualSaveNote, setManualSaveNote] = useState<string | null>(null);

  const stateRef = useRef<GameState | null>(null);
  const commandsRef = useRef<GameCommand[]>([]);
  const matchIdRef = useRef<string | null>(matchId);
  const matchNameRef = useRef<string>("");
  const initialStateRef = useRef<GameState | null>(null);
  const pendingRef = useRef<PendingAutosave | null>(null);
  const autosaveTimerRef = useRef<number | null>(null);
  const turnCounterRef = useRef<{ key: string; count: number }>({
    key: "",
    count: 0,
  });
  const attackSeqRef = useRef(0);
  const attackClearTimerRef = useRef<number | null>(null);
  const moveSeqRef = useRef(0);
  const moveClearTimerRef = useRef<number | null>(null);

  const clearAutosaveTimer = useCallback(() => {
    if (autosaveTimerRef.current !== null) {
      window.clearTimeout(autosaveTimerRef.current);
      autosaveTimerRef.current = null;
    }
  }, []);

  const flushPending = useCallback(async () => {
    clearAutosaveTimer();
    const pending = pendingRef.current;
    pendingRef.current = null;
    const currentMatchId = matchIdRef.current;
    const initialState = initialStateRef.current;
    if (!pending || !currentMatchId || !initialState) return;
    await autosaveMatch({
      matchId: currentMatchId,
      initialState,
      commands: pending.commands,
      state: pending.state,
      name: matchNameRef.current,
    });
  }, [clearAutosaveTimer]);

  const scheduleAutosave = useCallback(
    (
      nextState: GameState,
      nextCommands: GameCommand[],
      immediate: boolean,
    ) => {
      const currentMatchId = matchIdRef.current;
      if (!currentMatchId) return;
      pendingRef.current = { state: nextState, commands: nextCommands };
      if (immediate) {
        void flushPending();
        return;
      }
      if (autosaveTimerRef.current === null) {
        autosaveTimerRef.current = window.setTimeout(() => {
          autosaveTimerRef.current = null;
          void flushPending();
        }, AUTOSAVE_DELAY_MS);
      }
    },
    [flushPending],
  );

  const commitResult = useCallback(
    (result: Extract<CommandResult, { ok: true }>, command: GameCommand) => {
      const nextState = result.state;
      const nextCommands = [...commandsRef.current, command];
      stateRef.current = nextState;
      commandsRef.current = nextCommands;
      setState(nextState);
      setCommands(nextCommands);
      setLastEvents(result.events);
      setCommandError(null);

      const attackEvent = result.events.find(
        (event): event is Extract<GameEvent, { type: "attack" }> =>
          event.type === "attack",
      );
      if (attackEvent) {
        const seq = attackSeqRef.current + 1;
        attackSeqRef.current = seq;
        setLastAttack({ seq, event: attackEvent });
        if (attackClearTimerRef.current !== null) {
          window.clearTimeout(attackClearTimerRef.current);
        }
        attackClearTimerRef.current = window.setTimeout(() => {
          attackClearTimerRef.current = null;
          setLastAttack((previous) =>
            previous?.seq === seq ? null : previous,
          );
        }, ATTACK_ANIMATION_MS);
      }

      const moveEvent = result.events.find(
        (event): event is Extract<GameEvent, { type: "move" }> =>
          event.type === "move",
      );
      if (moveEvent) {
        const seq = moveSeqRef.current + 1;
        moveSeqRef.current = seq;
        setLastMove({ seq, event: moveEvent });
        if (moveClearTimerRef.current !== null) {
          window.clearTimeout(moveClearTimerRef.current);
        }
        moveClearTimerRef.current = window.setTimeout(() => {
          moveClearTimerRef.current = null;
          setLastMove((previous) => (previous?.seq === seq ? null : previous));
        }, MOVE_ANIMATION_MS);
      } else {
        if (moveClearTimerRef.current !== null) {
          window.clearTimeout(moveClearTimerRef.current);
          moveClearTimerRef.current = null;
        }
        setLastMove((previous) => (previous === null ? previous : null));
      }

      if (nextState.status === "finished") {
        clearAutosaveTimer();
        pendingRef.current = null;
        const currentMatchId = matchIdRef.current;
        const initialState = initialStateRef.current;
        if (currentMatchId && initialState) {
          void completeMatch({
            matchId: currentMatchId,
            initialState,
            commands: nextCommands,
            state: nextState,
            name: matchNameRef.current,
          }).catch(() => {});
        }
        return;
      }
      scheduleAutosave(nextState, nextCommands, command.type === "endTurn");
    },
    [clearAutosaveTimer, scheduleAutosave],
  );

  // Load a match from persistence. PlayScreen keys this hook by match id, so
  // a new match starts from fresh state without synchronous effect resets.
  useEffect(() => {
    let cancelled = false;
    matchIdRef.current = matchId;
    stateRef.current = null;
    commandsRef.current = [];
    matchNameRef.current = "";
    initialStateRef.current = null;
    pendingRef.current = null;
    clearAutosaveTimer();
    if (!matchId) {
      return;
    }

    (async () => {
      try {
        await probeStorage();
        const match = await getMatch(matchId);
        if (cancelled) return;
        if (!match) {
          setError("Match not found. It may have been deleted.");
          setLoading(false);
          return;
        }
        if (match.status === "completed") {
          setError(
            "This match is complete. Open it from the Replays library to watch it.",
          );
          setLoading(false);
          return;
        }
        if (match.status === "abandoned") {
          setError("This match was abandoned and is no longer resumable.");
          setLoading(false);
          return;
        }
        const initialValidation = validateGameState(match.initialState);
        if (!initialValidation.ok) {
          setError(initialValidation.error);
          setLoading(false);
          return;
        }
        const initialState = initialValidation.state;
        const autosave = await getAutosaveForMatch(matchId);
        if (cancelled) return;
        let loadedState: GameState;
        let loadedCommands: GameCommand[];
        if (autosave) {
          const validation = validateGameState(autosave.state);
          if (!validation.ok) {
            setError(validation.error);
            setLoading(false);
            return;
          }
          loadedState = validation.state;
          loadedCommands = Array.isArray(autosave.commands)
            ? [...autosave.commands]
            : [];
        } else {
          const replay = replayCommands(initialState, match.commands ?? []);
          if (replay.errors.length > 0) {
            setError(`Replay failed: ${replay.errors[0]}`);
            setLoading(false);
            return;
          }
          loadedState = replay.state;
          loadedCommands = [...(match.commands ?? [])];
        }
        if (cancelled) return;
        initialStateRef.current = initialState;
        stateRef.current = loadedState;
        commandsRef.current = loadedCommands;
        matchNameRef.current = match.name;
        matchIdRef.current = matchId;
        setMatchName(match.name);
        setState(loadedState);
        setCommands(loadedCommands);
        setLoading(false);
      } catch (loadError) {
        if (cancelled) return;
        setError(
          loadError instanceof Error
            ? `Could not load the match: ${loadError.message}`
            : "Could not load the match.",
        );
        setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [matchId, clearAutosaveTimer]);

  // Flush any pending autosave on unmount or match switch.
  useEffect(() => {
    return () => {
      void flushPending();
    };
  }, [flushPending, matchId]);

  useEffect(() => {
    return () => {
      if (attackClearTimerRef.current !== null) {
        window.clearTimeout(attackClearTimerRef.current);
        attackClearTimerRef.current = null;
      }
      if (moveClearTimerRef.current !== null) {
        window.clearTimeout(moveClearTimerRef.current);
        moveClearTimerRef.current = null;
      }
    };
  }, []);

  const sendCommand = useCallback(
    (command: GameCommand): CommandResult => {
      const current = stateRef.current;
      if (!current) {
        return { ok: false, error: "No active match." };
      }
      const result = applyCommand(current, command);
      if (!result.ok) {
        setCommandError(result.error);
        return result;
      }
      commitResult(result, command);
      return result;
    },
    [commitResult],
  );

  const activeFactionId = state?.activeFactionId ?? null;
  const activeController =
    state && activeFactionId
      ? (state.setup.slots.find((slot) => slot.factionId === activeFactionId)
          ?.controller ?? null)
      : null;
  const isAiTurn = Boolean(
    state &&
      state.status === "active" &&
      activeFactionId &&
      activeController === "ai",
  );

  // AI stepping timer: recomputes one command at a time from the latest state.
  useEffect(() => {
    if (!state || !isAiTurn || !activeFactionId || state.status !== "active") {
      return;
    }
    const turnKey = `${state.round}:${state.turnIndex}:${activeFactionId}`;
    if (turnCounterRef.current.key !== turnKey) {
      turnCounterRef.current = { key: turnKey, count: 0 };
    }
    const timer = window.setTimeout(() => {
      const current = stateRef.current;
      if (
        !current ||
        current.status !== "active" ||
        current.activeFactionId !== activeFactionId
      ) {
        return;
      }
      let command: GameCommand | null = nextAiCommand(current, activeFactionId);
      if (
        turnCounterRef.current.key === turnKey &&
        turnCounterRef.current.count >= AI_TURN_COMMAND_CAP
      ) {
        command = { type: "endTurn", factionId: activeFactionId };
      }
      if (!command) {
        command = { type: "endTurn", factionId: activeFactionId };
      }
      let result = applyCommand(current, command);
      if (!result.ok) {
        const fallbackCommand: GameCommand = {
          type: "endTurn",
          factionId: activeFactionId,
        };
        const fallback = applyCommand(current, fallbackCommand);
        if (!fallback.ok) {
          setCommandError(`AI stalled: ${result.error}`);
          return;
        }
        command = fallbackCommand;
        result = fallback;
      }
      turnCounterRef.current.count += 1;
      commitResult(result, command);
    }, AI_STEP_DELAY_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, [state, isAiTurn, activeFactionId, commitResult]);

  const manualSave = useCallback(async () => {
    const current = stateRef.current;
    const currentMatchId = matchIdRef.current;
    const initialState = initialStateRef.current;
    if (!current || !currentMatchId || !initialState) {
      return { ok: false, error: "No active match to save." };
    }
    await flushPending();
    const result = await createManualSave({
      matchId: currentMatchId,
      initialState,
      commands: [...commandsRef.current],
      state: current,
      matchName: matchNameRef.current,
    });
    if (result.ok) {
      setManualSaveNote("Manual save created.");
    }
    return result;
  }, [flushPending]);

  const clearManualSaveNote = useCallback(() => {
    setManualSaveNote(null);
  }, []);

  return {
    loading,
    error,
    matchId,
    matchName,
    state,
    commands,
    lastEvents,
    lastAttack,
    lastMove,
    isAiTurn,
    aiThinking: isAiTurn,
    commandError,
    setCommandError,
    sendCommand,
    manualSaveNote,
    clearManualSaveNote,
    manualSave,
    flush: flushPending,
  };
}
