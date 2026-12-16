import { handInfo, Shoe, shuffleCards } from './shoe';
import { basicStrategy } from './strategy';
import type {
  ActionType, BlackjackRules, Card, GameEvent, PlayerHand, RoundHandResult,
  RoundResponse, RoundState, Status, TablePlayer,
} from './types';

export { CARDS_PER_DECK, DEFAULT_DECKS, countInfo, handInfo, hiLoValue, shuffledShoe } from './shoe';
export { basicStrategy } from './strategy';

export const STARTING_BALANCE = 1000;
const USER = 'you';
const RULES: BlackjackRules = {
  split: {
    enabled: true,
    requireSameRank: true,
    allowMixedTenValueSplit: false,
    maxHands: 4,
    allowResplitNonAces: true,
    allowResplitAces: false,
    splitAces: { oneCardOnly: true, allowHit: false, allowDouble: false },
    blackjackAfterSplitCountsAs: '21',
  },
  double: {
    enabled: true,
    constraint: { kind: 'any_two' },
    allowAfterSplit: true,
    allowAfterHit: false,
    draws: 1,
  },
};

export class GameError extends Error {
  constructor(message: string, readonly kind: 'input' | 'conflict' = 'conflict') {
    super(message);
    this.name = 'GameError';
  }
}

function roundId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function tablePlayers(bots: number): TablePlayer[] {
  const players: TablePlayer[] = [];
  for (let n = 1; n <= bots; n++) {
    players.push({ id: 'bot-' + n, name: 'Player ' + n, kind: 'bot' });
  }
  // All hands and turn order follow the same right-to-left seating order.
  players.splice(Math.floor(bots / 2), 0, { id: USER, name: 'You', kind: 'human' });
  return players;
}

function emptyHand(id: string, playerId: string, bet: number): PlayerHand {
  return {
    id, playerId, bet, cards: [], total: 0, status: 'playing',
    isSplitAces: false, wasSplit: false, isBlackjack: false,
  };
}

function outcome(hand: PlayerHand, dealer: RoundState['dealer']): Status {
  if (hand.status === 'bust') return 'player_bust';
  if (dealer.total === 21 && dealer.cards.length === 2) return hand.isBlackjack ? 'push' : 'dealer_blackjack';
  if (hand.isBlackjack) return 'player_blackjack';
  if (dealer.total > 21) return 'dealer_bust';
  if (hand.total === dealer.total) return 'push';
  return hand.total > dealer.total ? 'player_win' : 'dealer_win';
}

function resultFor(hand: PlayerHand, dealer: RoundState['dealer']): RoundHandResult {
  const status = outcome(hand, dealer);
  const { bet, playerId } = hand;
  let payout = 0;
  if (status === 'push') payout = bet;
  if (status === 'player_blackjack') payout = bet * 2.5;
  if (status === 'player_win' || status === 'dealer_bust') payout = bet * 2;
  return { handId: hand.id, playerId, status, bet, payout };
}

/** One practice session, retaining only the current round and its shoe. */
export class BlackjackGame {
  private readonly shoe: Shoe;
  private current: { state: RoundState; hole: Card } | null = null;

  constructor(shuffle: (cards: Card[]) => void = shuffleCards) {
    this.shoe = new Shoe(shuffle);
  }

  getState(): RoundState | null {
    return this.current ? structuredClone(this.current.state) : null;
  }

  startRound(bet: number, decks = this.shoe.decks, reshuffle = false, bots = 0): RoundResponse {
    if (!Number.isSafeInteger(bet) || bet < 1) {
      throw new GameError('Enter a whole-number bet of at least $1.', 'input');
    }
    if (!Number.isInteger(decks) || decks < 1 || decks > 8) {
      throw new GameError('Choose between 1 and 8 decks.', 'input');
    }
    if (!Number.isInteger(bots) || bots < 0 || bots > 6) {
      throw new GameError('Choose between 0 and 6 additional players.', 'input');
    }
    if (typeof reshuffle !== 'boolean') throw new GameError('Reshuffle must be true or false.', 'input');
    const previous = this.current?.state;
    if (previous && previous.phase !== 'settled') throw new GameError('Finish the current round first.');
    const balance = previous?.balance ?? STARTING_BALANCE;
    if (bet > balance) throw new GameError('Your bet exceeds your available balance.');

    const players = tablePlayers(bots);
    const id = roundId();
    const shuffled = this.shoe.prepare(decks, reshuffle, players.length);
    const hands = players.map((player) => emptyHand(id + '-' + player.id, player.id, bet));
    const state: RoundState = {
      roundId: id,
      baseBet: bet,
      balance: balance - bet,
      players,
      playerOrder: players.map((player) => player.id),
      hands,
      dealer: { cards: [], total: 0, revealHole: false },
      activeHandId: null,
      phase: 'player',
      allowedActions: [],
      rules: RULES,
      results: null,
      shoe: this.shoe.info,
      count: this.shoe.count,
    };

    const events: GameEvent[] = [];
    for (const hand of hands) this.dealPlayer(hand, events);
    this.dealDealer(state, events);
    for (const hand of hands) this.dealPlayer(hand, events);
    // Keep the hole card out of public state, including the dealer's total.
    const hole = this.shoe.draw();
    this.current = { state, hole };
    return this.advance(state, hole, events, shuffled);
  }

