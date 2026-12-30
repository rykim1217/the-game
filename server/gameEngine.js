const FIRE_CARDS = new Set([22, 33, 44, 55, 66, 77]);

function getHandSize(playerCount) {
  if (playerCount <= 1) return 8;
  if (playerCount === 2) return 7;
  return 6;
}

function createShuffledDeck() {
  const deck = [];
  for (let i = 2; i <= 99; i += 1) {
    deck.push(i);
  }
  for (let i = deck.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function getPileTop(pile) {
  return pile.cards[pile.cards.length - 1];
}

function canPlayCardOnPile(card, pile) {
  const top = getPileTop(pile);
  if (pile.direction === 'asc') {
    if (card > top) return { valid: true, isBackwards: false };
    if (card === top - 10) return { valid: true, isBackwards: true };
    return { valid: false, isBackwards: false };
  }
  if (card < top) return { valid: true, isBackwards: false };
  if (card === top + 10) return { valid: true, isBackwards: true };
  return { valid: false, isBackwards: false };
}

function hasAnyValidMove(hand, piles) {
  for (const card of hand) {
    for (const pile of piles) {
      if (canPlayCardOnPile(card, pile).valid) {
        return true;
      }
    }
  }
  return false;
}

function getRemainingCards(game) {
  const inHands = game.players.reduce((sum, p) => sum + p.hand.length, 0);
  return game.deck.length + inHands;
}

function createGame(roomPlayers, options = {}, customDeck = null) {
  const mode = options.mode === 'hard' ? 'hard' : 'normal';
  const onFire = Boolean(options.onFire);
  const minCardsBase = mode === 'hard' ? 3 : 2;
  const handSize = getHandSize(roomPlayers.length);

  const deck = customDeck ? [...customDeck] : createShuffledDeck();

  const players = roomPlayers.map((p) => {
    const hand = [];
    for (let i = 0; i < handSize && deck.length > 0; i += 1) {
      hand.push(deck.pop());
    }
    hand.sort((a, b) => a - b);
    return {
      id: p.id,
      name: p.name,
      hand,
    };
  });

  const piles = [
    { id: 0, direction: 'asc', startValue: 1, cards: [1] },
    { id: 1, direction: 'asc', startValue: 1, cards: [1] },
    { id: 2, direction: 'desc', startValue: 100, cards: [100] },
    { id: 3, direction: 'desc', startValue: 100, cards: [100] },
  ];

  const startIndex =
    typeof options.startIndex === 'number' && options.startIndex >= 0
      ? options.startIndex % players.length
      : 0;

  const game = {
    mode,
    onFire,
    minCardsBase,
    handSize,
    deck,
    piles,
    players,
    currentTurnIndex: startIndex,
    requiredPlaysThisTurn: deck.length > 0 ? minCardsBase : 1,
    playedThisTurn: [],
    previousTurnPlays: [],
    playLog: [],
    activeFirePiles: [],
    signals: { 0: [], 1: [], 2: [], 3: [] },
    status: 'playing',
    lossReason: null,
    lastAction: null,
    history: [],
    stats: {
      totalPlayed: 0,
      backwardsCount: 0,
      turnsCount: 1,
    },
    startedAt: Date.now(),
    finishedAt: null,
  };

  return game;
}

function getCurrentPlayer(game) {
  return game.players[game.currentTurnIndex];
}

function getUncoveredFirePiles(game) {
  if (!game.onFire || game.activeFirePiles.length === 0) return [];
  return game.activeFirePiles.filter(
    (pileId) => !game.playedThisTurn.some((entry) => entry.pileId === pileId)
  );
}

function canEndTurn(game) {
  if (game.status !== 'playing') {
    return { ok: false, reason: '게임이 진행 중이 아닙니다.' };
  }
  const uncoveredFires = getUncoveredFirePiles(game);
  if (uncoveredFires.length > 0) {
    return {
      ok: false,
      reason: '불타는 카드 위에 먼저 카드를 덮어야 턴을 마칠 수 있어요!',
    };
  }
  const currentPlayer = getCurrentPlayer(game);
  if (
    game.playedThisTurn.length >= game.requiredPlaysThisTurn ||
    currentPlayer.hand.length === 0
  ) {
    return { ok: true };
  }
  const left = game.requiredPlaysThisTurn - game.playedThisTurn.length;
  return {
    ok: false,
    reason: `이번 턴에 최소 ${left}장 더 내야 해요.`,
  };
}

function playCard(game, playerId, card, pileId) {
  if (game.status !== 'playing') {
    return { ok: false, error: '이미 종료된 게임입니다.' };
  }
  const currentPlayer = getCurrentPlayer(game);
  if (!currentPlayer || currentPlayer.id !== playerId) {
    return { ok: false, error: '지금은 내 차례가 아니에요.' };
  }
  const cardIndex = currentPlayer.hand.indexOf(card);
  if (cardIndex === -1) {
    return { ok: false, error: '손에 없는 카드입니다.' };
  }
  const pile = game.piles[pileId];
  if (!pile) {
    return { ok: false, error: '존재하지 않는 더미입니다.' };
  }

  const check = canPlayCardOnPile(card, pile);
  if (!check.valid) {
    return { ok: false, error: '이 더미에는 놓을 수 없는 숫자예요.' };
  }

  const prevTop = getPileTop(pile);
  currentPlayer.hand.splice(cardIndex, 1);
  pile.cards.push(card);

  const jump = check.isBackwards ? -10 : Math.abs(card - prevTop);
  const playRecord = {
    card,
    pileId,
    prevTop,
    jump,
    playerId: currentPlayer.id,
    playerName: currentPlayer.name,
    isBackwards: check.isBackwards,
    isFire: game.onFire && FIRE_CARDS.has(card),
  };
  game.playedThisTurn.push(playRecord);
  game.playLog.push(playRecord);
  // Once the new turn player starts playing, clear previous turn's markers
  game.previousTurnPlays = [];

  // Clear signals on this pile because the top card changed
  game.signals[pileId] = [];

  game.stats.totalPlayed += 1;
  if (check.isBackwards) {
    game.stats.backwardsCount += 1;
  }

  const action = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    type: 'play',
    playerId: currentPlayer.id,
    playerName: currentPlayer.name,
    card,
    pileId,
    direction: pile.direction,
    prevTop,
    isBackwards: check.isBackwards,
    isFire: playRecord.isFire,
    timestamp: Date.now(),
  };
  game.lastAction = action;
  game.history.unshift(action);
  if (game.history.length > 30) {
    game.history.pop();
  }

  // Check immediate win (all 98 cards played!)
  if (getRemainingCards(game) === 0) {
    game.status = 'won';
    game.finishedAt = Date.now();
  }

  return { ok: true, action };
}

function undoLastPlay(game, playerId) {
  if (game.status !== 'playing') {
    return { ok: false, error: '이미 종료된 게임입니다.' };
  }
  const currentPlayer = getCurrentPlayer(game);
  if (!currentPlayer || currentPlayer.id !== playerId) {
    return { ok: false, error: '내 차례에만 되돌릴 수 있어요.' };
  }
  if (game.playedThisTurn.length === 0) {
    return { ok: false, error: '이번 턴에 낸 카드가 없어요.' };
  }

  const last = game.playedThisTurn.pop();
  game.playLog.pop();
  const pile = game.piles[last.pileId];
  pile.cards.pop();
  currentPlayer.hand.push(last.card);
  currentPlayer.hand.sort((a, b) => a - b);

  game.stats.totalPlayed = Math.max(0, game.stats.totalPlayed - 1);
  if (last.isBackwards) {
    game.stats.backwardsCount = Math.max(0, game.stats.backwardsCount - 1);
  }

  const action = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    type: 'undo',
    playerId: currentPlayer.id,
    playerName: currentPlayer.name,
    card: last.card,
    pileId: last.pileId,
    timestamp: Date.now(),
  };
  game.lastAction = action;

  return { ok: true, undone: last };
}

