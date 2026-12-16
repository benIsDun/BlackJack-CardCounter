import { DEFAULT_DECKS, handInfo } from './shoe';
import type { ActionType, Card, Rank } from './types';

function shouldSplit(rank: Rank, up: number, decks: number): boolean {
  switch (rank) {
    case 'A':
    case '8':
      return true;
    case '9':
      return up <= 9 && up !== 7;
    case '7':
      return up <= (decks <= 2 ? 8 : 7);
    case '3':
      return up <= (decks === 1 ? 8 : 7);
    case '2':
      return up <= 7;
    case '6':
      return up <= (decks <= 2 ? 7 : 6);
    case '4':
      return up >= (decks === 1 ? 4 : 5) && up <= 6;
    default:
      return false;
  }
}

function doubleSoft(total: number, up: number, decks: number): boolean {
  if (up > 6) return false;
  if (total === 12) return up >= (decks <= 2 ? 5 : 6);
  if (total <= 14) return up >= (decks === 1 ? 4 : 5);
  if (total <= 16) return up >= 4;
  if (total === 17) return up >= (decks === 1 ? 2 : 3);
  if (total === 18) return up >= 3;
  return total === 19 && decks === 1 && up === 6;
}

/**
 * S17, double after split, no surrender. Use the multi-deck chart from three
 * decks up. See https://wizardofodds.com/games/blackjack/strategy/4-decks/
 * and the corresponding 1-deck and 2-decks charts.
 */
export function basicStrategy(
  cards: Card[], dealerUpcard: Card, legal: ActionType[], decks = DEFAULT_DECKS,
): ActionType {
  const { total, soft } = handInfo(cards);
  const up = handInfo([dealerUpcard]).total;
  if (legal.includes('split') && shouldSplit(cards[0].rank, up, decks)) return 'split';

  if (soft) {
    if (legal.includes('double') && doubleSoft(total, up, decks)) return 'double';
    if (total === 18 && (up <= 8 || (up === 11 && decks <= 2))) return 'stand';
    return total >= 19 ? 'stand' : 'hit';
  }

  if (legal.includes('double')) {
    if (total === 11 && (up <= 10 || decks <= 2)) return 'double';
    if (total === 10 && up <= 9) return 'double';
    if (total === 9 && up >= (decks <= 2 ? 2 : 3) && up <= 6) return 'double';
    if (total === 8 && decks === 1 && (up === 5 || up === 6)) return 'double';
  }
  if (decks === 1 && up === 10 && cards.length === 2 && cards.every((c) => c.rank === '7')) return 'stand';
  if (total >= 17 || (total >= 13 && up <= 6)) return 'stand';
  if (total === 12 && up >= 4 && up <= 6) return 'stand';
  return 'hit';
}
