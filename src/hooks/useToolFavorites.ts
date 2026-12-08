"use client";

import { useCallback, useSyncExternalStore } from "react";

const STORAGE_KEY = "runady_tool_favorites_v1";
const EVENT = "runady:tool-favorites-change";

const EMPTY_SET: ReadonlySet<string> = new Set();

let cachedSnapshot: ReadonlySet<string> | null = null;

function readFromStorage(): ReadonlySet<string> {
  if (typeof window === "undefined") return EMPTY_SET;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_SET;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? new Set(parsed.filter((x): x is string => typeof x === "string"))
      : EMPTY_SET;
  } catch {
    return EMPTY_SET;
  }
}

function getSnapshot(): ReadonlySet<string> {
  if (cachedSnapshot === null) cachedSnapshot = readFromStorage();
  return cachedSnapshot;
}

function getServerSnapshot(): ReadonlySet<string> {
  return EMPTY_SET;
}

function subscribe(onChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handleStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) {
      cachedSnapshot = readFromStorage();
      onChange();
    }
  };
  const handleCustom = () => {
    cachedSnapshot = readFromStorage();
    onChange();
  };
  window.addEventListener("storage", handleStorage);
  window.addEventListener(EVENT, handleCustom);
  return () => {
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener(EVENT, handleCustom);
  };
}

function writeToStorage(set: ReadonlySet<string>) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify([...set]));
    cachedSnapshot = set;
    window.dispatchEvent(new CustomEvent(EVENT));
  } catch {
    // localStorage can throw in private mode — silently degrade.
  }
}

/**
 * Per-user catalog favorites. Persisted to localStorage; stays in-sync
 * across hook instances on the same tab via a custom event, and across
 * tabs via the native `storage` event. SSR-safe via useSyncExternalStore.
 */
export function useToolFavorites() {
  const favorites = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const toggle = useCallback((id: string) => {
    const next = new Set(getSnapshot());
    if (next.has(id)) next.delete(id);
    else next.add(id);
    writeToStorage(next);
  }, []);

  const isFavorite = useCallback((id: string) => favorites.has(id), [favorites]);

  return { favorites, isFavorite, toggle };
}
