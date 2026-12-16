import { RANKS, SUITS } from './types';
import type { Card, CountInfo, ShoeInfo } from './types';

export const CARDS_PER_DECK = SUITS.length * RANKS.length;
export const DEFAULT_DECKS = 4;

export function handInfo(cards: Card[]): { total: number; soft: boolean } {
  let total = 0;
  let ace = false;
  for (const { rank } of cards) {
    if (rank === 'A') ace = true;
    total += rank === 'A' ? 1 : Number(rank) || 10;
  }
  const soft = ace && total + 10 <= 21;
  return { total: soft ? total + 10 : total, soft };
}

export function hiLoValue({ rank }: Card): number {
  if (['2', '3', '4', '5', '6'].includes(rank)) return 1;
  if (['7', '8', '9'].includes(rank)) return 0;
  return -1;
}

export function countInfo(runningCount: number, cardsRemaining: number): CountInfo {
  // Round only at the end. Scaling the numerator first keeps exact ties such
  // as 3 / (80 / 52) = 1.95 symmetric and stable for both signs.
  const tenths = cardsRemaining ? Math.round(Math.abs(runningCount) * CARDS_PER_DECK * 10 / cardsRemaining) : 0;
  return {
    system: 'hi_lo',
    runningCount,
    decksRemaining: Math.round(cardsRemaining * 100 / CARDS_PER_DECK) / 100,
    trueCount: tenths ? Math.sign(runningCount) * tenths / 10 : 0,
  };
}

export function shuffleCards(cards: Card[]): void {
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
}

export function shuffledShoe(decks: number, shuffle = shuffleCards): Card[] {
  if (!Number.isInteger(decks) || decks < 1 || decks > 8) {
    throw new RangeError('Choose between 1 and 8 decks.');
  }
  const cards: Card[] = [];
  for (let i = 0; i < decks; i++) {
    for (const suit of SUITS) {
      for (const rank of RANKS) cards.push({ suit, rank });
    }
  }
  shuffle(cards);
  return cards;
}

// Before their final card, players have at most 20 and the dealer at most 16.
// Count the cheapest possible cards that can fit under that combined total,
// then reserve one final card per hand. This bound never peeks at the shoe.
function roundReserve(decks: number, playerHands: number): number {
  let budget = playerHands * 20 + 16;
  let cards = playerHands + 1;
  for (let value = 1; value <= 10 && budget >= value; value++) {
    const copies = SUITS.length * decks * (value === 10 ? 4 : 1);
    const used = Math.min(copies, Math.floor(budget / value));
    cards += used;
    budget -= used * value;
  }
  return cards;
}

export class Shoe {
  decks = DEFAULT_DECKS;
  private cards: Card[] = [];
  private runningCount = 0;
  private openingSize = 0;

  constructor(private readonly shuffle: (cards: Card[]) => void) {}

  prepare(decks: number, reshuffle: boolean, players: number): boolean {
    const cut = decks * CARDS_PER_DECK / 4;
    // Leave room for at least one split even at a full one-deck table.
    const reserve = roundReserve(decks, players + 1);
    const shuffled = reshuffle || this.decks !== decks || this.cards.length <= cut || this.cards.length < reserve;
    if (shuffled) {
      this.cards = shuffledShoe(decks, this.shuffle);
      this.decks = decks;
      this.runningCount = 0;
    }
    this.openingSize = this.cards.length;
    return shuffled;
  }

  canAccommodate(playerHands: number): boolean {
    return this.openingSize >= roundReserve(this.decks, playerHands);
  }

  draw(): Card {
    const card = this.cards.pop();
    if (!card) throw new Error('Shoe exhausted during a round.');
    return card;
  }

  // A face-down card leaves the shoe immediately, but is counted only on reveal.
  expose(card: Card): CountInfo {
    this.runningCount += hiLoValue(card);
    return this.count;
  }

  get count(): CountInfo {
    return countInfo(this.runningCount, this.cards.length);
  }

  get info(): ShoeInfo {
    const total = this.decks * CARDS_PER_DECK;
    const remaining = this.cards.length;
    return { decks: this.decks, total, remaining, percent: Math.round(remaining / total * 100) };
  }
}
