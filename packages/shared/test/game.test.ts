import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  BlackjackGame, GameError, basicStrategy, countInfo, handInfo, hiLoValue, shuffledShoe,
} from '../src/game';
import { RANKS } from '../src/types';
import type { ActionType, Card, Rank, RoundResponse } from '../src/types';

function cards(...ranks: Rank[]): Card[] {
  return ranks.map((rank) => ({ rank, suit: 'hearts' }));
}

// Stack actual cards on top of a complete shoe. Draws pop from the end.
function rigged(...draws: Rank[]): BlackjackGame {
  return new BlackjackGame((shoe) => {
    const top = draws.map((rank) => {
      const index = shoe.findIndex((card) => card.rank === rank);
      assert.ok(index >= 0, 'Fixture requested a card unavailable in this shoe.');
      return shoe.splice(index, 1)[0];
    });
    shoe.push(...top.reverse());
  });
}

function visibleEvents({ events }: RoundResponse) {
  return events.filter((event) => 'card' in event);
}

test('aces retain a soft total only while one ace can count as eleven', () => {
  assert.deepEqual(handInfo(cards('A', 'A', '5')), { total: 17, soft: true });
  assert.deepEqual(handInfo(cards('A', 'A', '5', 'Q')), { total: 17, soft: false });
  assert.deepEqual(handInfo(cards('A', 'A', 'A', '8')), { total: 21, soft: true });
  assert.deepEqual(handInfo(cards('10', 'J', 'K')), { total: 30, soft: false });
});

test('Hi-Lo is balanced in each deck and uses exact remaining decks for true count', () => {
  assert.deepEqual(cards(...RANKS).map(hiLoValue), [-1, 1, 1, 1, 1, 1, 0, 0, 0, -1, -1, -1, -1]);
  for (const decks of [1, 4, 8]) {
    const shoe = shuffledShoe(decks);
    assert.equal(shoe.length, decks * 52);
    assert.equal(shoe.reduce((sum, card) => sum + hiLoValue(card), 0), 0);
    const distinct = new Set(shoe.map(({ rank, suit }) => rank + suit));
    assert.equal(distinct.size, 52);
  }
  assert.deepEqual(countInfo(-4, 17), {
    system: 'hi_lo', runningCount: -4, decksRemaining: 0.33, trueCount: -12.2,
  });
  assert.equal(countInfo(3, 80).trueCount, 2);
  assert.equal(countInfo(-3, 80).trueCount, -2);
  assert.equal(countInfo(0, 0).trueCount, 0);
});

test('each count follows the newly exposed card and the private draw is absent from state and events', () => {
  const game = rigged('5', 'K', '6', '2', '5');
  const deal = game.startRound(10, 1);
  const { state } = deal;
  assert.deepEqual(visibleEvents(deal).map((e) => [e.card.rank, e.count.runningCount]), [['5', 1], ['K', 0], ['6', 1]]);
  assert.deepEqual(state.dealer.cards.map((c) => c.rank), ['K']);
  assert.equal(state.dealer.total, 10);
  assert.equal(state.dealer.revealHole, false);
  assert.equal(state.shoe.remaining, 48);
  assert.deepEqual(state.count, countInfo(1, 48));
  assert.equal(deal.shuffled, true);
  const done = game.act(state.roundId, 'stand');
  assert.deepEqual(visibleEvents(done).map((e) => [e.type, e.card.rank, e.count.runningCount]), [
    ['reveal_hole', '2', 2], ['deal_dealer', '5', 3],
  ]);
  assert.equal(done.state.shoe.remaining, 47);
  assert.deepEqual(done.state.count, countInfo(3, 47));
  assert.equal(done.state.dealer.revealHole, true);
  assert.equal(done.shuffled, false);
  assert.equal(state.dealer.cards.length, 1, 'old responses remain snapshots after settlement');
});