function endTurn(game, playerId) {
  if (game.status !== 'playing') {
    return { ok: false, error: '이미 종료된 게임입니다.' };
  }
  const currentPlayer = getCurrentPlayer(game);
  if (!currentPlayer || currentPlayer.id !== playerId) {
    return { ok: false, error: '내 차례가 아니에요.' };
  }
  const endCheck = canEndTurn(game);
  if (!endCheck.ok) {
    return { ok: false, error: endCheck.reason };
  }

  // Draw cards back up to handSize
  let drawnCount = 0;
  while (currentPlayer.hand.length < game.handSize && game.deck.length > 0) {
    currentPlayer.hand.push(game.deck.pop());
    drawnCount += 1;
  }
  currentPlayer.hand.sort((a, b) => a - b);

  // Update active fire piles for next player
  if (game.onFire) {
    game.activeFirePiles = game.piles
      .filter((pile) => FIRE_CARDS.has(getPileTop(pile)))
      .map((pile) => pile.id);
  } else {
    game.activeFirePiles = [];
  }

  const playedCount = game.playedThisTurn.length;
  game.previousTurnPlays = [...game.playedThisTurn];
  game.playedThisTurn = [];

  // Check win
  if (getRemainingCards(game) === 0) {
    game.status = 'won';
    game.finishedAt = Date.now();
    return { ok: true, drawnCount, playedCount };
  }

  // Advance to next player who still has cards
  const totalPlayers = game.players.length;
  let nextIndex = game.currentTurnIndex;
  for (let step = 1; step <= totalPlayers; step += 1) {
    const candidate = (game.currentTurnIndex + step) % totalPlayers;
    if (game.players[candidate].hand.length > 0) {
      nextIndex = candidate;
      break;
    }
  }

  game.currentTurnIndex = nextIndex;
  game.stats.turnsCount += 1;
  game.requiredPlaysThisTurn = game.deck.length > 0 ? game.minCardsBase : 1;

  const action = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    type: 'end_turn',
    playerId: currentPlayer.id,
    playerName: currentPlayer.name,
    playedCount,
    drawnCount,
    nextPlayerName: game.players[nextIndex].name,
    timestamp: Date.now(),
  };
  game.lastAction = action;
  game.history.unshift(action);
  if (game.history.length > 30) {
    game.history.pop();
  }

  // Check immediate loss at start of next player's turn
  const nextPlayer = game.players[nextIndex];
  if (!hasAnyValidMove(nextPlayer.hand, game.piles)) {
    game.status = 'lost';
    game.lossReason = 'no_moves';
    game.finishedAt = Date.now();
  }

  return { ok: true, drawnCount, playedCount };
}

