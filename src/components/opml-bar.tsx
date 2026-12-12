"use client";

import { useEffect, useSyncExternalStore } from "react";
import { FeedAddress } from "@/components/feed-address";
import { readListId, readReadToken, syncList } from "@/lib/list-client";

const STORAGE_KEY = "riff.subs.v1";
const CHANGE_EVENT = "riff-subs";
const LIST_ID = /^[a-f0-9]{32}$/;
const READ_TOKEN = /^[a-f0-9]{64}$/i;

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
    return parsed.filter((name): name is string => typeof name === "string");
  } catch {
    return [];
  }
}

export function OpmlBar() {
  const raw = useSyncExternalStore(subscribe, readStored, () => "");
  const listId = useSyncExternalStore(subscribe, readListId, () => "");
  const readToken = useSyncExternalStore(subscribe, readReadToken, () => "");
  const origin = useSyncExternalStore(subscribeOrigin, readOrigin, () => "");

  useEffect(() => {
    if (!origin) return;
    void syncList(origin, raw === "" ? [] : keptNames(raw)).catch(() => undefined);
  }, [origin, raw]);

  if (!origin || !LIST_ID.test(listId) || !READ_TOKEN.test(readToken)) return null;

  return (
    <section className="grid gap-2">
      <FeedAddress
        path={`/opml/${listId}/${readToken}`}
        label="Dynamic OPML"
        inputId="opml-address"
        viewLabel="View the file"
      />
      <p className="text-sm leading-relaxed text-muted-foreground">
        Paste this into FreshRSS once, under Add dynamic OPML. The category name can be Reddit. Each subreddit you keep is added to this same file, and each one you remove is dropped. Press Refresh OPML in FreshRSS to pick that up immediately. If FreshRSS still has a shorter address, replace it with this one.
      </p>
    </section>
  );
}
