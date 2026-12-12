"use client";

import { useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";

function subscribe() {
  return () => {};
}

function readOrigin() {
  return window.location.origin;
}

export function FeedAddress({ path }: { path: string }) {
  const origin = useSyncExternalStore(subscribe, readOrigin, () => "");
  const url = origin ? `${origin}${path}` : path;
  const [note, setNote] = useState<{ path: string; text: string } | null>(null);
  const message = note?.path === path ? note.text : "";

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setNote({ path, text: "Copied" });
      window.setTimeout(() => {
        setNote((current) =>
          current?.path === path && current.text === "Copied" ? null : current,
        );
      }, 2500);
    } catch {
      setNote({ path, text: "Select the address and copy it." });
    }
  }

  return (
    <div className="grid gap-2">
      <div className="flex items-center justify-between gap-3">
        <label htmlFor="feed-address" className="text-sm text-muted-foreground">
          Feed address
        </label>
        <a href={path} className="text-sm text-source underline-offset-2 hover:underline">
          View the feed
        </a>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          id="feed-address"
          readOnly
          value={url}
          onFocus={(event) => event.currentTarget.select()}
          className="h-11 w-full min-h-11 min-w-0 rounded-lg border border-input bg-card px-3 font-mono text-sm text-foreground sm:flex-1"
        />
        <Button type="button" size="lg" className="h-11 px-4" onClick={copy}>
          Copy
        </Button>
      </div>
      <p className="min-h-5 text-sm text-muted-foreground" aria-live="polite">
        {message}
      </p>
    </div>
  );
}