  act(roundId: string, action: ActionType, handId?: string): RoundResponse {
    if (typeof roundId !== 'string' || !roundId || (handId !== undefined && (typeof handId !== 'string' || !handId))) {
      throw new GameError('Round and hand IDs must be nonempty strings.', 'input');
    }
    if (!['hit', 'stand', 'double', 'split'].includes(action)) {
      throw new GameError('Unknown blackjack action.', 'input');
    }
    if (roundId !== this.current?.state.roundId) throw new GameError('This round is no longer active.');
    const { state, hole } = this.current;
    const hand = state.hands.find((candidate) => candidate.id === state.activeHandId);
    if (!hand || state.phase !== 'player') throw new GameError('This round is already over.');
    if (handId !== undefined && handId !== hand.id) throw new GameError('That hand is not active.');
    if (!state.allowedActions.includes(action)) throw new GameError('That action is unavailable for this hand.');

    const events: GameEvent[] = [];
    this.play(state, hand, action, events);
    return this.advance(state, hole, events, false);
  }

  private legalActions(state: RoundState, hand: PlayerHand): ActionType[] {
    const legal: ActionType[] = ['hit', 'stand'];
    if (hand.cards.length !== 2 || (hand.playerId === USER && hand.bet > state.balance)) return legal;
    legal.push('double');
    const ownHands = state.hands.filter((other) => other.playerId === hand.playerId);
    if (hand.cards[0].rank === hand.cards[1].rank && ownHands.length < RULES.split.maxHands
      && this.shoe.canAccommodate(state.hands.length + 1)) {
      legal.push('split');
    }
    return legal;
  }

  private play(state: RoundState, hand: PlayerHand, action: ActionType, events: GameEvent[]): void {
    if (action === 'stand') {
      hand.status = 'stood';
      events.push({ type: 'hand_status', handId: hand.id, status: hand.status, total: hand.total });
      return;
    }
    if (action === 'hit') {
      this.dealPlayer(hand, events);
      return;
    }

    if (hand.playerId === USER) state.balance -= hand.bet;
    if (action === 'double') {
      hand.bet *= 2;
      this.dealPlayer(hand, events, true);
      return;
    }

    // The original cards were already counted. Move one before exposing replacements.
    const other = emptyHand(state.roundId + '-split-' + state.hands.length, hand.playerId, hand.bet);
    other.cards = hand.cards.splice(1);
    hand.wasSplit = other.wasSplit = true;
    hand.isSplitAces = other.isSplitAces = hand.cards[0].rank === 'A';
    state.hands.splice(state.hands.indexOf(hand) + 1, 0, other);
    events.push({ type: 'hand_split', fromHandId: hand.id, newHandId: other.id });
    this.dealPlayer(hand, events);
    this.dealPlayer(other, events);
  }

  private dealPlayer(hand: PlayerHand, events: GameEvent[], doubled = false): void {
    const card = this.shoe.draw();
    hand.cards.push(card);
    hand.total = handInfo(hand.cards).total;
    hand.isBlackjack = !hand.wasSplit && hand.cards.length === 2 && hand.total === 21;
    if (hand.isBlackjack) hand.status = 'blackjack';
    else if (hand.total > 21) hand.status = 'bust';
    else if (hand.total === 21 || doubled || hand.isSplitAces) hand.status = 'stood';
    events.push({ type: 'deal_player', handId: hand.id, card, total: hand.total, count: this.shoe.expose(card) });
    if (hand.status !== 'playing') {
      events.push({ type: 'hand_status', handId: hand.id, status: hand.status, total: hand.total });
    }
  }

  private dealDealer({ dealer }: RoundState, events: GameEvent[], hole?: Card): void {
    const card = hole ?? this.shoe.draw();
    if (hole) dealer.revealHole = true;
    dealer.cards.push(card);
    dealer.total = handInfo(dealer.cards).total;
    events.push({ type: hole ? 'reveal_hole' : 'deal_dealer', card, total: dealer.total, count: this.shoe.expose(card) });
  }

  // Advance through automatic turns until a human decision or a completed round.
  private advance(state: RoundState, hole: Card, events: GameEvent[], shuffled: boolean): RoundResponse {
    const upcard = state.dealer.cards[0];
    const dealerNatural = handInfo([upcard, hole]).total === 21;
    state.activeHandId = null;
    state.allowedActions = [];
    while (!dealerNatural) {
      const hand = state.hands.find((candidate) => candidate.status === 'playing');
      if (!hand) break;
      const legal = this.legalActions(state, hand);
      if (hand.playerId === USER) {
        state.activeHandId = hand.id;
        state.allowedActions = legal;
        break;
      }
      this.play(state, hand, basicStrategy(hand.cards, upcard, legal, this.shoe.decks), events);
    }

    if (!state.activeHandId) this.finish(state, hole, events);
    state.handTurnOrder = state.hands.map((hand) => hand.id);
    state.shoe = this.shoe.info;
    state.count = this.shoe.count;
    // Neither a later action nor consumer edits should change a previous response.
    return structuredClone({ state, events, shuffled });
  }

  private finish(state: RoundState, hole: Card, events: GameEvent[]): void {
    this.dealDealer(state, events, hole);
    // Reveal once for counting practice, but never draw out against only naturals/busts.
    const needsComparison = state.hands.some((hand) => hand.status === 'stood');
    while (needsComparison && state.dealer.total < 17) this.dealDealer(state, events);
    state.phase = 'settled';
    state.results = state.hands.map((hand) => {
      if (hand.status === 'playing') hand.status = 'stood'; // Dealer peeked a blackjack.
      const result = resultFor(hand, state.dealer);
      if (hand.playerId === USER) state.balance += result.payout;
      return result;
    });
    events.push({
      type: 'round_settled',
      results: state.results,
      balance: state.balance,
      dealerTotal: state.dealer.total,
      count: this.shoe.count,
    });
  }
}