function giveUp(game, playerId) {
  if (game.status !== 'playing') {
    return { ok: false, error: '이미 종료된 게임입니다.' };
  }
  const uncoveredFires = getUncoveredFirePiles(game);
  game.status = 'lost';
  game.lossReason = uncoveredFires.length > 0 ? 'fire_uncovered' : 'no_moves';
  game.finishedAt = Date.now();
  game.lastAction = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    type: 'give_up',
    playerId,
    timestamp: Date.now(),
  };
  return { ok: true };
}

function toggleSignal(game, playerId, playerName, pileId, signalType) {
  if (game.status !== 'playing') return { ok: false };
  if (!game.signals[pileId]) return { ok: false };

  const list = game.signals[pileId];
  const existingIndex = list.findIndex((s) => s.playerId === playerId);

  if (existingIndex !== -1) {
    const existing = list[existingIndex];
    if (existing.type === signalType || !signalType) {
      list.splice(existingIndex, 1);
    } else {
      existing.type = signalType;
      existing.timestamp = Date.now();
    }
  } else if (signalType) {
    list.push({
      playerId,
      playerName,
      type: signalType,
      timestamp: Date.now(),
    });
  }

  return { ok: true };
}

function getRankInfo(remainingCards) {
  if (remainingCards === 0) {
    return {
      grade: 'CLEAR',
      tier: 'clear',
      title: '전설의 완벽 클리어!',
      subtitle: '98장 전부 성공! 완벽한 텔레파시예요!',
      nextGrade: null,
      cardsToNext: 0,
    };
  }
  if (remainingCards <= 5) {
    return {
      grade: 'SS',
      tier: 'ss',
      title: '거의 다 깼다!',
      subtitle: '진짜 코앞이었어요! 마스터급 호흡이에요!',
      nextGrade: 'CLEAR',
      cardsToNext: remainingCards,
    };
  }
  if (remainingCards <= 10) {
    return {
      grade: 'S',
      tier: 's',
      title: '공식 고수 인정!',
      subtitle: '원작 기준에서도 10장 이하면 아주 훌륭한 성적이에요!',
      nextGrade: 'SS',
      cardsToNext: remainingCards - 5,
    };
  }
  if (remainingCards <= 18) {
    return {
      grade: 'A',
      tier: 'a',
      title: '환상의 팀워크!',
      subtitle: '조금만 더 버텼으면 S등급이었어요!',
      nextGrade: 'S',
      cardsToNext: remainingCards - 10,
    };
  }
  if (remainingCards <= 28) {
    return {
      grade: 'B',
      tier: 'b',
      title: '꽤 잘 맞는데요?',
      subtitle: '호흡이 점점 맞아가고 있어요!',
      nextGrade: 'A',
      cardsToNext: remainingCards - 18,
    };
  }
  if (remainingCards <= 40) {
    return {
      grade: 'C',
      tier: 'c',
      title: '감 잡는 중!',
      subtitle: '10 차이 역행 트릭을 노리면 확 줄어들어요!',
      nextGrade: 'B',
      cardsToNext: remainingCards - 28,
    };
  }
  if (remainingCards <= 55) {
    return {
      grade: 'D',
      tier: 'd',
      title: '몸 푸는 중이었죠?',
      subtitle: '아직 워밍업! 다음 판부터 진짜 시작이에요!',
      nextGrade: 'C',
      cardsToNext: remainingCards - 40,
    };
  }
  return {
    grade: 'F',
    tier: 'f',
    title: '카드 운이 억까했네요…',
    subtitle: '이건 손패 탓! 바로 설욕전 가시죠!',
    nextGrade: 'D',
    cardsToNext: remainingCards - 55,
  };
}

