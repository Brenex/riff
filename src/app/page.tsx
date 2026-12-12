import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { FeedSection, FeedSkeleton } from "@/components/feed-section";
import { OpmlBar } from "@/components/opml-bar";
import { SearchForm } from "@/components/search-form";
import { Shelf } from "@/components/shelf";
import { clientKey, allowRequest } from "@/lib/rate";
import { parseLimit, parseSubreddits } from "@/lib/names";

function first(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

export async function generateMetadata({
  searchParams,
}: PageProps<"/">): Promise<Metadata> {
  const params = await searchParams;
  const parsed = parseSubreddits(first(params.r));
  if (!parsed.ok) {
    return {
      title: "Riff",
      description: "Newest posts from a subreddit, as an RSS feed for FreshRSS.",
    };
  }
  const label = parsed.names.map((name) => `r/${name}`).join("+");
  return {
    title: `${label} · Riff`,
    description: `Newest posts in ${label}, as an RSS feed.`,
  };
}

async function Home({
  searchParams,
}: {
  searchParams: PageProps<"/">["searchParams"];
}) {
  const params = await searchParams;
  const raw = first(params.r);
  const limit = parseLimit(first(params.n) || undefined);
  const parsed = raw ? parseSubreddits(raw) : null;
  let allowed = true;
  if (parsed?.ok) {
    await connection();
    allowed = allowRequest(clientKey(await headers()));
  }

  return (
    <div className="mx-auto grid w-full max-w-5xl gap-10 px-4 py-8 lg:grid-cols-[minmax(0,1fr)_18.5rem] lg:px-6">
      <div className="grid content-start gap-8">
        <SearchForm initial={parsed?.ok ? parsed.names.join("+") : raw} limit={limit} />
        {parsed && !parsed.ok ? (
          <p role="alert" className="rounded-lg border border-destructive/50 bg-card px-4 py-3 text-sm text-destructive">
            {parsed.message}
          </p>
        ) : null}
        {parsed?.ok && !allowed ? (
          <p role="alert" className="rounded-lg border border-destructive/50 bg-card px-4 py-3 text-sm text-destructive">
            Too many requests from here. Wait a minute, then try again.
          </p>
        ) : null}
        <OpmlBar current={parsed?.ok ? parsed.names : []} />
        {parsed?.ok && allowed ? (
          <Suspense fallback={<FeedSkeleton />}>
            <FeedSection names={parsed.names} limit={limit} />
          </Suspense>
        ) : null}
        {!raw ? <Intro /> : null}
      </div>
      <aside className="grid content-start gap-8">
        <section className="grid gap-3">
          <h2 className="font-serif text-xl">In FreshRSS</h2>
          <ol className="grid list-decimal gap-2 pl-5 text-sm leading-relaxed text-muted-foreground">
            <li>Copy the feed address.</li>
            <li>Open Subscription management, then Add.</li>
            <li>Paste the address. The feed title is the subreddit, which is the label beside each post.</li>
            <li>For a whole category, keep the subreddits and copy the dynamic OPML address. In FreshRSS choose Add dynamic OPML, name the category Reddit, and paste the address.</li>
          </ol>
        </section>
        <section className="grid gap-3">
          <h2 className="font-serif text-xl">Kept</h2>
          <Shelf current={parsed?.ok ? parsed.names : []} />
        </section>
        <section className="grid gap-3 text-sm leading-relaxed text-muted-foreground">
          <h2 className="font-serif text-xl text-foreground">Where the posts come from</h2>
          <p>
            Reddit stopped serving subreddit RSS on 17 November 2026.{" "}
            <span className="whitespace-nowrap">reddit.com/r/MUD/.rss</span> now answers Not Found, and the public JSON listings are blocked.
          </p>
          <p>
            Riff reads{" "}
            <a
              href="https://arctic-shift.photon-reddit.com/"
              className="text-source hover:underline"
              target="_blank"
              rel="noreferrer"
            >
              Arctic Shift
            </a>
            , a public archive of Reddit. A new post usually reaches that archive within a few seconds. This app refreshes a feed about once a minute, and FreshRSS checks on the schedule you give it.
          </p>
          <p>
            Vote counts in the archive stay incomplete for about a day and a half, so the feed leaves them out. Private and quarantined subreddits are not included. Riff is not affiliated with Reddit.
          </p>
        </section>
      </aside>
    </div>
  );
}

function Intro() {
  return (
    <div className="grid gap-4">
      <p className="max-w-2xl text-base leading-relaxed">
        Type a subreddit to preview its newest posts and get an address FreshRSS can subscribe to.
      </p>
      <p className="text-sm text-muted-foreground">
        Try{" "}
        <Link href="/?r=MUD" className="text-source hover:underline">
          r/MUD
        </Link>{" "}
        or{" "}
        <Link href="/?r=roguelikes" className="text-source hover:underline">
          r/roguelikes
        </Link>
        .
      </p>
    </div>
  );
}

export default function Page({ searchParams }: PageProps<"/">) {
  return (
    <>
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-10 focus:bg-card focus:px-3 focus:py-2"
      >
        Skip to content
      </a>
      <header className="border-b-[3px] border-foreground">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-2 px-4 py-6 lg:px-6">
          <div className="flex items-baseline justify-between gap-4">
            <Link href="/" className="font-display text-4xl tracking-tight text-foreground">
              Riff
            </Link>
            <p className="text-sm text-muted-foreground">RSS for a subreddit</p>
          </div>
          <p className="max-w-xl text-base leading-relaxed">
            Newest posts from a subreddit, as a feed FreshRSS can poll.
          </p>
        </div>
      </header>
      <main id="content" className="flex-1">
        <Suspense fallback={<div className="mx-auto max-w-5xl px-4 py-8"><FeedSkeleton /></div>}>
          <Home searchParams={searchParams} />
        </Suspense>
      </main>
    </>
  );
}
