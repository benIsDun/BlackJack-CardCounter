import assert from "node:assert/strict";
import test from "node:test";
import { BlackjackGame, handInfo, hiLoValue } from "@shared/game";
import type { Rank } from "@shared/types";
import { emptySession, recordRound, settlement, money, signed } from "../src/utils/blackjack";
import { playback } from "../src/utils/playback";

function fixture(...ranks: Rank[]) {
  return new BlackjackGame((cards) => {
    cards.push(...ranks.map((rank) => cards.splice(cards.findIndex((c) => c.rank === rank), 1)[0]).reverse());
  });
}

test("opening frames never show future totals, money, results or cards", () => {
  const game = fixture("A", "5", "K", "9");
  const response = game.startRound(11);
  const frames = playback(null, response);
  assert.deepEqual(frames.map((frame) => frame.count.runningCount), [-1, 0, -1, -1]);
  assert.deepEqual(frames.map((frame) => frame.shoe.remaining), [207, 206, 205, 204]);
  assert.deepEqual(frames.map((frame) => frame.dealer.total), [0, 5, 5, 14]);
  assert.deepEqual(frames.map((frame) => frame.balance), [989, 989, 989, 1016.5]);
  assert.equal(frames.at(-1), response.state);
  for (const frame of frames.slice(0, -1)) {
    assert.equal(frame.results, null);
    assert.deepEqual(frame.allowedActions, []);
    assert.equal(frame.hands[0].isBlackjack, false);
    assert.ok(!frame.dealer.revealHole);
  }
});

test("split playback moves an existing card without counting or displaying it twice", () => {
  const game = fixture("8", "4", "8", "10", "3", "2");
  const opening = game.startRound(10).state;
  const frames = playback(opening, game.act(opening.roundId, "split"));
  assert.deepEqual(frames.map((frame) => frame.hands.map((h) => h.total)), [[11, 8], [11, 10]]);
  assert.equal(opening.hands[0].cards.length, 2);
  assert.equal(frames[0].balance, 980);
  for (const frame of frames) {
    const exposed = [...frame.dealer.cards, ...frame.hands.flatMap((h) => h.cards)];
    assert.equal(frame.count.runningCount, exposed.reduce((n, c) => n + hiLoValue(c), 0));
    frame.hands.forEach((h) => assert.equal(h.total, handInfo(h.cards).total));
  }
});

test("session totals are per hand, preserve split stakes, and ignore repeated syncs and bots", () => {
  const game = fixture("8", "10", "8", "8", "3", "6", "9");
  const { roundId } = game.startRound(10).state;
  game.act(roundId, "split");
  game.act(roundId, "double");
  const state = game.act(roundId, "stand").state;
  state.results!.push({ handId: "other", playerId: "bot", status: "dealer_win", bet: 100, payout: 0 });
  const stats = recordRound(emptySession, state);
  assert.equal(settlement(state).change, 10);
  assert.equal(stats.net, 10);
  assert.equal(stats.won, 1);
  assert.equal(stats.lost, 1);
  assert.equal(stats.pushed, 0);
  assert.equal(recordRound(stats, state), stats);
  assert.equal(stats.rounds, 1);
});

test("history remains bounded while totals include all hands", () => {
  const state = fixture("A", "3", "K", "10").startRound(1).state;
  let stats = emptySession;
  for (let n = 0; n < 100; n++) stats = recordRound(stats, { ...state, roundId: String(n) });
  assert.equal(stats.history.length, 50);
  assert.equal(stats.history[0].roundId, "99");
  assert.equal(stats.won, 100);
  assert.equal(stats.net, 150);
  assert.equal(money(state.balance), "$1,001.50");
  assert.equal(signed(0, 1), "0.0");
  assert.equal(signed(1), "+1");
});