test('both naturals settle immediately, including 3:2 on an odd bet and natural pushes', () => {
  for (const { deal, status, balance } of [
    { deal: rigged('A', '5', 'K', '3'), status: 'player_blackjack', balance: 1016.5 },
    { deal: rigged('A', '10', 'K', 'A'), status: 'push', balance: 1000 },
    { deal: rigged('10', 'A', '9', 'Q'), status: 'dealer_blackjack', balance: 989 },
  ]) {
    const { state, events } = deal.startRound(11);
    assert.equal(state.phase, 'settled');
    assert.equal(state.activeHandId, null);
    assert.deepEqual(state.allowedActions, []);
    assert.equal(state.dealer.cards.length, 2);
    assert.equal(state.results?.[0].status, status);
    assert.equal(state.balance, balance);
    assert.equal(events.filter((e) => e.type === 'reveal_hole').length, 1);
    assert.equal(events.at(-1)?.type, 'round_settled');
    assert.throws(() => deal.act(state.roundId, 'hit'), GameError);
  }
});

test('dealer stands on soft 17, skips drawing against a bust, and pays a dealer bust', () => {
  const game = rigged('9', 'A', '9', '6', '10', '3', '6', '2', 'K', '10', '8', '9', '7', 'J');
  const first = game.act(game.startRound(10).state.roundId, 'stand');
  assert.equal(first.state.dealer.total, 17);
  assert.equal(first.state.dealer.cards.length, 2);
  assert.equal(first.state.results?.[0].status, 'player_win');
  const second = game.act(game.startRound(10).state.roundId, 'hit');
  assert.equal(second.state.dealer.total, 5);
  assert.equal(second.state.results?.[0].status, 'player_bust');
  const third = game.act(game.startRound(10).state.roundId, 'stand');
  assert.equal(third.state.results?.[0].status, 'dealer_bust');
  assert.equal(third.state.balance, 1010);
});

test('a double takes exactly one card, doubles the stake and pays a normal 21', () => {
  const game = rigged('6', '10', '5', 'J', 'K');
  const deal = game.startRound(500);
  const { state } = game.act(deal.state.roundId, 'double');
  assert.equal(state.hands[0].cards.length, 3);
  assert.equal(state.hands[0].isBlackjack, false);
  assert.equal(state.hands[0].status, 'stood');
  assert.equal(state.results?.[0].bet, 1000);
  assert.equal(state.results?.[0].payout, 2000);
  assert.equal(state.balance, 2000);
});

test('split aces get one card each and their 21 pays even money', () => {
  const game = rigged('A', '10', 'A', '8', 'K', '7');
  const opening = game.startRound(10);
  const split = game.act(opening.state.roundId, 'split');
  assert.equal(split.events[0].type, 'hand_split');
  assert.deepEqual(visibleEvents(split).map((e) => [e.card.rank, e.count.runningCount]), [
    ['K', -4], ['7', -4], ['8', -4],
  ]);
  assert.deepEqual(split.state.hands.map((h) => [h.total, h.isBlackjack, h.status]), [
    [21, false, 'stood'], [18, false, 'stood'],
  ]);
  assert.deepEqual(split.state.results?.map((r) => r.payout), [20, 10]);
  assert.equal(split.state.balance, 1010);
});

test('split hands act in order, skip automatic 21s, allow DAS and guard the active hand', () => {
  const game = rigged('10', '9', '10', '10', 'A', '3', '7');
  const { roundId } = game.startRound(10).state;
  const { state } = game.act(roundId, 'split');
  assert.equal(state.balance, 980);
  assert.equal(state.activeHandId, state.hands[1].id);
  assert.throws(() => game.act(roundId, 'stand', state.hands[0].id), GameError);
  assert.deepEqual(game.getState(), state);
  assert.ok(state.allowedActions.includes('double'));
  const done = game.act(roundId, 'double', state.hands[1].id);
  assert.deepEqual(done.state.results?.map((r) => [r.bet, r.payout]), [[10, 20], [20, 40]]);
  assert.equal(done.state.balance, 1030);
});

