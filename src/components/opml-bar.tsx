"use client";

import { useEffect, useSyncExternalStore } from "react";
import { FeedAddress } from "@/components/feed-address";
import { loadSaved, savedSnapshot, subscribeSaved, type SavedList } from "@/lib/list-client";

const LIST_ID = /^[a-f0-9]{32}$/;
const READ_TOKEN = /^[a-f0-9]{64}$/i;

function readOrigin() {
  return window.location.origin;
}

function subscribeOrigin() {
  return () => {};
}

function parseSnapshot(raw: string): SavedList | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as SavedList;
  } catch {
    return null;
  }
}

export function OpmlBar() {
  const raw = useSyncExternalStore(subscribeSaved, savedSnapshot, () => "");
  const origin = useSyncExternalStore(subscribeOrigin, readOrigin, () => "");
  const saved = parseSnapshot(raw);

  useEffect(() => {
    if (!origin) return;
    void loadSaved().catch(() => undefined);
  }, [origin]);

  if (!saved || !LIST_ID.test(saved.id) || !READ_TOKEN.test(saved.readToken)) return null;

  return (
    <section className="grid gap-2">
      <FeedAddress
        path={`/opml/${saved.id}/${saved.readToken}`}
        label="Dynamic OPML"
        inputId="opml-address"
        viewLabel="View the file"
      />
      <p className="text-sm leading-relaxed text-muted-foreground">
        Paste this into FreshRSS once, under Add dynamic OPML. The category name can be Reddit. The same saved subreddits and this same address show up in every browser. Press Refresh OPML after you keep or remove one.
      </p>
    </section>
  );
}
