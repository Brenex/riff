"use client";

import { useSyncExternalStore } from "react";
import { FeedAddress } from "@/components/feed-address";
import { parseSubreddits } from "@/lib/names";

const STORAGE_KEY = "riff.subs.v1";
const CHANGE_EVENT = "riff-subs";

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

function readOrigin() {
  return window.location.origin;
}

function subscribeOrigin() {
  return () => {};
}

function keptNames(raw: string): string[] {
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
    return names;
  } catch {
    return [];
  }
}

export function OpmlBar({ current }: { current: string[] }) {
  const raw = useSyncExternalStore(subscribe, readStored, () => "");
  const origin = useSyncExternalStore(subscribeOrigin, readOrigin, () => "");
  const kept = raw === "" ? [] : keptNames(raw);
  const listed = kept.length > 0 ? kept : current;
  if (!origin || listed.length === 0) return null;

  const path = `/opml?${new URLSearchParams({ r: listed.join("+"), b: origin }).toString()}`;

  return (
    <section className="grid gap-2">
      <FeedAddress path={path} label="Dynamic OPML" inputId="opml-address" viewLabel="View the file" />
      <p className="text-sm leading-relaxed text-muted-foreground">
        Paste this into FreshRSS under Add dynamic OPML. The category name can be Reddit. Each kept subreddit becomes its own feed. After you keep another one, copy the address again. FreshRSS has to be able to open it, so the app needs to be reachable without a sign-in.
      </p>
    </section>
  );
}
