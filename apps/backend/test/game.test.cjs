const assert = require('node:assert/strict');
const { after, before, mock, test } = require('node:test');
const { NestFactory } = require('@nestjs/core');
const { AppModule } = require('../dist/apps/backend/src/app.module.js');
const { GameService } = require('../dist/apps/backend/src/game/game.service.js');
const shoe = require('../dist/packages/shared/src/shoe.js');

let app;
let url;

before(async () => {
  // Keep the real shoe in factory order. The opening hand is 20 against 20.
  mock.method(shoe, 'shuffleCards', () => {});
  app = await NestFactory.create(AppModule, { logger: false });
  await app.listen(0, '127.0.0.1');
  url = (await app.getUrl()) + '/game';
});

after(async () => {
  mock.restoreAll();
  await app?.close();
});

async function post(path, body, status = 200) {
  const response = await fetch(url + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const result = await response.json();
  assert.equal(response.status, status, JSON.stringify(result));
  if (status >= 400) assert.equal(typeof result.message, 'string');
  return result;
}

test('sessions isolate bankrolls, shoes and actions, including when resuming', async () => {
  const a = await post('/rounds', { bet: 50, decks: 1 }, 201);
  const b = await post('/rounds', { bet: 10, decks: 8 }, 201);
  assert.notEqual(a.sessionId, b.sessionId);
  assert.equal(a.state.balance, 950);
  assert.equal(b.state.balance, 990);
  assert.equal(a.state.shoe.remaining, 48);
  assert.equal(b.state.shoe.remaining, 412);
  assert.equal(a.shuffled, true);
  assert.equal(a.state.dealer.cards.length, 1);
  assert.equal(a.state.dealer.total, 10);
  assert.equal(a.state.count.runningCount, -3);
  assert.equal(a.events.filter(e => e.card).length, 3);

  const actions = '/rounds/' + a.state.roundId + '/actions';
  await post(actions, { sessionId: b.sessionId, action: 'stand' }, 409);
  const sessionId = a.sessionId;
  const beforeStand = await post('/state', { sessionId });
  assert.deepEqual(beforeStand, { sessionId, state: a.state, events: [], shuffled: false });

  const stand = { sessionId, action: 'stand', handId: a.state.activeHandId };
  const settled = await post(actions, stand);
  assert.equal(settled.state.phase, 'settled');
  assert.equal(settled.state.balance, 1000);
  assert.equal(settled.state.dealer.cards.length, 2);
  assert.equal(settled.state.count.runningCount, -4);
  await post(actions, stand, 409);

  const next = await post('/rounds', { sessionId, bet: 25 }, 201);
  assert.equal(next.sessionId, sessionId);
  assert.equal(next.shuffled, false);
  assert.equal(next.state.shoe.remaining, 44);
  assert.equal(next.state.balance, 975);
  await post(actions, stand, 409);
  assert.deepEqual((await post('/state', { sessionId })).state, next.state);
  assert.deepEqual((await post('/state', { sessionId: b.sessionId })).state, b.state);
});

test('invalid deals are rejected instead of coercing or charging a default bet', async () => {
  for (const body of [
    {}, { bet: 0 }, { bet: '50' }, { bet: 2.5 }, { bet: 5, decks: 9 },
    { bet: 5, bots: -1 }, { bet: 5, reshuffle: 'false' }, { bet: 5, sessionId: null },
  ]) {
    await post('/rounds', body, 400);
  }
  await post('/rounds', { bet: 1001 }, 409);
  await post('/rounds', { bet: 10, sessionId: 'expired' }, 404);
});

test('invalid commands leave the live hand unchanged', async () => {
  const { state, sessionId } = await post('/rounds', { bet: 10 }, 201);
  const path = '/rounds/' + state.roundId + '/actions';
  await post('/state', {}, 400);
  await post('/state', { sessionId: 'expired' }, 404);
  await post(path, { action: 'hit' }, 400);
  await post(path, { sessionId, action: 'invalid' }, 400);
  await post(path, { sessionId, action: 'stand', handId: false }, 400);
  await post(path, { sessionId, action: 'stand', handId: 'other-hand' }, 409);
  await post(path, { sessionId, action: 'split' }, 409);
  await post('/rounds', { sessionId, bet: 1, reshuffle: true }, 409);
  assert.deepEqual((await post('/state', { sessionId })).state, state);
});

test('successful activity extends the two-hour idle timeout', t => {
  const service = new GameService();
  const hour = 60 * 60 * 1000;
  let now = Date.now();
  t.mock.method(Date, 'now', () => now);
  const { sessionId } = service.startRound(10);
  now += hour;
  service.resume(sessionId);
  now += hour;
  service.resume(sessionId);
  now += 2 * hour;
  assert.throws(() => service.resume(sessionId), { status: 404 });
});

test('at capacity the least recently used session is evicted', () => {
  const service = new GameService();
  const recent = service.startRound(1);
  const idle = service.startRound(1);
  for (let i = 2; i < 1000; i++) service.startRound(1);
  service.resume(recent.sessionId);
  service.startRound(1);
  assert.throws(() => service.resume(idle.sessionId), { status: 404 });
  assert.deepEqual(service.resume(recent.sessionId).state, recent.state);
});