test('resplits stop at four, leave the same hand active and do not recount moved cards', () => {
  const game = rigged('8', '10', '8', '7', '8', '4', '8', '3', '8', '6');
  const { roundId, activeHandId } = game.startRound(10).state;
  for (let n = 2; n <= 4; n++) {
    const split = game.act(roundId, 'split');
    assert.equal(split.state.hands.length, n);
    assert.equal(split.state.activeHandId, activeHandId);
    assert.equal(split.state.count.runningCount, n - 2);
    assert.equal(visibleEvents(split).length, 2);
  }
  const state = game.getState()!;
  assert.deepEqual(state.handTurnOrder, state.hands.map((h) => h.id));
  assert.equal(state.allowedActions.includes('split'), false);
  assert.throws(() => game.act(roundId, 'split'), GameError);
  for (const hand of state.hands) game.act(roundId, 'stand', hand.id);
  assert.equal(game.getState()?.balance, 960);
});

test('bot actions before and after the player count cards but never change the human bankroll', () => {
  // Bot 1 doubles 11, human stands with 19 and Bot 2 hits 13 against a 10.
  const game = rigged('6', '10', '7', '10', '5', '9', '6', '7', '10', 'K');
  const { state } = game.startRound(10, 4, false, 2);
  assert.deepEqual(state.playerOrder, ['bot-1', 'you', 'bot-2']);
  assert.deepEqual(state.hands.map((h) => h.total), [21, 19, 13]);
  assert.equal(state.balance, 990);
  assert.equal(state.count.runningCount, 0);
  const { state: done } = game.act(state.roundId, 'stand');
  assert.equal(done.count.runningCount, -1);
  assert.deepEqual(done.results?.map((r) => r.payout), [40, 20, 0]);
  assert.equal(done.balance, 1010);
});

test('invalid requests and unplayable wagers leave the table unchanged', () => {
  const game = rigged('8', '10', '8', '8', '2');
  const badInput = (error: unknown) => error instanceof GameError && error.kind === 'input';
  for (const bet of [NaN, Infinity, -1, 0, 0.75, 1.5]) assert.throws(() => game.startRound(bet), badInput);
  assert.throws(() => game.startRound(10, 9), badInput);
  assert.throws(() => game.startRound(10, 1.5), badInput);
  assert.throws(() => game.startRound(10, 4, false, 7), badInput);
  assert.throws(() => game.startRound(10, 4, 'yes' as unknown as boolean), badInput);
  assert.throws(() => game.startRound(1001), GameError);
  assert.equal(game.getState(), null);
  const { state } = game.startRound(1000);
  assert.deepEqual(state.allowedActions, ['hit', 'stand']);
  assert.throws(() => game.act(state.roundId, 'bogus' as ActionType), badInput);
  assert.throws(() => game.act(state.roundId, 'split'), GameError);
  assert.throws(() => game.act(state.roundId, 'double'), GameError);
  assert.throws(() => game.act('wrong', 'stand'), GameError);
  assert.throws(() => game.startRound(1, 8, true), GameError);
  assert.deepEqual(game.getState(), state);
  game.act(state.roundId, 'stand');
  assert.equal(game.getState()?.balance, 0);
  assert.throws(() => game.startRound(1), GameError);
});

test('independent sessions and response edits cannot change each other or the game', () => {
  const game = rigged('2', '10', '4', '7', '6');
  const other = rigged('8', '2', '7', '3');
  const { state, events } = game.startRound(10);
  const original = game.getState()!;
  const second = other.startRound(40);
  state.hands[0].cards[0].rank = 'K';
  state.rules.split.maxHands = 1;
  state.allowedActions.length = 0;
  const [event] = events;
  if ('card' in event) event.card.rank = 'Q';
  assert.deepEqual(game.getState(), original);
  assert.throws(() => other.act(original.roundId, 'hit'), GameError);
  const hit = game.act(original.roundId, 'hit').state;
  assert.deepEqual(hit.allowedActions, ['hit', 'stand']);
  assert.equal(hit.hands[0].total, 12);
  assert.deepEqual(other.getState(), second.state);
});

