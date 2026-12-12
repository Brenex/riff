import { FeedAddress } from "@/components/feed-address";
import { PostList } from "@/components/post-list";
import { getListing } from "@/lib/archive";
import { feedPath } from "@/lib/names";

function redditSubreddit(name: string): string | null {
  return /^[A-Za-z0-9_]{2,21}$/.test(name)
    ? `https://www.reddit.com/r/${encodeURIComponent(name)}/`
    : null;
}

export async function FeedSection({
  names,
  limit,
}: {
  names: string[];
  limit: number;
}) {
  const listing = await getListing(names.map((name) => name.toLowerCase()).join(","), limit);
  const path = feedPath(names, limit);

  if (!listing.ok) {
    return (
      <section className="grid gap-4">
        {listing.code === "not_found" ? null : <FeedAddress path={path} />}
        <p role="alert" className="rounded-lg border border-destructive/50 bg-card px-4 py-3 text-sm leading-relaxed text-destructive">
          {listing.message}
        </p>
      </section>
    );
  }

  const found = listing.subs.filter((sub) => !sub.missing && !sub.failed);
  const heading = found.map((sub) => `r/${sub.name}`).join(" + ");
  const single = found.length === 1 ? found[0] : null;
  const reddit = single ? redditSubreddit(single.name) : null;
  const missing = listing.subs.filter((sub) => sub.missing).map((sub) => `r/${sub.requested}`);
  const failed = listing.subs.filter((sub) => sub.failed).map((sub) => `r/${sub.requested}`);

  return (
    <section className="grid gap-5">
      <div className="grid gap-2">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 className="font-serif text-3xl tracking-tight">{heading || "Subreddit"}</h2>
          <p className="text-sm text-muted-foreground">
            {listing.posts.length} {listing.posts.length === 1 ? "post" : "posts"}
          </p>
        </div>
        {single?.description ? (
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">{single.description}</p>
        ) : null}
        <p className="text-sm text-muted-foreground">
          {single?.subscribers != null
            ? `${new Intl.NumberFormat("en").format(single.subscribers)} subscribers in the archive. `
            : null}
          {single?.over18 ? "Marked NSFW. " : null}
          {reddit ? (
            <a href={reddit} className="text-source hover:underline" target="_blank" rel="noreferrer">
              Open on Reddit
            </a>
          ) : null}
        </p>
      </div>
      <FeedAddress path={path} />
      {missing.length > 0 ? (
        <p role="alert" className="text-sm text-muted-foreground">
          {missing.join(", ")} is not in the archive.
        </p>
      ) : null}
      {failed.length > 0 ? (
        <p role="alert" className="text-sm text-muted-foreground">
          {failed.join(", ")} could not be loaded this time.
        </p>
      ) : null}
      {listing.posts.length === 0 ? (
        <p className="rounded-lg border border-border bg-card px-4 py-3 text-sm">
          This subreddit is in the archive, and the latest slice has no posts.
        </p>
      ) : (
        <PostList posts={listing.posts} />
      )}
      <p className="text-sm leading-relaxed text-muted-foreground">
        FreshRSS groups what it fetches under a header like “Received — 12 December 2026”. The time on each row there is when the post was made. One feed per subreddit is the closest match to the old r/name label.
      </p>
    </section>
  );
}

export function FeedSkeleton() {
  return (
    <div className="grid gap-3" aria-hidden>
      <div className="h-8 w-40 rounded bg-muted" />
      <div className="h-11 rounded-lg bg-muted" />
      {Array.from({ length: 6 }, (_, index) => (
        <div key={index} className="h-12 border-b border-border" />
      ))}
    </div>
  );
}
