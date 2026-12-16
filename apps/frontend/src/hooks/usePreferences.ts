import { useEffect, useState } from "react";
import { DEFAULT_DECKS } from "@shared/game";

const defaults = {
  decks: DEFAULT_DECKS, bots: 0, autoDeal: false, delay: 4000, speed: 280,
  showCount: true, showShoe: true, dealerTotal: true, playerTotals: true,
};
export type Preferences = typeof defaults;
export type Update = (patch: Partial<Preferences>) => void;
const key = "blackjack.preferences.v1";

export function loadPreferences(): Preferences {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? "null");
    const result = { ...defaults };
    for (const name of ["showCount", "showShoe", "dealerTotal", "playerTotals", "autoDeal"] as const) {
      if (typeof saved?.[name] === "boolean") result[name] = saved[name];
    }
    for (const [name, min, max] of [
      ["decks", 1, 8], ["bots", 0, 6], ["delay", 1000, 15000], ["speed", 0, 2000],
    ] as const) {
      if (Number.isInteger(saved?.[name]) && saved[name] >= min && saved[name] <= max) result[name] = saved[name];
    }
    return result;
  } catch {
    return defaults;
  }
}

export function usePreferences() {
  const [prefs, set] = useState(loadPreferences);
  useEffect(() => {
    try { localStorage.setItem(key, JSON.stringify(prefs)); } catch { /* Private storage may be off. */ }
  }, [prefs]);
  const update: Update = (patch) => set((old) => ({ ...old, ...patch }));
  return { prefs, update };
}
