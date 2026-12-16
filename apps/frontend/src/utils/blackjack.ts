import type { RoundHandResult, RoundState, Status } from "@shared/types";

const dollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
export const money = (value: number) => dollars.format(value).replace(/\.00$/, "");
export const profit = (value: number) => (value > 0 ? "+" : "") + money(value);
export const signed = (n: number, decimals = 0) => (n > 0 ? "+" : "") + n.toFixed(decimals);
export const tone = (n: number) => n > 0 ? "positive" : n < 0 ? "negative" : "";
export const outcome: Record<Status, string> = {
  playing: "Your turn", player_blackjack: "Blackjack", dealer_blackjack: "Dealer blackjack",
  player_win: "You win", dealer_win: "Dealer wins", dealer_bust: "Dealer busts", player_bust: "You bust", push: "Push",
};
export const net = (results: RoundHandResult[]) =>
  results.reduce((sum, result) => sum + result.payout - result.bet, 0);

export function settlement(state: RoundState) {
  const results = state.results?.filter((r) => r.playerId === "you") ?? [];
  const change = net(results);
  const label = results.length === 1 ? outcome[results[0].status] : "Split hands";
  return { results, change, label };
}

export const emptySession = { won: 0, lost: 0, pushed: 0, net: 0, rounds: 0, history: [] as RoundState[] };
export function recordRound(session: typeof emptySession, state: RoundState) {
  if (state.phase !== "settled" || state.roundId === session.history[0]?.roundId) return session;
  const { results, change } = settlement(state);
  const next = { ...session, rounds: session.rounds + 1, net: session.net + change,
    history: [state, ...session.history.slice(0, 49)] };
  for (const { payout, bet } of results) {
    if (payout > bet) next.won++;
    else if (payout < bet) next.lost++;
    else next.pushed++;
  }
  return next;
}