function computePlayerReport(game) {
  const byId = new Map();
  for (const p of game.players) {
    byId.set(p.id, {
      id: p.id,
      name: p.name,
      playedCount: 0,
      netJump: 0,
      absJump: 0,
      maxJump: 0,
      backwardsCount: 0,
    });
  }

  for (const entry of game.playLog) {
    const stat = byId.get(entry.playerId);
    if (!stat) continue;
    stat.playedCount += 1;
    if (entry.isBackwards) {
      stat.backwardsCount += 1;
      stat.netJump -= 10;
    } else {
      stat.absJump += entry.jump;
      stat.netJump += entry.jump;
      if (entry.jump > stat.maxJump) {
        stat.maxJump = entry.jump;
      }
    }
  }

  const list = Array.from(byId.values()).map((s) => ({
    ...s,
    avgJump:
      s.playedCount > 0 ? Math.round((s.netJump / s.playedCount) * 10) / 10 : 0,
  }));

  // Assign fun blame / MVP tags for 2+ players who played at least 1 card
  const active = list.filter((s) => s.playedCount > 0);
  if (active.length >= 2) {
    const maxAvg = Math.max(...active.map((s) => s.avgJump));
    const minAvg = Math.min(...active.map((s) => s.avgJump));
    for (const s of list) {
      if (s.playedCount === 0) {
        s.tag = null;
      } else if (maxAvg === minAvg) {
        s.tag = 'tie';
      } else if (s.avgJump === maxAvg) {
        s.tag = 'culprit';
      } else if (s.avgJump === minAvg) {
        s.tag = 'mvp';
      } else {
        s.tag = null;
      }
    }
  }

  // Sort worst (highest avgJump) first so the culprit stands out!
  list.sort((a, b) => b.avgJump - a.avgJump);
  return list;
}

