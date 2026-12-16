import { handInfo, CARDS_PER_DECK } from "@shared/game";
import type { RoundResponse, RoundState } from "@shared/types";

// Produce only what has been exposed at each step. In particular, neither
// the dealer's final total nor the payout is visible during the opening deal.
export function playback(previous: RoundState | null, response: RoundResponse): RoundState[] {
  const { state, events } = response;
  if (!events.length) return [state];
  const sameRound = previous?.roundId === state.roundId;
  const hands = state.hands.map((hand) => {
    const old = sameRound && previous.hands.find((h) => h.id === hand.id);
    return old ? { ...old, cards: [...old.cards], bet: hand.bet }
      : { ...hand, cards: [], total: 0, status: "playing" as const, isBlackjack: false };
  });
  const dealer = sameRound ? { ...previous.dealer, cards: [...previous.dealer.cards] }
    : { cards: [], total: 0, revealHole: false };
  const balance = state.balance - (state.results ?? []).reduce((sum, r) =>
    sum + (r.playerId === "you" ? r.payout : 0), 0);
  const frames: RoundState[] = [];

  for (const event of events) {
    switch (event.type) {
      case "hand_split": {
        const source = hands.find((h) => h.id === event.fromHandId)!;
        const other = hands.find((h) => h.id === event.newHandId)!;
        other.cards.push(source.cards.pop()!);
        source.total = handInfo(source.cards).total;
        other.total = handInfo(other.cards).total;
        continue;
      }
      case "deal_player": {
        const hand = hands.find((h) => h.id === event.handId)!;
        hand.cards.push(event.card);
        hand.total = event.total;
        break;
      }
      case "deal_dealer":
      case "reveal_hole":
        if (event.type === "reveal_hole") dealer.revealHole = true;
        dealer.cards.push(event.card);
        dealer.total = event.total;
        break;
      case "hand_status": {
        const hand = hands.find((h) => h.id === event.handId)!;
        hand.status = event.status;
        hand.isBlackjack = event.status === "blackjack";
        continue;
      }
      case "round_settled":
        continue;
    }
    const remaining = Math.round(event.count.decksRemaining * CARDS_PER_DECK);
    frames.push({
      ...state, dealer: { ...dealer, cards: [...dealer.cards] },
      hands: hands.filter((h) => h.cards.length).map((h) => ({ ...h, cards: [...h.cards] })),
      count: event.count,
      shoe: { ...state.shoe, remaining, percent: Math.round(remaining * 100 / state.shoe.total) },
      balance, phase: dealer.revealHole ? "dealer" : "player", activeHandId: null,
      results: null, allowedActions: [],
    });
  }
  // The last visible card and the final state are the same step.
  if (frames.length) frames.pop();
  return [...frames, state];
}
