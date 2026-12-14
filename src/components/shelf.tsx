"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { loadSaved, saveNames, savedSnapshot, subscribeSaved, type SavedList } from "@/lib/list-client";
import { feedPath, parseSubreddits } from "@/lib/names";
import { renderOpml } from "@/lib/opml";

const STORED_LIMIT = 40;

function parseSnapshot(raw: string): SavedList | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as SavedList;
  } catch {
    return null;
  }
}

function subscribeOrigin() {
  return () => {};
}

function readOrigin() {
  return window.location.origin;
}

export function Shelf({ current }: { current: string[] }) {
  const raw = useSyncExternalStore(subscribeSaved, savedSnapshot, () => "");
  const origin = useSyncExternalStore(subscribeOrigin, readOrigin, () => "");
  const saved = parseSnapshot(raw);
  const names = saved?.names ?? null;
  const [notice, setNotice] = useState("");
  const currentNames = current.flatMap((name) => {
    const parsed = parseSubreddits(name);
    return parsed.ok ? parsed.names : [];
  });

  useEffect(() => {
    void loadSaved().catch(() => setNotice("Saved subreddits could not be loaded."));
  }, []);

  async function persist(next: string[]) {
    if (!origin) return;
    try {
      await saveNames(origin, next);
      setNotice("");
    } catch {
      setNotice("Saved subreddits could not be updated.");
    }
  }

  function keep() {
    const next = [...(saved?.names ?? [])];
    for (const name of currentNames) {
      if (next.some((kept) => kept.toLowerCase() === name.toLowerCase())) continue;
      if (next.length >= STORED_LIMIT) break;
      next.push(name);
    }
    void persist(next);
  }

  function remove(name: string) {
    void persist((saved?.names ?? []).filter((kept) => kept.toLowerCase() !== name.toLowerCase()));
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
            ? "Kept"
            : currentNames.length > 1
              ? "Keep these"
              : `Keep r/${currentNames[0]}`}
        </Button>
      ) : null}
      {names === null ? (
        <p className="text-sm leading-relaxed text-muted-foreground">Loading saved subreddits.</p>
      ) : names.length === 0 ? (
        <p className="text-sm leading-relaxed text-muted-foreground">
          Nothing kept yet. Saved subreddits are stored for every browser that opens Riff.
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