test('continuing preserves count, fresh shoes reset count without resetting bankroll', () => {
  const game = rigged('2', '10', '3', '7', '4', '9', '6', '9');
  const deal = game.startRound(10, 2);
  const settled = game.act(deal.state.roundId, 'stand');
  assert.equal(settled.state.count.runningCount, 1);
  const next = game.startRound(10);
  assert.equal(next.shuffled, false);
  assert.equal(next.state.count.runningCount, 3);
  assert.throws(() => game.act(deal.state.roundId, 'hit'), GameError);
  game.act(next.state.roundId, 'stand');
  const manual = game.startRound(10, 2, true);
  assert.equal(manual.shuffled, true);
  assert.equal(manual.state.count.runningCount, 1);
  assert.equal(manual.state.shoe.remaining, 100);
  assert.equal(manual.state.balance, 970);
  game.act(manual.state.roundId, 'stand');
  const changed = game.startRound(10, 8);
  assert.equal(changed.shuffled, true);
  assert.equal(changed.state.shoe.remaining, 412);
  assert.equal(changed.state.count.runningCount, 1);
});

test('strategy uses S17, a soft 18 fallback and deck-specific decisions', () => {
  const six = cards('6')[0];
  const full: ActionType[] = ['hit', 'stand', 'double'];
  assert.equal(basicStrategy(cards('A', '7'), six, full), 'double');
  assert.equal(basicStrategy(cards('A', '4', '3'), six, ['hit', 'stand']), 'stand');
  assert.equal(basicStrategy(cards('A', '8'), six, full), 'stand');
  assert.equal(basicStrategy(cards('8', '8'), six, [...full, 'split']), 'split');
  assert.equal(basicStrategy(cards('6', '5'), cards('A')[0], full), 'hit');
  assert.equal(basicStrategy(cards('6', '5'), cards('A')[0], full, 2), 'double');
  assert.equal(basicStrategy(cards('A', '8'), six, full, 1), 'double');
  assert.equal(basicStrategy(cards('7', '7'), cards('8')[0], [...full, 'split'], 2), 'split');
  assert.equal(basicStrategy(cards('7', '7'), cards('8')[0], [...full, 'split'], 4), 'hit');
  assert.equal(basicStrategy(cards('7', '7'), cards('J')[0], [...full, 'split'], 1), 'stand');
});

test('through repeated cut cards, every exposed card is counted exactly once and every round settles', () => {
  let seed = 0xabc;
  const game = new BlackjackGame((shoe) => {
    for (let i = shoe.length - 1; i > 0; i--) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const j = Math.floor(seed / 2 ** 32 * (i + 1));
      [shoe[i], shoe[j]] = [shoe[j], shoe[i]];
    }
  });
  for (const [decks, bots] of [[1, 6], [4, 0], [8, 4]]) {
    let shuffles = 0;
    let seen = 0;
    let running = 0;
    const copies = new Map<string, number>();
    for (let round = 0; round < 100; round++) {
      const before = game.getState()?.balance ?? 1000;
      let response = game.startRound(1, decks, false, bots);
      if (response.shuffled) {
        shuffles++;
        running = seen = 0;
        copies.clear();
      }
      for (;;) {
        const { state } = response;
        for (const { card, count } of visibleEvents(response)) {
          seen++;
          running += hiLoValue(card);
          assert.equal(count.runningCount, running);
          const key = card.rank + card.suit;
          const number = (copies.get(key) ?? 0) + 1;
          assert.ok(number <= decks);
          copies.set(key, number);
        }
        const remaining = decks * 52 - seen - (state.dealer.revealHole ? 0 : 1);
        assert.equal(state.shoe.remaining, remaining);
        assert.deepEqual(state.count, countInfo(running, remaining));
        if (state.phase === 'settled') {
          const mine = state.results!.filter((result) => result.playerId === 'you');
          assert.equal(state.balance, mine.reduce((balance, result) => balance + result.payout - result.bet, before));
          break;
        }
        const hand = state.hands.find((h) => h.id === state.activeHandId)!;
        assert.equal(hand.playerId, 'you');
        const action = state.allowedActions.includes('split') ? 'split' : hand.total < 17 ? 'hit' : 'stand';
        response = game.act(state.roundId, action);
        assert.equal(response.shuffled, false);
      }
    }
    assert.ok(shuffles > 1);
  }
});
