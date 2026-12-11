import test from 'node:test';
import assert from 'node:assert/strict';
import { deck, nextRank, strength, resolveTrick, createGame, allowedBids, bid, play, advanceTrick, advanceRound, botBid, botCard, active } from './engine.mjs';
const c = (rank, suit = 'ouro') => ({ rank, suit, id: `${rank}-${suit}` });
const p = (player, rank, suit) => ({ player, card: c(rank, suit) });
function seeded(seed) { return () => { seed = (1664525 * seed + 1013904223) >>> 0; return seed / 4294967296; }; }
function finishRound(g) {
  while (['bidding', 'playing', 'trickEnd'].includes(g.phase)) {
    if (g.phase === 'bidding') bid(g, g.turn, botBid(g, g.turn));
    else if (g.phase === 'playing') play(g, g.turn, botCard(g, g.turn));
    else advanceTrick(g);
  }
}
test('40 unique cards; truco order and circular manilha', () => {
  assert.equal(deck().length, 40); assert.equal(new Set(deck().map(c => c.id)).size, 40);
  assert.equal(nextRank(7), 10); assert.equal(nextRank(3), 4);
  assert.ok(strength(c(3), c(5)) > strength(c(2), c(5)));
  assert.ok(strength(c(6, 'ouro'), c(5)) > strength(c(3, 'paus'), c(5)));
  for (const [a, b] of [['paus', 'copas'], ['copas', 'espada'], ['espada', 'ouro']]) assert.ok(strength(c(6, a), c(5)) > strength(c(6, b), c(5)));
});
test('tie rule: normal draw, second highest takes, second highest tie remains a draw', () => {
  const plays = [p(0, 3), p(1, 3, 'copas'), p(2, 2), p(3, 1)];
  assert.equal(resolveTrick(plays, c(5), false), null);
  assert.equal(resolveTrick(plays, c(5), true), 2);
  assert.equal(resolveTrick([...plays, p(4, 2, 'espada')], c(5), true), null);
  assert.equal(resolveTrick([p(0, 6), p(1, 6, 'paus')], c(5)), 1);
});
test('last caller sum restriction can be switched off', () => {
  for (const forbidSum of [true, false]) {
    const g = createGame({ forbidSum });
    for (let i = 0; i < 5; i++) bid(g, i, 0);
    assert.equal(allowedBids(g).includes(1), !forbidSum);
    if (forbidSum) assert.throws(() => bid(g, 5, 1));
  }
});
test('penalty is absolute difference; elimination at 5 resets to one blind card', () => {
  const g = createGame(); g.size = 3; g.phase = 'trickEnd'; g.trick = 3;
  for (const x of g.players) { x.bid = 0; x.won = 0; }
  g.players[0].bid = 1; g.players[0].won = 3; g.players[0].score = 3;
  advanceTrick(g); assert.equal(g.players[0].score, 5); assert.equal(g.players[0].out, true);
  advanceRound(g); assert.equal(g.size, 1); assert.equal(g.direction, 1); assert.equal(g.players[0].hand.length, 0);
  assert.equal(g.players[1].hand.length, 1); assert.equal(g.turn, 1);
});
test('draw retains opening seat, winner opens next trick', () => {
  for (const winner of [null, 3]) {
    const g = createGame(); g.size = 3; g.trick = 1; g.phase = 'trickEnd'; g.leader = 2; g.trickWinner = winner;
    advanceTrick(g); assert.equal(g.turn, winner ?? 2);
  }
});
test('both six-card progression modes and rotation of opening seat', () => {
  for (const progression of ['descending', 'reset']) {
    const g = createGame({ progression }); const sequence = [g.size];
    for (let i = 0; i < 11; i++) {
      g.phase = 'roundEnd'; g.eliminated = []; advanceRound(g); sequence.push(g.size);
      assert.equal(g.turn, (i + 1) % 6);
      assert.equal(new Set([g.vira, ...g.players.flatMap(p => p.hand)].map(c => c.id)).size, g.size * 6 + 1);
    }
    assert.deepEqual(sequence, progression === 'reset' ? [1,2,3,4,5,6,1,2,3,4,5,6] : [1,2,3,4,5,6,5,4,3,2,1,2]);
  }
});
test('blind bot bidding cannot distinguish its hidden card from another unseen card', () => {
  const g = createGame(); const before = botBid(g, 0);
  const seen = new Set([g.vira, ...g.players.slice(1).flatMap(p => p.hand)].map(c => c.id));
  for (const card of deck().filter(c => !seen.has(c.id))) { g.players[0].hand = [card]; assert.equal(botBid(g, 0), before); }
});
test('all players may fall in the same round without inventing a winner', () => {
  const g = createGame(); g.phase = 'trickEnd';
  for (const p of g.players) { p.score = 4; p.bid = 1; p.won = 0; }
  advanceTrick(g); assert.equal(g.phase, 'finished'); assert.equal(g.champion, null);
});
test('120 seeded complete games across every house-rule combination', () => {
  for (let seed = 1; seed <= 120; seed++) {
    const g = createGame({ forbidSum: !!(seed & 1), secondWins: !!(seed & 2), progression: seed & 4 ? 'reset' : 'descending' }, seeded(seed));
    let rounds = 0;
    while (g.phase !== 'finished') {
      assert.ok(++rounds < 500, 'game must terminate');
      finishRound(g);
      for (const r of g.result) assert.equal(r.penalty, Math.abs(r.bid - r.won));
      assert.ok(g.players.every(p => p.score >= 0 && p.out === (p.score >= 5)));
      if (g.phase === 'roundEnd') advanceRound(g);
    }
    assert.ok(active(g).length <= 1);
  }
});
