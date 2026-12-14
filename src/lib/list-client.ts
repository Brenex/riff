"use client";

export type SavedList = { id: string; readToken: string; names: string[] };

const CHANGE_EVENT = "riff-saved";
let saved: SavedList | null = null;
let snapshot = "";
const listeners = new Set<() => void>();

function publish(next: SavedList | null) {
  saved = next;
  snapshot = next ? JSON.stringify(next) : "";
  for (const listener of listeners) listener();
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function subscribeSaved(onStoreChange: () => void) {
  listeners.add(onStoreChange);
  return () => listeners.delete(onStoreChange);
}

export function savedSnapshot(): string {
  return snapshot;
}

function parseSaved(body: unknown): SavedList {
  const record = body as { id?: unknown; readToken?: unknown; names?: unknown };
  if (typeof record.id !== "string" || typeof record.readToken !== "string" || !Array.isArray(record.names)) {
    throw new Error("The saved subreddits could not be read.");
  }
  const names = record.names.filter((name): name is string => typeof name === "string");
  return { id: record.id, readToken: record.readToken, names };
}

export async function loadSaved(): Promise<SavedList> {
  const response = await fetch("/api/list", { cache: "no-store" });
  if (!response.ok) throw new Error("The saved subreddits could not be loaded.");
  const next = parseSaved(await response.json());
  publish(next);
  return next;
}

export async function saveNames(origin: string, names: string[]): Promise<SavedList> {
  const response = await fetch("/api/list", {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ base: origin, names }),
  });
  if (!response.ok) throw new Error("The saved subreddits could not be saved.");
  const next = parseSaved(await response.json());
  publish(next);
  return next;
}

export function currentSaved(): SavedList | null {
  return saved;
}
