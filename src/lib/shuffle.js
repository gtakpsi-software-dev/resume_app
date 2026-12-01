"use client";

import { useCallback, useState } from "react";

const hash = (text) => {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};

const mulberry32 = (seed) => {
  let t = (seed + 0x6d2b79f5) | 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

export const shuffleKey = (seed, id) => mulberry32(hash(`${seed}:${id}`));

const newSeed = () => Math.floor(Math.random() * 4294967295) + 1;

const storageKey = (name) => `shuffle-seed:${name}`;

const readSeed = (name) => {
  try {
    const saved = Number(sessionStorage.getItem(storageKey(name)));
    if (Number.isInteger(saved) && saved > 0) return saved;
  } catch {}
  return null;
};

const saveSeed = (name, seed) => {
  try {
    sessionStorage.setItem(storageKey(name), String(seed));
  } catch {}
  return seed;
};

export function useShuffleSeed(name) {
  const [seed, setSeed] = useState(() => (typeof window === "undefined" ? 1 : readSeed(name) || saveSeed(name, newSeed())));
  const reshuffle = useCallback(() => setSeed(saveSeed(name, newSeed())), [name]);
  return [seed, reshuffle];
}
