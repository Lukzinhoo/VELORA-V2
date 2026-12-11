"use client";

type CacheEntry = {
  data: unknown;
  expiresAt: number;
};

const CACHE_DURATION = 30_000;

let owner: string | null = null;
let entry: CacheEntry | null = null;
let pending: Promise<unknown> | null = null;
let controller: AbortController | null = null;
let generation = 0;

export function clearWorkspaceCache() {
  generation++;
  entry = null;
  pending = null;
  controller?.abort();
  controller = null;
  owner = null;
}

export function peekWorkspace(ownerId: string) {
  if (
    owner === ownerId &&
    entry &&
    entry.expiresAt > Date.now()
  ) {
    return entry.data;
  }

  return null;
}

export async function fetchWorkspace(
  ownerId: string,
  force = false,
): Promise<unknown> {
  if (!ownerId) {
    throw new Error("Sessao indisponivel.");
  }

  if (owner !== ownerId || force) {
    clearWorkspaceCache();
    owner = ownerId;
  }

  if (entry && entry.expiresAt > Date.now()) {
    return entry.data;
  }

  if (pending) {
    return pending;
  }

  const currentGeneration = generation;
  const currentController = new AbortController();

  controller = currentController;

  const timeout = setTimeout(
    () => currentController.abort(),
    30000,
  );

  const task = (async () => {
    const response = await fetch("/api/workspace", {
      credentials: "same-origin",
      cache: "no-store",
      signal: currentController.signal,
      headers: {
        "x-velora-client": "web",
      },
    });

    if (currentGeneration !== generation) {
      throw new Error("Consulta invalidada.");
    }

    if (response.status === 401) {
      clearWorkspaceCache();
      window.location.replace("/");
      throw new Error("Sessao expirada.");
    }

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error("Falha ao carregar dados.");
    }

    if (
      currentGeneration !== generation ||
      owner !== ownerId
    ) {
      throw new Error("Consulta invalidada.");
    }

    entry = {
      data: result.data,
      expiresAt: Date.now() + CACHE_DURATION,
    };

    return result.data;
  })();

  pending = task;

  try {
    return await task;
  } finally {
    clearTimeout(timeout);

    if (pending === task) {
      pending = null;
      controller = null;
    }
  }
}

if (typeof window !== "undefined") {
  window.addEventListener(
    "pagehide",
    clearWorkspaceCache,
  );

  window.addEventListener("pageshow", event => {
    if (event.persisted) {
      clearWorkspaceCache();
      window.location.reload();
    }
  });
}