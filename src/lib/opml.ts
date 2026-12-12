import { xmlEscape } from "./xml";

export function publicBase(value: string | null): string | null {
  if (!value) return null;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.username || url.password || url.search || url.hash) return null;
  if (url.pathname !== "/" && url.pathname !== "") return null;

  const host = url.hostname;
  if (!/^[a-z0-9.-]+$/i.test(host) || host.includes("..") || host.startsWith(".") || host.endsWith(".")) {
    return null;
  }
  if (url.protocol === "https:") return url.origin;
  if (url.protocol === "http:" && (host === "localhost" || host === "127.0.0.1")) {
    return url.origin;
  }
  return null;
}

export function renderOpml(names: string[], base: string): string {
  const outlines = names.map((name) => {
    const title = `r/${name}`;
    const xmlUrl = `${base}/r/${encodeURIComponent(name)}.rss`;
    const htmlUrl = `https://www.reddit.com/r/${encodeURIComponent(name)}/`;
    return `    <outline text="${xmlEscape(title)}" title="${xmlEscape(title)}" type="rss" xmlUrl="${xmlEscape(xmlUrl)}" htmlUrl="${xmlEscape(htmlUrl)}"/>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>
<opml version="2.0">
  <head>
    <title>Riff</title>
  </head>
  <body>
${outlines.join("\n")}
  </body>
</opml>
`;
}
