const test = require('node:test');
const assert = require('node:assert/strict');
const {
  getHandSize,
  canPlayCardOnPile,
  createGame,
  canEndTurn,
  playCard,
  undoLastPlay,
  endTurn,
  serializeGameForPlayer,
} = require('./gameEngine');

test('hand sizes follow official The Game rules', () => {
  assert.equal(getHandSize(1), 8);
  assert.equal(getHandSize(2), 7);
  assert.equal(getHandSize(3), 6);
  assert.equal(getHandSize(5), 6);
});

test('ascending and descending rules including 10 backwards trick', () => {
  const ascPile = { id: 0, direction: 'asc', cards: [1, 35] };
  assert.deepEqual(canPlayCardOnPile(40, ascPile), { valid: true, isBackwards: false });
  assert.deepEqual(canPlayCardOnPile(34, ascPile), { valid: false, isBackwards: false });
  assert.deepEqual(canPlayCardOnPile(25, ascPile), { valid: true, isBackwards: true });

  const descPile = { id: 2, direction: 'desc', cards: [100, 62] };
  assert.deepEqual(canPlayCardOnPile(50, descPile), { valid: true, isBackwards: false });
  assert.deepEqual(canPlayCardOnPile(70, descPile), { valid: false, isBackwards: false });
  assert.deepEqual(canPlayCardOnPile(72, descPile), { valid: true, isBackwards: true });
});

test('2-player turn flow, undo, draw, and turn switch', () => {
  const players = [
    { id: 'p1', name: '수민' },
    { id: 'p2', name: '민준' },
  ];
  // Custom deck popped from end
  const deck = [
    90, 89, 88, 87, 86, // remaining draw deck
    // p2 hand (7 cards)
    15, 25, 35, 45, 55, 65, 75,
    // p1 hand (7 cards)
    10, 20, 30, 40, 50, 60, 70,
  ];
  const game = createGame(players, { mode: 'normal' }, deck);

  assert.equal(game.players[0].hand.length, 7);
  assert.equal(game.players[1].hand.length, 7);
  assert.equal(game.deck.length, 5);
  assert.equal(canEndTurn(game).ok, false);

  // Play 1st card
  const r1 = playCard(game, 'p1', 20, 0);
  assert.equal(r1.ok, true);
  assert.equal(canEndTurn(game).ok, false);

  // Play 2nd card using backwards trick (20 -> 10 on asc pile!)
  const r2 = playCard(game, 'p1', 10, 0);
  assert.equal(r2.ok, true);
  assert.equal(r2.action.isBackwards, true);
  assert.equal(canEndTurn(game).ok, true);

  // Undo 2nd card
  const undo = undoLastPlay(game, 'p1');
  assert.equal(undo.ok, true);
  assert.equal(game.piles[0].cards[game.piles[0].cards.length - 1], 20);
  assert.equal(game.players[0].hand.includes(10), true);
  assert.equal(canEndTurn(game).ok, false);

  // Re-play and end turn
  playCard(game, 'p1', 10, 0);
  const end = endTurn(game, 'p1');
  assert.equal(end.ok, true);
  assert.equal(end.drawnCount, 2);
  assert.equal(game.players[0].hand.length, 7);
  assert.equal(game.deck.length, 3);
  assert.equal(game.currentTurnIndex, 1);

  // Verify privacy in serialization
  const viewForP2 = serializeGameForPlayer(game, 'p2');
  assert.equal(viewForP2.players[0].hand, undefined);
  assert.ok(Array.isArray(viewForP2.players[1].hand));
});

test('winning when last card is played', () => {
  const players = [{ id: 'p1', name: '솔로' }];
  const game = createGame(players, { mode: 'normal' }, [5, 10]);
  assert.equal(game.players[0].hand.length, 2);
  assert.equal(game.deck.length, 0);
  assert.equal(game.requiredPlaysThisTurn, 1);

  playCard(game, 'p1', 5, 0);
  assert.equal(game.status, 'playing');
  playCard(game, 'p1', 10, 0);
  assert.equal(game.status, 'won');
});

test('onFire rule requires next player to cover fire card', () => {
  const players = [
    { id: 'p1', name: 'A' },
    { id: 'p2', name: 'B' },
  ];
  const deck = [
    95, 94, 93, 92,
    // p2 hand
    12, 23, 31, 41, 51, 61, 71,
    // p1 hand
    10, 22, 30, 40, 50, 60, 70,
  ];
  const game = createGame(players, { mode: 'normal', onFire: true }, deck);
  playCard(game, 'p1', 10, 0);
  playCard(game, 'p1', 22, 0); // Fire card left on top of pile 0
  endTurn(game, 'p1');

  assert.deepEqual(game.activeFirePiles, [0]);

  // p2 plays 2 cards on pile 1, but hasn't covered pile 0 fire card yet
  playCard(game, 'p2', 31, 1);
  playCard(game, 'p2', 41, 1);
  assert.equal(canEndTurn(game).ok, false);

  // p2 covers pile 0 with 23 -> fire extinguished!
  playCard(game, 'p2', 23, 0);
  assert.equal(canEndTurn(game).ok, true);
});

test('end-of-game player report computes jump totals and culprit/mvp tags', () => {
  const players = [
    { id: 'p1', name: '수민' },
    { id: 'p2', name: '민준' },
  ];
  const deck = [
    95, 94,
    // p2 hand: big jumps
    40, 65, 70, 71, 72, 73, 74,
    // p1 hand: tiny jumps
    2, 3, 10, 11, 12, 13, 14,
  ];
  const game = createGame(players, { mode: 'normal' }, deck);
  playCard(game, 'p1', 2, 0); // +1
  playCard(game, 'p1', 3, 0); // +1
  endTurn(game, 'p1');
  playCard(game, 'p2', 40, 0); // +37
  playCard(game, 'p2', 65, 0); // +25
  game.status = 'lost';

  const serialized = serializeGameForPlayer(game, 'p1');
  assert.equal(serialized.playerReport.length, 2);
  const p2Report = serialized.playerReport.find((r) => r.id === 'p2');
  const p1Report = serialized.playerReport.find((r) => r.id === 'p1');
  assert.equal(p2Report.netJump, 62);
  assert.equal(p2Report.maxJump, 37);
  assert.equal(p2Report.tag, 'culprit');
  assert.equal(p1Report.netJump, 2);
  assert.equal(p1Report.tag, 'mvp');
});
