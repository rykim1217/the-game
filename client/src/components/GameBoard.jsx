import React, { useState, useEffect, useMemo } from 'react';
import confetti from 'canvas-confetti';
import {
  ArrowUp,
  ArrowDown,
  Undo2,
  CheckCircle2,
  Flame,
  Zap,
  Volume2,
  VolumeX,
  HelpCircle,
  LogOut,
  Copy,
  Check,
  RotateCcw,
  Users,
  Flag,
} from 'lucide-react';
import {
  FIRE_CARDS,
  canPlayCardOnPile,
  getCardPlayability,
  QUICK_REACTIONS,
} from '../utils/gameHelpers';
import { sound } from '../utils/sound';

export default function GameBoard({
  room,
  myPlayerId,
  soundEnabled,
  onToggleSound,
  onPlayCard,
  onUndo,
  onEndTurn,
  onGiveUp,
  onToggleSignal,
  onSendReaction,
  onRestartGame,
  onReturnLobby,
  onLeaveRoom,
  onOpenRules,
}) {
  const { game } = room;
  const [selectedCard, setSelectedCard] = useState(null);
  const [draggingCard, setDraggingCard] = useState(null);
  const [dragOverPile, setDragOverPile] = useState(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const isMyTurn = game.currentTurnPlayerId === myPlayerId && game.status === 'playing';
  const isHost = room.hostId === myPlayerId;
  const currentTurnPlayer = game.players.find((p) => p.id === game.currentTurnPlayerId);

  // Clear selection if card no longer in hand or turn ended
  useEffect(() => {
    if (selectedCard !== null && (!isMyTurn || !game.myHand.includes(selectedCard))) {
      setSelectedCard(null);
    }
  }, [game.myHand, isMyTurn, selectedCard]);

  // Victory confetti + end sound
  useEffect(() => {
    if (game.status === 'won') {
      sound.playWin();
      const end = Date.now() + 2600;
      const frame = () => {
        confetti({
          particleCount: 4,
          angle: 60,
          spread: 55,
          origin: { x: 0, y: 0.7 },
        });
        confetti({
          particleCount: 4,
          angle: 120,
          spread: 55,
          origin: { x: 1, y: 0.7 },
        });
        if (Date.now() < end) requestAnimationFrame(frame);
      };
      frame();
    } else if (game.status === 'lost') {
      sound.playLose();
    }
  }, [game.status]);

  // PC keyboard shortcuts: Z to undo, Enter to end turn, Escape to deselect
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      if (e.key === 'Escape') {
        setSelectedCard(null);
      } else if ((e.key === 'z' || e.key === 'Z') && game.canUndo) {
        e.preventDefault();
        onUndo();
      } else if (e.key === 'Enter' && game.canEndTurn) {
        e.preventDefault();
        onEndTurn();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [game.canUndo, game.canEndTurn, onUndo, onEndTurn]);

  const activeCard = draggingCard !== null ? draggingCard : selectedCard;

  const pileHighlights = useMemo(() => {
    const map = {};
    for (const pile of game.piles) {
      if (activeCard !== null && isMyTurn) {
        map[pile.id] = canPlayCardOnPile(activeCard, pile);
      } else {
        map[pile.id] = { valid: false, isBackwards: false, diff: 0 };
      }
    }
    return map;
  }, [activeCard, game.piles, isMyTurn]);

  const handleCardClick = (card) => {
    if (!isMyTurn) return;
    if (selectedCard === card) {
      setSelectedCard(null);
      return;
    }
    setSelectedCard(card);
  };

  const handlePileClick = (pile) => {
    if (!isMyTurn || selectedCard === null) return;
    const check = canPlayCardOnPile(selectedCard, pile);
    if (!check.valid) return;
    onPlayCard(selectedCard, pile.id, check.isBackwards);
    setSelectedCard(null);
  };

  const handleDropOnPile = (e, pile) => {
    e.preventDefault();
    setDragOverPile(null);
    const raw = e.dataTransfer.getData('text/plain');
    const card = Number(raw || draggingCard);
    setDraggingCard(null);
    if (!isMyTurn || !card) return;
    const check = canPlayCardOnPile(card, pile);
    if (!check.valid) return;
    onPlayCard(card, pile.id, check.isBackwards);
    setSelectedCard(null);
  };

  const copyInvite = async () => {
    const url = `${window.location.origin}/?room=${room.code}`;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // ignore fallback
    }
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 1800);
  };

  const progressPct = Math.round(((98 - game.remainingCards) / 98) * 100);

  return (
    <div className="game-shell">
      {/* Top Header */}
      <header className="game-header">
        <div className="header-left">
          <span className="brand-mini">THE GAME</span>
          <button
            type="button"
            className="room-pill"
            onClick={copyInvite}
            title="초대 링크 복사"
          >
            <span>방 {room.code}</span>
            {copiedLink ? <Check size={13} /> : <Copy size={13} />}
          </button>
          {game.mode === 'hard' && <span className="mode-pill hard">3장</span>}
          {game.onFire && <span className="mode-pill fire">🔥</span>}
        </div>

        <div className="header-center">
          <div className="progress-box">
            <div className="progress-meta">
              <span>남은 <strong>{game.remainingCards}</strong>/98</span>
              <span>덱 <strong>{game.deckCount}</strong>장</span>
            </div>
            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${progressPct}%` }} />
            </div>
          </div>
        </div>

        <div className="header-right">
          <button
            type="button"
            className="icon-btn"
            onClick={onToggleSound}
            title={soundEnabled ? '효과음 끄기' : '효과음 켜기'}
          >
            {soundEnabled ? <Volume2 size={17} /> : <VolumeX size={17} />}
          </button>
          <button type="button" className="icon-btn" onClick={onOpenRules} title="규칙">
            <HelpCircle size={17} />
          </button>
          <button type="button" className="icon-btn" onClick={onLeaveRoom} title="나가기">
            <LogOut size={17} />
          </button>
        </div>
      </header>

      {/* Main Centered Board */}
      <main className="game-main">
        {/* Players Strip & Turn Status */}
        <section className="status-strip">
          <div className="players-row">
            {game.players.map((p) => (
              <div
                key={p.id}
                className={`player-pill ${p.isCurrentTurn ? 'active-turn' : ''} ${
                  p.id === myPlayerId ? 'is-me' : ''
                }`}
              >
                <span
                  className={`status-dot ${p.connected ? 'online' : 'offline'} ${
                    p.isCurrentTurn && game.status === 'playing' ? 'turn-active-dot' : ''
                  }`}
                />
                <span className="p-name">{p.name}</span>
                <span className="p-cards">{p.handCount}장</span>
              </div>
            ))}
          </div>

          <div className={`turn-banner ${isMyTurn ? 'my-turn' : ''}`}>
            {game.status === 'playing' ? (
              isMyTurn ? (
                <>
                  <span className="turn-pulse" />
                  <span>
                    <strong>내 차례!</strong> {game.playedThisTurnCount}/{game.requiredPlaysThisTurn}장 제출
                  </span>
                </>
              ) : (
                <span>
                  <strong>{currentTurnPlayer?.name}</strong>님 차례...
                </span>
              )
            ) : game.status === 'won' ? (
              <span>🏆 완벽한 승리!</span>
            ) : (
              <span>게임 종료 · 남은 {game.remainingCards}장</span>
            )}
          </div>
        </section>

        {/* Stuck Mid-Turn Warning Banner */}
        {game.isStuckMidTurn && isMyTurn && (
          <div className="stuck-banner">
            <div>
              <strong>더 이상 낼 수 있는 카드가 없어요!</strong>
              <span>
                {game.canUndo
                  ? '방금 낸 카드를 되돌리거나, 정말 막혔다면 종료하세요.'
                  : '최소 장수를 채울 수 없어 게임이 종료돼요.'}
              </span>
            </div>
            <div className="stuck-actions">
              {game.canUndo && (
                <button type="button" className="btn btn-ghost btn-sm" onClick={onUndo}>
                  <Undo2 size={15} /> 되돌리기
                </button>
              )}
              <button type="button" className="btn btn-danger btn-sm" onClick={onGiveUp}>
                <Flag size={15} /> 게임 종료
              </button>
            </div>
          </div>
        )}

        {/* 4 Foundation Piles */}
        <section className="piles-grid" aria-label="카드 더미">
          {game.piles.map((pile, index) => {
            const hl = pileHighlights[pile.id];
            const isAsc = pile.direction === 'asc';
            const isLastTarget =
              game.lastAction?.type === 'play' && game.lastAction?.pileId === pile.id;
            const isDragTarget = dragOverPile === pile.id && hl.valid;
            const dontTouchSignals = pile.signals.filter((s) => s.type === 'dont_touch');
            const myDontTouch = dontTouchSignals.some((s) => s.playerId === myPlayerId);

            return (
              <div key={pile.id} className="pile-column">
                <div
                  role="button"
                  tabIndex={hl.valid ? 0 : -1}
                  onClick={() => handlePileClick(pile)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') handlePileClick(pile);
                  }}
                  onDragOver={(e) => {
                    if (hl.valid) {
                      e.preventDefault();
                      setDragOverPile(pile.id);
                    }
                  }}
                  onDragLeave={() => {
                    if (dragOverPile === pile.id) setDragOverPile(null);
                  }}
                  onDrop={(e) => handleDropOnPile(e, pile)}
                  className={[
                    'pile-card',
                    isAsc ? 'pile-asc' : 'pile-desc',
                    hl.valid ? 'pile-valid' : '',
                    hl.isBackwards ? 'pile-backwards' : '',
                    isDragTarget ? 'pile-drag-over' : '',
                    pile.isFireActive ? 'pile-fire-alert' : '',
                    dontTouchSignals.length > 0 && !hl.valid ? 'pile-dont-touch' : '',
                    pile.recentPlay && !hl.valid && !pile.isFireActive && dontTouchSignals.length === 0
                      ? 'pile-recent-play'
                      : '',
                    isLastTarget ? 'pile-just-played' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >
                  <div className="pile-header">
                    <span className="pile-dir-badge">
                      {isAsc ? <ArrowUp size={13} /> : <ArrowDown size={13} />}
                      {isAsc ? `오름 ${index + 1}` : `내림 ${index - 1}`}
                    </span>
                    <span className="pile-header-status">
                      {pile.isFireActive ? (
                        <span className="fire-must-badge">🔥 꼭 덮기!</span>
                      ) : hl.isBackwards ? (
                        <span className="backwards-badge">
                          <Zap size={11} /> 10 역행!
                        </span>
                      ) : hl.valid ? (
                        <span className="valid-diff-badge">
                          놓기 ({hl.diff > 0 ? `+${hl.diff}` : hl.diff})
                        </span>
                      ) : dontTouchSignals.length > 0 ? (
                        <span className="signal-inline-badge">
                          ✋ {dontTouchSignals.map((s) => s.playerName).join(', ')}
                        </span>
                      ) : pile.recentPlay ? (
                        <span
                          className={`recent-play-badge ${
                            pile.recentPlay.isBackwards ? 'is-backwards' : ''
                          }`}
                        >
                          {pile.recentPlay.prevTop}→{pile.recentPlay.card}
                          {pile.recentPlay.isBackwards ? '⚡' : ''}
                        </span>
                      ) : null}
                    </span>
                  </div>

                  <div
                    className={`pile-number-area ${isAsc ? 'pile-face-asc' : 'pile-face-desc'} ${
                      pile.count === 0 ? 'is-start-card' : ''
                    }`}
                  >
                    {pile.count > 0 && (
                      <span className="pile-bg-watermark" aria-hidden="true">
                        {pile.startValue}
                      </span>
                    )}
                    <span className="pile-corner top-left">{pile.top}</span>
                    <span className="pile-big-num">
                      {pile.top}
                      {pile.isFireCardOnTop && (
                        <Flame size={20} className="inline-fire-icon" />
                      )}
                    </span>
                    <span className="pile-corner bottom-right">{pile.top}</span>
                  </div>

                  {/* Single clean "건드리지 마" toggle button inside the pile box */}
                  {game.status === 'playing' && (
                    <button
                      type="button"
                      className={`dont-touch-btn ${myDontTouch ? 'active' : ''}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        e.currentTarget.blur();
                        onToggleSignal(pile.id, 'dont_touch');
                      }}
                    >
                      <span>✋</span>
                      <span>{myDontTouch ? '건드리지 마 해제' : '건드리지 마'}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </section>

        {/* Action Controls & Quick Reactions */}
        <section className="controls-bar">
          <div className="reaction-bar" aria-label="이모지 소통">
            {QUICK_REACTIONS.map((r) => (
              <button
                key={r.text}
                type="button"
                className="reaction-btn"
                onClick={() => onSendReaction(r.emoji, r.text)}
                title={r.text}
              >
                <span>{r.emoji}</span>
                <span className="reaction-label">{r.text}</span>
              </button>
            ))}
          </div>

          <div className="turn-actions">
            <button
              type="button"
              className="btn btn-ghost undo-btn"
              disabled={!game.canUndo}
              onClick={onUndo}
              title="방금 낸 카드 되돌리기 (단축키 Z)"
            >
              <Undo2 size={16} />
              <span>되돌리기</span>
              <kbd className="kbd-hint">Z</kbd>
            </button>

            <button
              type="button"
              className={`btn btn-lg end-turn-btn ${
                game.canEndTurn ? 'btn-success pulse-ready' : 'btn-muted'
              }`}
              disabled={!game.canEndTurn}
              onClick={onEndTurn}
              title="턴 종료하고 카드 뽑기 (단축키 Enter)"
            >
              <CheckCircle2 size={18} />
              <span>
                {isMyTurn
                  ? game.canEndTurn
                    ? '턴 종료 & 카드 뽑기'
                    : game.endTurnReason || '카드를 내주세요'
                  : currentTurnPlayer
                  ? `${currentTurnPlayer.name}님 차례`
                  : '상대방 차례'}
              </span>
              {game.canEndTurn && <kbd className="kbd-hint">Enter</kbd>}
            </button>
          </div>
        </section>

        {/* My Hand */}
        <section className="hand-section" aria-label="내 손패">
          <div className="hand-header">
            <span>
              내 손패 <strong>{game.myHand.length}장</strong>
              {isMyTurn && (
                <span className="hand-guide">
                  {selectedCard !== null
                    ? ` · ${selectedCard}번 놓을 더미 선택`
                    : ' · 카드 선택 후 더미를 눌러주세요'}
                </span>
              )}
            </span>
          </div>

          <div className={`hand-cards ${game.handSize === 6 ? 'hand-cols-3' : ''}`}>
            {game.myHand.map((card) => {
              const playability = getCardPlayability(card, game.piles);
              const isSelected = selectedCard === card;
              const isFire = game.onFire && FIRE_CARDS.has(card);
              const disabled = !isMyTurn || !playability.canPlay;

              return (
                <button
                  key={card}
                  type="button"
                  draggable={isMyTurn && playability.canPlay}
                  onDragStart={(e) => {
                    if (!isMyTurn || !playability.canPlay) return;
                    e.dataTransfer.setData('text/plain', String(card));
                    setDraggingCard(card);
                    setSelectedCard(card);
                  }}
                  onDragEnd={() => {
                    setDraggingCard(null);
                    setDragOverPile(null);
                  }}
                  onClick={() => handleCardClick(card)}
                  disabled={disabled && !isSelected}
                  className={[
                    'hand-card',
                    isSelected ? 'selected' : '',
                    !isMyTurn ? 'waiting' : '',
                    isMyTurn && !playability.canPlay ? 'unplayable' : '',
                    isMyTurn && playability.hasBackwards ? 'has-backwards' : '',
                    isFire ? 'is-fire-card' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >
                  <span className="hc-corner top">{card}</span>
                  {isMyTurn && playability.hasBackwards && (
                    <span className="hc-zap" title="10 역행 가능!">
                      <Zap size={11} />
                    </span>
                  )}
                  {isFire && (
                    <span className="hc-fire" title="불타는 카드">
                      <Flame size={11} />
                    </span>
                  )}
                  <span className="hc-number">{card}</span>
                  <span className="hc-corner bottom">{card}</span>
                </button>
              );
            })}
            {game.myHand.length === 0 && (
              <div className="empty-hand-msg">손패를 모두 털었어요! 🎉</div>
            )}
          </div>
        </section>
      </main>

      {/* Game End Modal */}
      {game.status !== 'playing' && (() => {
        const clearedCards = 98 - game.remainingCards;
        const clearedPct = Math.round((clearedCards / 98) * 100);
        const bestCleared =
          room.record?.bestRemaining !== null && room.record?.bestRemaining !== undefined
            ? 98 - room.record.bestRemaining
            : clearedCards;
        const isNewBest =
          room.record?.played > 1 && clearedCards >= bestCleared && clearedCards > 0;

        return (
          <div className="modal-backdrop">
            <div className={`modal-card result-modal ${game.status}`}>
              <div className="result-emoji">
                {game.status === 'won' ? '🏆' : game.remainingCards <= 10 ? '🔥' : '💔'}
              </div>
              <h2>{game.rankInfo?.title}</h2>
              <p className="result-sub">{game.rankInfo?.subtitle}</p>

              {/* Absolute Achievement Progress */}
              <div className="result-progress-card">
                <div className="result-progress-top">
                  <span className="result-score-big">
                    <strong>{clearedCards}</strong> / 98장 성공
                  </span>
                  <span className="result-pct-badge">{clearedPct}% 달성</span>
                </div>
                <div className="result-progress-track">
                  <div
                    className="result-progress-fill"
                    style={{ width: `${clearedPct}%` }}
                  />
                </div>
                <div className="result-progress-meta">
                  <span>남은 카드 {game.remainingCards}장</span>
                  <span>
                    {isNewBest ? '🎉 최고 기록 갱신! ' : ''}
                    이 방 최고: <strong>{bestCleared}/98장 ({Math.round((bestCleared / 98) * 100)}%)</strong>
                  </span>
                </div>
              </div>

              <div className="result-metrics">
                <div className="metric-box">
                  <span>내려놓은 카드</span>
                  <strong>{clearedCards}장</strong>
                </div>
                <div className="metric-box">
                  <span>총 턴 수</span>
                  <strong>{game.stats.turnsCount}턴</strong>
                </div>
                <div className="metric-box">
                  <span>⚡ 10 역행</span>
                  <strong>{game.stats.backwardsCount}회</strong>
                </div>
              </div>

              {/* Blame / Accountability Report */}
              {game.playerReport && game.playerReport.length > 0 && (
                <div className="blame-report">
                  <div className="blame-header">
                    <h4>👀 책임 공방 리포트</h4>
                    <span>점프한 숫자 칸 합계 (⚡역행 -10 차감)</span>
                  </div>
                  <div className="blame-list">
                    {game.playerReport.map((r) => (
                      <div
                        key={r.id}
                        className={`blame-row ${r.tag ? `blame-${r.tag}` : ''}`}
                      >
                        <div className="blame-top">
                          <span className="blame-name">{r.name}</span>
                          {r.tag === 'culprit' && (
                            <span className="blame-badge culprit">🚨 범인 유력</span>
                          )}
                          {r.tag === 'mvp' && (
                            <span className="blame-badge mvp">😇 알뜰 MVP</span>
                          )}
                          {r.tag === 'tie' && (
                            <span className="blame-badge tie">🤝 공동 책임</span>
                          )}
                          <span className="blame-avg">
                            평균 <strong>{r.avgJump > 0 ? `+${r.avgJump}` : r.avgJump}</strong>칸
                          </span>
                        </div>
                        <div className="blame-sub">
                          <span>총 {r.netJump > 0 ? `+${r.netJump}` : r.netJump}칸 ({r.playedCount}장)</span>
                          <span>최대 한 방 +{r.maxJump}</span>
                          <span>⚡ 역행 {r.backwardsCount}회</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {game.status === 'lost' && (
                <div className="reveal-hands">
                  <h4>서로 들고 있던 남은 손패 공개 👀</h4>
                  <div className="reveal-list">
                    {game.players.map((p) => (
                      <div key={p.id} className="reveal-player">
                        <span className="reveal-name">{p.name}</span>
                        <div className="reveal-cards">
                          {p.hand && p.hand.length > 0 ? (
                            p.hand.map((c) => (
                              <span key={c} className="mini-reveal-card">
                                {c}
                              </span>
                            ))
                          ) : (
                            <span className="muted-note">없음</span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="result-actions">
                {isHost ? (
                  <>
                    <button
                      type="button"
                      className="btn btn-primary btn-lg"
                      onClick={onRestartGame}
                    >
                      <RotateCcw size={17} />
                      바로 다시 도전하기!
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost"
                      onClick={onReturnLobby}
                    >
                      <Users size={16} />
                      대기실로 (설정 변경)
                    </button>
                  </>
                ) : (
                  <div className="guest-wait-box">
                    방장이 다시 시작하기를 기다리고 있어요...
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
