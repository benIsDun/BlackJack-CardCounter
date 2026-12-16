import { useCallback, useEffect, useRef, useState } from "react";
import { basicStrategy } from "@shared/game";
import type { ActionType, RoundResponse, RoundState } from "@shared/types";
import { createTable } from "../lib/api";
import { emptySession, recordRound } from "../utils/blackjack";
import { playback } from "../utils/playback";
import type { Preferences } from "./usePreferences";

export const actions = { hit: "Hit", stand: "Stand", double: "Double", split: "Split" };
export const keys = { hit: "H", stand: "S", double: "D", split: "P" };

export function useBlackjackGame(prefs: Preferences, paused: boolean, editing: boolean) {
  const [table] = useState(() => createTable());
  const [state, setState] = useState<RoundState | null>(null);
  const [pending, setPending] = useState<RoundState[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [session, setSession] = useState(emptySession);
  const [bet, setBet] = useState(10);
  const [shuffle, setShuffle] = useState(false);
  const [newShoe, setNewShoe] = useState(false);
  const [hint, setHint] = useState(false);
  const started = useRef(false);
  const lock = useRef(false);
  const busy = loading || pending.length > 0;
  const settled = state?.phase === "settled";
  const busted = settled && state.balance < 1;
  const { decks, bots, speed, autoDeal, delay } = prefs;

  const present = useCallback((frames: RoundState[]) => {
    const [next, ...rest] = frames;
    setState(next);
    setPending(rest);
    if (rest.length === 0) {
      lock.current = false;
      if (next.phase === "settled") {
        setSession((previous) => recordRound(previous, next));
        setBet((value) => Math.min(value, Math.max(1, Math.floor(next.balance))));
      }
    }
  }, []);

  const run = useCallback(async (request: () => Promise<RoundResponse>) => {
    if (lock.current) return;
    lock.current = true;
    setError("");
    setLoading(true);
    setHint(false);
    try {
      const response = await request();
      if (state?.roundId !== response.state.roundId) {
        setNewShoe(Boolean(state && (response.shuffled || response.state.shoe.remaining > state.shoe.remaining)));
        setShuffle(false);
      }
      present(speed === 0 ? [response.state] : playback(state, response));
    } catch (cause) {
      lock.current = false;
      setError(cause instanceof Error && !(cause instanceof TypeError) ? cause.message : "Could not reach the table.");
    } finally {
      setLoading(false);
    }
  }, [state, speed, present]);

  useEffect(() => {
    if (paused || !pending.length) return;
    const timer = window.setTimeout(() => present(speed === 0 ? pending.slice(-1) : pending), speed);
    return () => clearTimeout(timer);
  }, [pending, paused, present, speed]);

  const deal = useCallback(() => {
    if ((!state || settled) && !busted) void run(() => table.start({ bet, decks, bots, reshuffle: shuffle }));
  }, [table, run, bet, decks, bots, shuffle, state, settled, busted]);

  useEffect(() => {
    if (!started.current) {
      started.current = true;
      deal();
    }
  }, [deal]);

  const act = useCallback((action: ActionType) => {
    if (!state?.activeHandId || !state.allowedActions.includes(action) || error) return;
    const handId = state.activeHandId;
    void run(() => table.act(state.roundId, action, handId));
  }, [run, state, table, error]);

  const automatic = autoDeal && settled && !paused && !editing && !busy && !busted && !error;
  useEffect(() => {
    if (!automatic) return;
    const timer = window.setTimeout(deal, delay);
    return () => clearTimeout(timer);
  }, [automatic, delay, deal]);

  useEffect(() => {
    if (paused || busy || error) return;
    function handleKey(event: KeyboardEvent) {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey ||
        (event.target instanceof HTMLElement && event.target.closest("input, select, textarea, [contenteditable]"))) return;
      const key = event.key.toUpperCase();
      const action = (Object.keys(keys) as ActionType[]).find((name) => keys[name] === key);
      if (action) act(action);
      if (event.key === "Enter" && !(event.target instanceof HTMLButtonElement)) deal();
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [paused, busy, error, act, deal]);

  const active = state?.hands.find((hand) => hand.id === state.activeHandId);
  const suggested = active && state && hint ? actions[basicStrategy(active.cards, state.dealer.cards[0], state.allowedActions, state.shoe.decks)] : null;
  const recover = () => table.recover ? void run(table.recover) : deal();

  return { state, busy, error, session, settled, busted, bet, setBet, shuffle, setShuffle, newShoe,
    deal, act, recover, automatic, suggested, toggleHint: () => setHint(!hint) };
}

export type Game = ReturnType<typeof useBlackjackGame>;
