"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import type { Post } from "@/lib/types";

function subscribe() {
  return () => {};
}

function onClient() {
  return true;
}

function redditHref(value: string): string | null {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.hostname !== "www.reddit.com") return null;
    if (!url.pathname.startsWith("/r/")) return null;
    return url.href;
  } catch {
    return null;
  }
}

function subredditName(value: string): string | null {
  return /^[A-Za-z0-9_]{2,21}$/.test(value) ? value : null;
}

function formatDay(iso: string): string {
  return new Intl.DateTimeFormat(undefined, {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(iso));
}

function formatTime(iso: string): string {
  return new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}

function dayKey(iso: string): string {
  const date = new Date(iso);
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

function Row({
  post,
  open,
  mounted,
  onToggle,
}: {
  post: Post;
  open: boolean;
  mounted: boolean;
  onToggle: () => void;
}) {
  const name = subredditName(post.subreddit);
  const thread = redditHref(post.permalink);

  return (
    <article className="border-b border-border py-3">
      <div className="grid grid-cols-1 gap-1 sm:grid-cols-[5.75rem_minmax(0,1fr)_auto] sm:items-baseline sm:gap-4">
        {name ? (
          <Link
            href={`/?r=${encodeURIComponent(name)}`}
            className="text-sm font-medium text-source hover:underline"
          >
            r/{name}
          </Link>
        ) : (
          <span className="text-sm text-muted-foreground">r/</span>
        )}
        <h3 className="min-w-0">
          <button
            type="button"
            className="text-left font-serif text-[1.0625rem] leading-snug text-foreground"
            aria-expanded={open}
            onClick={onToggle}
          >
            {post.title}
          </button>
        </h3>
        <time
          dateTime={post.createdAt}
          className="text-sm whitespace-nowrap text-muted-foreground tabular-nums sm:text-right"
        >
          {mounted ? formatTime(post.createdAt) : ""}
        </time>
      </div>
      {open ? (
        <div className="mt-3 rounded-lg bg-card px-4 py-3 sm:ml-[6.75rem]">
          <p className="text-sm text-muted-foreground">Posted by {post.author}</p>
          <div className="prose-post mt-2 text-[0.98rem] leading-relaxed" dangerouslySetInnerHTML={{ __html: post.html }} />
          {thread ? (
            <a
              href={thread}
              target="_blank"
              rel="noreferrer"
              className="mt-3 inline-block text-sm text-source underline-offset-2 hover:underline"
            >
              Open the thread
            </a>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}

export function PostList({ posts }: { posts: Post[] }) {
  const mounted = useSyncExternalStore(subscribe, onClient, () => false);
  const [openId, setOpenId] = useState<string | null>(null);

  if (!mounted) {
    return (
      <div>
        {posts.map((post) => (
          <Row
            key={post.id}
            post={post}
            open={openId === post.id}
            mounted={false}
            onToggle={() => setOpenId(openId === post.id ? null : post.id)}
          />
        ))}
      </div>
    );
  }

  const groups: { key: string; label: string; posts: Post[] }[] = [];
  for (const post of posts) {
    const key = dayKey(post.createdAt);
    const current = groups.at(-1);
    if (current?.key === key) current.posts.push(post);
    else groups.push({ key, label: formatDay(post.createdAt), posts: [post] });
  }

  return (
    <div className="grid gap-6">
      {groups.map((group) => (
        <section key={group.key}>
          <h3 className="border-b border-border pb-2 text-sm tracking-wide text-muted-foreground">
            {group.label}
          </h3>
          {group.posts.map((post) => (
            <Row
              key={post.id}
              post={post}
              open={openId === post.id}
              mounted
              onToggle={() => setOpenId(openId === post.id ? null : post.id)}
            />
          ))}
        </section>
      ))}
    </div>
  );
}
