"use client";

import { Button } from "@/components/ui/button";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-4 px-4 py-16">
      <h1 className="font-serif text-3xl">This page didn’t load.</h1>
      <p className="text-sm leading-relaxed text-muted-foreground">
        The preview failed before it could fetch posts. The feed address is unchanged, and FreshRSS keeps what it already has.
      </p>
      <Button type="button" className="h-11 w-fit px-4" onClick={() => reset()}>
        Try again
      </Button>
    </main>
  );
}
