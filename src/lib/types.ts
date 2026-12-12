export type Post = {
  id: string;
  title: string;
  author: string;
  createdAt: string;
  subreddit: string;
  permalink: string;
  html: string;
};

export type SubredditInfo = {
  requested: string;
  name: string;
  description: string;
  subscribers: number | null;
  over18: boolean;
  missing: boolean;
  failed: boolean;
};

export type Listing = {
  ok: true;
  subs: SubredditInfo[];
  posts: Post[];
  etag: string;
};

export type ListingFailure = {
  ok: false;
  code: "not_found" | "unavailable" | "busy";
  message: string;
};

export type ListingResult = Listing | ListingFailure;
