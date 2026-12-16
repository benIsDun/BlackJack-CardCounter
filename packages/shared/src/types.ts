export type Suit = 'spades' | 'hearts' | 'diamonds' | 'clubs';
export type Rank = 'A' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10' | 'J' | 'Q' | 'K';

export const SUITS: Suit[] = ['spades', 'hearts', 'diamonds', 'clubs'];
export const RANKS: Rank[] = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

export type SuitColor = 'red' | 'black';
export type SuitMeta = { symbol: string; color: SuitColor };

export type Status =
  | 'playing'
  | 'player_bust'
  | 'dealer_bust'
  | 'player_blackjack'
  | 'dealer_blackjack'
  | 'push'
  | 'player_win'
  | 'dealer_win';

export const STATUSES: Status[] = [
  'playing',
  'player_bust',
  'dealer_bust',
  'player_blackjack',
  'dealer_blackjack',
  'push',
  'player_win',
  'dealer_win',
];

export interface Card {
  rank: Rank;
  suit: Suit;
}

export type PlayerKind = 'human' | 'bot';

export interface TablePlayer {
  id: string;
  name: string;
  kind: PlayerKind;
}

export interface HandState {
  player: Card[];
  dealer: Card[];
  playerTotal: number;
  dealerTotal: number;
  status: Status;
  balance: number;
  bet: number;
}

export const SUIT_META: Record<Suit, SuitMeta> = {
  spades: { symbol: '\u2660', color: 'black' },
  hearts: { symbol: '\u2665', color: 'red' },
  diamonds: { symbol: '\u2666', color: 'red' },
  clubs: { symbol: '\u2663', color: 'black' },
};

export type DoubleConstraint =
  | { kind: 'any_two' }
  | { kind: 'totals'; totals: number[] }
  | { kind: 'range'; min: number; max: number };

export interface SplitRules {
  enabled: boolean;
  requireSameRank: boolean;
  allowMixedTenValueSplit: boolean;
  maxHands: number;
  allowResplitNonAces: boolean;
  allowResplitAces: boolean;
  splitAces: {
    oneCardOnly: boolean;
    allowHit: boolean;
    allowDouble: boolean;
  };
  blackjackAfterSplitCountsAs: 'blackjack' | '21';
}

export interface DoubleRules {
  enabled: boolean;
  constraint: DoubleConstraint;
  allowAfterSplit: boolean;
  allowAfterHit: boolean;
  draws: 1;
}

export interface BlackjackRules {
  split: SplitRules;
  double: DoubleRules;
}

export type ActionType = 'hit' | 'stand' | 'double' | 'split';
export type HandStatus = 'playing' | 'stood' | 'bust' | 'blackjack';
export type RoundPhase = 'player' | 'dealer' | 'settled';

export interface PlayerHand {
  id: string;
  playerId: string;
  cards: Card[];
  total: number;
  status: HandStatus;
  bet: number;
  isSplitAces: boolean;
  isBlackjack: boolean;
  wasSplit: boolean;
}

export interface ShoeInfo {
  decks: number;
  total: number;
  remaining: number;
  percent: number;
}

export interface CountInfo {
  system: 'hi_lo';
  runningCount: number;
  decksRemaining: number;
  trueCount: number;
}

export interface DealerState {
  // While the hole card is hidden, both fields refer only to the exposed upcard.
  cards: Card[];
  total: number;
  revealHole: boolean;
}

export interface RoundHandResult {
  handId: string;
  playerId: string;
  status: Status;
  bet: number;
  payout: number;
}

export interface RoundState {
  roundId: string;
  balance: number;
  baseBet: number;
  players: TablePlayer[];
  playerOrder?: string[]; // right-to-left player ids for dealing/acting/seating
  hands: PlayerHand[];
  dealer: DealerState;
  activeHandId: string | null;
  handTurnOrder?: string[]; // ordered hand ids (right-to-left) for turn/deal flow
  phase: RoundPhase;
  allowedActions: ActionType[];
  rules: BlackjackRules;
  results: RoundHandResult[] | null;
  shoe: ShoeInfo;
  count: CountInfo;
}

export type GameEvent =
  | { type: 'deal_player'; handId: string; card: Card; total: number; count: CountInfo }
  | { type: 'deal_dealer'; card: Card; total: number; count: CountInfo }
  | { type: 'reveal_hole'; card: Card; total: number; count: CountInfo }
  | { type: 'hand_split'; fromHandId: string; newHandId: string }
  | { type: 'hand_status'; handId: string; status: HandStatus; total: number }
  | { type: 'round_settled'; results: RoundHandResult[]; balance: number; dealerTotal: number; count: CountInfo };

export interface RoundResponse {
  state: RoundState;
  events: GameEvent[];
  shuffled: boolean;
}
