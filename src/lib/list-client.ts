"use client";

const LIST_KEY = "riff.list.v1";
const TOKEN_KEY = "riff.list.secret.v1";
const CHANGE_EVENT = "riff-subs";

let pending: Promise<string> | null = null;

export function readListId(): string {
  const id = localStorage.getItem(LIST_KEY) ?? "";
  return /^[a-f0-9]{32}$/.test(id) ? id : "";
}

function readToken(): string {
  const token = localStorage.getItem(TOKEN_KEY) ?? "";
  return /^[a-f0-9]{64}$/i.test(token) ? token : "";
}

function remember(id: string, token: string) {
  localStorage.setItem(LIST_KEY, id);
  localStorage.setItem(TOKEN_KEY, token);
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

function forget() {
  localStorage.removeItem(LIST_KEY);
  localStorage.removeItem(TOKEN_KEY);
}

async function createList(origin: string, names: string[]): Promise<string> {
  const response = await fetch("/api/list", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ base: origin, names }),
  });
  if (!response.ok) throw new Error("The reading list could not be saved.");
  const body = (await response.json()) as { id?: unknown; token?: unknown };
  if (typeof body.id !== "string" || !/^[a-f0-9]{32}$/.test(body.id)) {
    throw new Error("The reading list could not be saved.");
  }
  if (typeof body.token !== "string" || !/^[a-f0-9]{64}$/i.test(body.token)) {
    throw new Error("The reading list could not be saved.");
  }
  remember(body.id, body.token);
  return body.id;
}

export async function saveList(origin: string, names: string[], retry = true): Promise<string> {
  if (pending) await pending;
  const existing = readListId();
  const token = readToken();
  if (!existing || !token) {
    forget();
    pending = createList(origin, names).finally(() => {
      pending = null;
    });
    return pending;
  }
  const response = await fetch(`/api/list/${existing}`, {
    method: "PUT",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ base: origin, names }),
  });
  if (retry && (response.status === 401 || response.status === 403 || response.status === 404)) {
    forget();
    return saveList(origin, names, false);
  }
  if (!response.ok) throw new Error("The reading list could not be saved.");
  return existing;
}

export async function syncList(origin: string, names: string[]): Promise<string> {
  const existing = readListId();
  const token = readToken();
  if (!existing || !token) return saveList(origin, names);
  const response = await fetch(`/api/list/${existing}`, {
    headers: { authorization: `Bearer ${token}` },
  });
  if (response.status === 401 || response.status === 403 || response.status === 404) {
    forget();
    return saveList(origin, names);
  }
  if (!response.ok) throw new Error("The reading list could not be loaded.");
  const body = (await response.json()) as { names?: unknown };
  const remote = Array.isArray(body.names) ? body.names.filter((name): name is string => typeof name === "string") : [];
  const merged = [...remote];
  for (const name of names) {
    if (!merged.some((kept) => kept.toLowerCase() === name.toLowerCase())) merged.push(name);
  }
  const same =
    merged.length === remote.length &&
    merged.every((name, index) => name.toLowerCase() === remote[index]?.toLowerCase());
  if (!same) await saveList(origin, merged);
  if (JSON.stringify(merged) !== JSON.stringify(names)) {
    localStorage.setItem("riff.subs.v1", JSON.stringify(merged));
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }
  return existing;
}
