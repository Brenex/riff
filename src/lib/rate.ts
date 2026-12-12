type Bucket = { start: number; count: number; windowMs: number };

const buckets = new Map<string, Bucket>();

export function clientKey(headerList: { get(name: string): string | null }): string {
  const real = headerList.get("x-real-ip")?.trim();
  if (real) return real.slice(0, 80);
  const forwarded = headerList.get("x-forwarded-for");
  if (forwarded) {
    const parts = forwarded
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean);
    const last = parts.at(-1);
    if (last) return last.slice(0, 80);
  }
  return "local";
}

export function allowRequest(key: string, limit = 60, windowMs = 60_000): boolean {
  const now = Date.now();
  if (buckets.size > 2000) {
    for (const [bucketKey, bucket] of buckets) {
      if (now - bucket.start > bucket.windowMs) buckets.delete(bucketKey);
    }
  }

  const existing = buckets.get(key);
  if (!existing || now - existing.start > existing.windowMs) {
    buckets.set(key, { start: now, count: 1, windowMs });
    return true;
  }
  existing.count += 1;
  return existing.count <= limit;
}