function serializeGameForPlayer(game, viewerId, roomPlayersMeta = []) {
  const currentPlayer = getCurrentPlayer(game);
  const remainingCards = getRemainingCards(game);
  const endTurnCheck = canEndTurn(game);
  const uncoveredFirePiles = getUncoveredFirePiles(game);
  const currentHasMoves =
    game.status === 'playing' && currentPlayer
      ? hasAnyValidMove(currentPlayer.hand, game.piles)
      : false;
  const isStuckMidTurn =
    game.status === 'playing' && !endTurnCheck.ok && !currentHasMoves;

  const metaById = new Map(roomPlayersMeta.map((p) => [p.id, p]));
  const revealAllHands = game.status === 'lost' || game.status === 'won';

  const activeRecentPlays =
    game.playedThisTurn.length > 0 ? game.playedThisTurn : game.previousTurnPlays;
  const recentByPile = new Map();
  for (const entry of activeRecentPlays) {
    const existing = recentByPile.get(entry.pileId);
    if (existing) {
      // Keep the earliest prevTop from this turn, update latest card
      existing.card = entry.card;
      existing.isBackwards = existing.isBackwards || entry.isBackwards;
    } else {
      recentByPile.set(entry.pileId, {
        playerId: entry.playerId,
        playerName: entry.playerName,
        prevTop: entry.prevTop,
        card: entry.card,
        isBackwards: entry.isBackwards,
      });
    }
  }

  return {
    mode: game.mode,
    onFire: game.onFire,
    minCardsBase: game.minCardsBase,
    handSize: game.handSize,
    deckCount: game.deck.length,
    remainingCards,
    status: game.status,
    lossReason: game.lossReason,
    rankInfo: game.status !== 'playing' ? getRankInfo(remainingCards) : null,
    currentTurnPlayerId: currentPlayer ? currentPlayer.id : null,
    requiredPlaysThisTurn: game.requiredPlaysThisTurn,
    playedThisTurnCount: game.playedThisTurn.length,
    canUndo:
      game.status === 'playing' &&
      currentPlayer?.id === viewerId &&
      game.playedThisTurn.length > 0,
    canEndTurn:
      currentPlayer?.id === viewerId ? endTurnCheck.ok : false,
    endTurnReason: endTurnCheck.reason || null,
    isStuckMidTurn,
    uncoveredFirePiles,
    piles: game.piles.map((pile) => {
      const top = getPileTop(pile);
      return {
        id: pile.id,
        direction: pile.direction,
        startValue: pile.startValue,
        top,
        count: pile.cards.length - 1,
        isFireActive: uncoveredFirePiles.includes(pile.id),
        isFireCardOnTop: game.onFire && FIRE_CARDS.has(top),
        signals: game.signals[pile.id] || [],
        recentPlay: recentByPile.get(pile.id) || null,
      };
    }),
    players: game.players.map((p) => {
      const meta = metaById.get(p.id);
      return {
        id: p.id,
        name: p.name,
        handCount: p.hand.length,
        hand: p.id === viewerId || revealAllHands ? p.hand : undefined,
        connected: meta ? meta.connected : true,
        isHost: meta ? meta.isHost : false,
        isCurrentTurn: currentPlayer?.id === p.id,
      };
    }),
    myHand:
      game.players.find((p) => p.id === viewerId)?.hand || [],
    lastAction: game.lastAction,
    history: game.history.slice(0, 12),
    stats: game.stats,
    playerReport: revealAllHands ? computePlayerReport(game) : null,
  };
}

module.exports = {
  FIRE_CARDS,
  getHandSize,
  canPlayCardOnPile,
  hasAnyValidMove,
  getRemainingCards,
  createGame,
  canEndTurn,
  playCard,
  undoLastPlay,
  endTurn,
  giveUp,
  toggleSignal,
  serializeGameForPlayer,
};
