import { BlackjackGame } from "@shared/game";
import type { ActionType, RoundResponse } from "@shared/types";

export type DealOptions = { bet: number; decks: number; bots: number; reshuffle: boolean };

interface Table {
  start(options: DealOptions): Promise<RoundResponse>;
  act(roundId: string, action: ActionType, handId: string): Promise<RoundResponse>;
  recover?(): Promise<RoundResponse>;
}

// A practice session belongs to one tab. The optional API keeps the private shoe
// on the server. Both versions run exactly the same rules.
export function createTable(baseUrl: string = import.meta.env.VITE_API_URL ?? ""): Table {
  if (!baseUrl.trim()) {
    const game = new BlackjackGame();
    return {
      start: async ({ bet, decks, reshuffle, bots }) => game.startRound(bet, decks, reshuffle, bots),
      act: async (id, action, handId) => game.act(id, action, handId),
    };
  }

  let sessionId: string | undefined;
  async function post(path: string, body: object) {
    const res = await fetch(baseUrl.replace(/\/+$/, "") + "/game/" + path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...body, sessionId }),
      signal: AbortSignal.timeout(10000),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || "The table is unavailable.");
    sessionId = data.sessionId;
    return data as RoundResponse;
  }
  return {
    start: (options) => post("rounds", options),
    act: (id, action, handId) => post("rounds/" + encodeURIComponent(id) + "/actions", { action, handId }),
    get recover() {
      return sessionId ? () => post("state", {}) : undefined;
    },
  };
}
