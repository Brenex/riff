"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { saveList } from "@/lib/list-client";
import { feedPath, parseSubreddits } from "@/lib/names";
import { renderOpml } from "@/lib/opml";

const STORAGE_KEY = "riff.subs.v1";
const CHANGE_EVENT = "riff-subs";
const STORED_LIMIT = 40;

function subscribe(onStoreChange: () => void) {
  window.addEventListener(CHANGE_EVENT, onStoreChange);
  window.addEventListener("storage", onStoreChange);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onStoreChange);
    window.removeEventListener("storage", onStoreChange);
  };
}

function readStored(): string {
  return localStorage.getItem(STORAGE_KEY) ?? "[]";
}

function parseStored(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const names: string[] = [];
    for (const item of parsed) {
      if (typeof item !== "string") continue;
      const result = parseSubreddits(item);
      if (!result.ok || result.names.length !== 1) continue;
      const name = result.names[0];
      if (!name) continue;
      if (names.some((kept) => kept.toLowerCase() === name.toLowerCase())) continue;
      names.push(name);
    }
    return names.slice(0, STORED_LIMIT);
  } catch {
    return [];
  }
}

function writeStored(names: string[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(names));
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

function subscribeOrigin() {
  return () => {};
}

function readOrigin() {
  return window.location.origin;
}

export function Shelf({ current }: { current: string[] }) {
  const raw = useSyncExternalStore(subscribe, readStored, () => "");
  const origin = useSyncExternalStore(subscribeOrigin, readOrigin, () => "");
  const names = raw === "" ? null : parseStored(raw);
  const [notice, setNotice] = useState("");
  const currentNames = current.flatMap((name) => {
    const parsed = parseSubreddits(name);
    return parsed.ok ? parsed.names : [];
  });

  async function persist(next: string[]) {
    writeStored(next);
    if (!origin) return;
    try {
      await saveList(origin, next);
      setNotice("");
    } catch {
      setNotice("Kept here, but the dynamic OPML file could not be updated.");
    }
  }

  function keep() {
    const next = parseStored(readStored());
    for (const name of currentNames) {
      if (next.some((kept) => kept.toLowerCase() === name.toLowerCase())) continue;
      if (next.length >= STORED_LIMIT) break;
      next.push(name);
    }
    void persist(next);
  }

  function remove(name: string) {
    void persist(parseStored(readStored()).filter((kept) => kept.toLowerCase() !== name.toLowerCase()));
  }

  function download() {
    if (!origin || !names) return;
    const file = new Blob([renderOpml(names, origin)], { type: "text/xml" });
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = "riff.opml";
    link.click();
    URL.revokeObjectURL(url);
  }

  const alreadyKept =
    names !== null &&
    currentNames.length > 0 &&
    currentNames.every((name) => names.some((kept) => kept.toLowerCase() === name.toLowerCase()));

  return (
    <div className="grid gap-3">
      {currentNames.length > 0 ? (
        <Button type="button" variant="outline" className="h-10 bg-card" onClick={keep} disabled={alreadyKept}>
          {alreadyKept
            ? "Kept in this browser"
            : currentNames.length > 1
              ? "Keep these"
              : `Keep r/${currentNames[0]}`}
        </Button>
      ) : null}
      {names === null ? (
        <p className="text-sm leading-relaxed text-muted-foreground">
          Kept subreddits stay in this browser.
        </p>
      ) : names.length === 0 ? (
        <p className="text-sm leading-relaxed text-muted-foreground">
          Nothing kept yet. Kept subreddits stay in this browser, and you can download them as one OPML file for FreshRSS.
        </p>
      ) : (
        <ul className="grid gap-2">
          {names.map((name) => (
            <li key={name.toLowerCase()} className="flex items-center justify-between gap-2 text-sm">
              <Link href={`/?r=${encodeURIComponent(name)}`} className="text-source hover:underline">
                r/{name}
              </Link>
              <button type="button" className="text-muted-foreground hover:text-foreground" onClick={() => remove(name)}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
      {names && names.length >= 2 && names.length <= 8 ? (
        <a href={feedPath(names, 25)} className="text-sm text-source hover:underline">
          Combined feed for these {names.length}
        </a>
      ) : null}
      {names && names.length > 8 ? (
        <p className="text-sm text-muted-foreground">
          A combined feed holds 8 subreddits. The OPML file still includes each one on its own.
        </p>
      ) : null}
      {notice ? <p className="text-sm text-destructive">{notice}</p> : null}
      {names && names.length > 0 ? (
        <Button type="button" variant="secondary" className="h-10" onClick={download} disabled={!origin}>
          Download OPML
        </Button>
      ) : null}
    </div>
  );
}
