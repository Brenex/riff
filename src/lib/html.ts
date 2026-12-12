import { marked } from "marked";
import sanitizeHtml from "sanitize-html";
import { xmlEscape } from "./xml";

const MAX_MARKDOWN = 20_000;

marked.setOptions({ gfm: true, breaks: true });

function htmlEscape(value: string): string {
  return xmlEscape(value);
}

export function plainText(markdown: string, max = 280): string {
  const text = markdown
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1).trimEnd()}…`;
}

export function renderMarkdown(source: string): string {
  const trimmed = source.trim();
  if (!trimmed) return "";
  const cut = trimmed.length > MAX_MARKDOWN;
  const sliced = cut ? trimmed.slice(0, MAX_MARKDOWN) : trimmed;
  let raw: string;
  try {
    raw = marked.parse(sliced, { async: false }) as string;
  } catch {
    return `<p>${htmlEscape(sliced)}</p>`;
  }
  const clean = sanitizeHtml(raw, {
    allowedTags: [
      "p",
      "br",
      "strong",
      "em",
      "del",
      "a",
      "ul",
      "ol",
      "li",
      "blockquote",
      "pre",
      "code",
      "h1",
      "h2",
      "h3",
      "hr",
      "sup",
      "sub",
    ],
    allowedAttributes: {
      a: ["href", "rel", "target"],
      code: ["class"],
    },
    allowedClasses: {
      code: [/^language-[a-z0-9]+$/],
    },
    allowedSchemes: ["http", "https", "mailto"],
    allowProtocolRelative: false,
    disallowedTagsMode: "discard",
    transformTags: {
      a: (_tagName, attribs) => ({
        tagName: "a",
        attribs: {
          href: attribs.href ?? "",
          rel: "noreferrer noopener",
          target: "_blank",
        },
      }),
    },
  });
  return cut ? `${clean}<p>…</p>` : clean;
}

export function postBody(input: {
  selftext: string;
  externalUrl: string | null;
  flair: string | null;
  nsfw: boolean;
  spoiler: boolean;
}): string {
  const parts: string[] = [];
  if (input.spoiler) parts.push("<p><strong>Spoiler</strong></p>");
  if (input.nsfw) parts.push("<p><strong>NSFW</strong></p>");
  if (input.flair) parts.push(`<p>Flair: ${htmlEscape(input.flair)}</p>`);
  if (input.externalUrl) {
    const href = htmlEscape(input.externalUrl);
    parts.push(
      `<p><a href="${href}" rel="noreferrer noopener" target="_blank">${href}</a></p>`,
    );
  }
  const body = renderMarkdown(input.selftext);
  if (body) parts.push(body);
  if (parts.length === 0) return "<p>No text in this post.</p>";
  return parts.join("\n");
}
