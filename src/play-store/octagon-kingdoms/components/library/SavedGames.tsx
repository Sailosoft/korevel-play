"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { replayCommands, stateHash, validateGameState } from "../../engine/codec";
import type { SaveRecord } from "../../persistence/db";
import { useSaves } from "../../persistence/hooks";
import { deleteSave, forkFromSave } from "../../persistence/repository";
import { Banner, Button, Modal, PageHeader, Panel, SectionTitle } from "../ui";

export default function SavedGames() {
  const router = useRouter();
  const saves = useSaves();
  const [pendingDelete, setPendingDelete] = useState<SaveRecord | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [loadingId, setLoadingId] = useState<string | null>(null);

  const handleOpen = async (save: SaveRecord) => {
    if (loadingId) return;
    setError(null);
    setMessage(null);
    setLoadingId(save.id);
    try {
      if (save.kind === "autosave") {
        router.push(
          `/play-store/octagon-kingdoms/play?match=${encodeURIComponent(save.matchId)}`,
        );
        return;
      }
      const stateCheck = validateGameState(save.state);
      const initialCheck = validateGameState(save.initialState);
      if (!stateCheck.ok) {
        setError(`This save cannot be loaded: ${stateCheck.error}`);
        return;
      }
      if (!initialCheck.ok) {
        setError(`This save's initial snapshot is incompatible: ${initialCheck.error}`);
        return;
      }
      const replay = replayCommands(initialCheck.state, save.commands ?? []);
      if (replay.errors.length > 0) {
        setError(`This save's command history is invalid: ${replay.errors[0]}`);
        return;
      }
      if (stateHash(replay.state) !== stateHash(stateCheck.state)) {
        setError(
          "This manual save failed its integrity check: the stored state does not match its command history.",
        );
        return;
      }
      const fork = await forkFromSave({
        ...save,
        initialState: initialCheck.state,
        state: stateCheck.state,
        commands: [...save.commands],
      });
      router.push(
        `/play-store/octagon-kingdoms/play?match=${encodeURIComponent(fork.matchId)}`,
      );
    } catch (openError) {
      setError(
        openError instanceof Error
          ? `Could not load the save: ${openError.message}`
          : "Could not load the save.",
      );
    } finally {
      setLoadingId(null);
    }
  };

  return (
    <div className="ok-root flex flex-col gap-4">
      <PageHeader
        eyebrow="Royal Archive"
        title="Saved Games"
        description="Autosaves resume the same match. Loading a manual save forks a new match from its snapshot and command history so the original timeline is preserved."
        actions={
          <>
            <Link
              href="/play-store/octagon-kingdoms/new"
              className="ok-btn ok-btn-primary"
            >
              New Skirmish
            </Link>
            <Link href="/play-store/octagon-kingdoms" className="ok-btn">
              Back to Hub
            </Link>
          </>
        }
      />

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

      {saves.length === 0 ? (
        <Panel>
          <SectionTitle>No Saves Yet</SectionTitle>
          <p className="mt-2 text-xs leading-5 text-[var(--ok-text-dim)]">
            Start a skirmish and the game will autosave after every command. You
            can also create manual saves from the campaign header at any time.
          </p>
          <div className="mt-3">
            <Link href="/play-store/octagon-kingdoms/new" className="ok-btn ok-btn-primary">
              Start a Skirmish
            </Link>
          </div>
        </Panel>
      ) : (
        <ul className="flex flex-col gap-3">
          {saves.map((save) => {
            const isAutosave = save.kind === "autosave";
            return (
              <li key={save.id} className="ok-panel p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-sm font-bold text-[var(--ok-text)]">
                        {save.name}
                      </h2>
                      <span
                        className="ok-chip"
                        style={{
                          borderColor: isAutosave ? "#4f7a9a" : "#b08a35",
                          color: isAutosave ? "#cfe6ff" : "#ffeab8",
                        }}
                      >
                        {isAutosave ? "Autosave" : "Manual Save"}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-[var(--ok-text-dim)]">
                      {save.metadata.mapName} ·{" "}
                      {save.metadata.mode.replace("-", " ")} · Round{" "}
                      {save.metadata.round}
                      {save.metadata.activeFactionName
                        ? ` · ${save.metadata.activeFactionName} to act`
                        : ""}
                    </p>
                    <p className="text-[10px] text-[var(--ok-text-dim)]">
                      {save.metadata.controllerSummary}
                    </p>
                    <p className="mt-1 text-[10px] text-[var(--ok-text-dim)]">
                      Saved{" "}
                      {new Date(save.updatedAt).toLocaleString(undefined, {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}{" "}
                      · {save.commands.length} command
                      {save.commands.length === 1 ? "" : "s"} · match{" "}
                      {save.matchId}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="primary"
                      onClick={() => {
                        void handleOpen(save);
                      }}
                      disabled={loadingId === save.id}
                    >
                      {isAutosave ? "Resume" : "Load (fork)"}
                    </Button>
                    <Button
                      variant="danger"
                      onClick={() => setPendingDelete(save)}
                    >
                      Delete
                    </Button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Modal
        open={Boolean(pendingDelete)}
        title="Delete save?"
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
                const target = pendingDelete;
                void deleteSave(target.id).then((result) => {
                  if (!result.ok) setError(result.error);
                  else {
                    setError(null);
                    setMessage(
                      target.kind === "autosave"
                        ? "Autosave deleted; the match is now abandoned."
                        : "Manual save deleted.",
                    );
                  }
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
          {pendingDelete?.kind === "autosave"
            ? "Deleting an autosave marks its match as abandoned and removes the save from Saved Games."
            : "Deleting a manual save does not affect any active or completed match."}
        </p>
      </Modal>
    </div>
  );
}
