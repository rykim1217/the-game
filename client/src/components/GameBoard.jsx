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
  History,
} from 'lucide-react';
import {
  FIRE_CARDS,
  canPlayCardOnPile,
  getCardPlayability,
  SIGNAL_META,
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
  const [showHistoryMobile, setShowHistoryMobile] = useState(false);
  const [openSignalPile, setOpenSignalPile] = useState(null);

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
        setOpenSignalPile(null);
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
    setOpenSignalPile(null);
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
          {game.mode === 'hard' && <span className="mode-pill hard">어려움 3장</span>}
          {game.onFire && <span className="mode-pill fire">🔥 불타는 카드</span>}
        </div>

        <div className="header-center">
          <div className="progress-box">
            <div className="progress-meta">
              <span>남은 카드 <strong>{game.remainingCards}</strong> / 98</span>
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
            className="icon-btn mobile-only"
            onClick={() => setShowHistoryMobile((v) => !v)}
            title="진행 기록"
          >
            <History size={18} />
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={onToggleSound}
            title={soundEnabled ? '효과음 끄기' : '효과음 켜기'}
          >
            {soundEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}
          </button>
          <button type="button" className="icon-btn" onClick={onOpenRules} title="규칙">
            <HelpCircle size={18} />
          </button>
          <button type="button" className="icon-btn" onClick={onLeaveRoom} title="나가기">
            <LogOut size={18} />
          </button>
        </div>
      </header>

      {/* Main Layout: Table + Desktop Side History */}
      <div className="game-layout">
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
                  <span className={`status-dot ${p.connected ? 'online' : 'offline'}`} />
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
                      <strong>내 차례!</strong> 이번 턴 {game.playedThisTurnCount} /{' '}
                      {game.requiredPlaysThisTurn}장 제출
                    </span>
                  </>
                ) : (
                  <span>
                    <strong>{currentTurnPlayer?.name}</strong>님이 고민 중...
                  </span>
                )
              ) : game.status === 'won' ? (
                <span>🏆 완벽한 승리!</span>
              ) : (
                <span>게임 종료 · 남은 카드 {game.remainingCards}장</span>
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
                    ? '방금 낸 카드를 되돌려서 다른 방법을 찾거나, 정말 막혔다면 종료하세요.'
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
              const mySignal = pile.signals.find((s) => s.playerId === myPlayerId)?.type || null;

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
                      isLastTarget ? 'pile-just-played' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                  >
                    <div className="pile-header">
                      <span className="pile-dir-badge">
                        {isAsc ? <ArrowUp size={14} /> : <ArrowDown size={14} />}
                        {isAsc ? `오름 ${index + 1}` : `내림 ${index - 1}`}
                      </span>
                      <span className="pile-count">{pile.count}장</span>
                    </div>

                    <div className="pile-number-area">
                      <span className="pile-corner top-left">{pile.top}</span>
                      <span className="pile-big-num">
                        {pile.top}
                        {pile.isFireCardOnTop && (
                          <Flame size={22} className="inline-fire-icon" />
                        )}
                      </span>
                      <span className="pile-corner bottom-right">{pile.top}</span>
                    </div>

                    <div className="pile-footer-hint">
                      {pile.isFireActive ? (
                        <span className="fire-must-badge">🔥 꼭 덮어야 해요!</span>
                      ) : hl.isBackwards ? (
                        <span className="backwards-badge">
                          <Zap size={13} /> 10 역행! ({activeCard})
                        </span>
                      ) : hl.valid ? (
                        <span className="valid-diff-badge">
                          여기에 놓기 ({hl.diff > 0 ? `+${hl.diff}` : hl.diff})
                        </span>
                      ) : (
                        <span className="pile-range-hint">
                          {isAsc ? '큰 수 · 또는 -10' : '작은 수 · 또는 +10'}
                        </span>
                      )}
                    </div>

                    {/* Active signals on this pile */}
                    {pile.signals.length > 0 && (
                      <div className="pile-signals-overlay">
                        {pile.signals.map((sig) => {
                          const meta = SIGNAL_META[sig.type];
                          if (!meta) return null;
                          return (
                            <span
                              key={sig.playerId}
                              className={`signal-tag ${meta.colorClass}`}
                            >
                              {meta.emoji} {sig.playerName}: {meta.label}
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Quick signal bar under each pile */}
                  {game.status === 'playing' && (
                    <div className="pile-signal-controls">
                      {Object.entries(SIGNAL_META).map(([sigKey, meta]) => (
                        <button
                          key={sigKey}
                          type="button"
                          className={`sig-mini-btn ${mySignal === sigKey ? 'active' : ''}`}
                          onClick={() => onToggleSignal(pile.id, sigKey)}
                          title={`${meta.label} 표시`}
                        >
                          <span>{meta.emoji}</span>
                          <span className="sig-mini-text">{meta.label}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </section>

          {/* Action Controls & Quick Reactions */}
          <section className="controls-bar">
            <div className="turn-actions">
              <button
                type="button"
                className="btn btn-ghost"
                disabled={!game.canUndo}
                onClick={onUndo}
                title="방금 낸 카드 되돌리기 (단축키 Z)"
              >
                <Undo2 size={16} />
                되돌리기
                <kbd className="kbd-hint">Z</kbd>
              </button>

              <button
                type="button"
                className={`btn btn-lg ${game.canEndTurn ? 'btn-success pulse-ready' : 'btn-muted'}`}
                disabled={!game.canEndTurn}
                onClick={onEndTurn}
                title="턴 종료하고 카드 뽑기 (단축키 Enter)"
              >
                <CheckCircle2 size={18} />
                {isMyTurn
                  ? game.canEndTurn
                    ? '턴 종료 & 카드 뽑기'
                    : game.endTurnReason || '카드를 내주세요'
                  : '상대방 차례'}
                {game.canEndTurn && <kbd className="kbd-hint">Enter</kbd>}
              </button>
            </div>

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
          </section>

          {/* My Hand */}
          <section className="hand-section" aria-label="내 손패">
            <div className="hand-header">
              <span>
                내 손패 <strong>{game.myHand.length}장</strong>
                {isMyTurn && (
                  <span className="hand-guide">
                    {selectedCard !== null
                      ? ` · ${selectedCard}번 카드를 놓을 더미를 눌러주세요`
                      : ' · 카드를 클릭하거나 더미로 드래그하세요'}
                  </span>
                )}
              </span>
            </div>

            <div className="hand-cards">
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
                        <Zap size={12} />
                      </span>
                    )}
                    {isFire && (
                      <span className="hc-fire" title="불타는 카드">
                        <Flame size={12} />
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

        {/* Side History Panel (Desktop always visible, mobile toggleable) */}
        <aside className={`history-panel ${showHistoryMobile ? 'mobile-open' : ''}`}>
          <div className="history-header">
            <h3>최근 기록</h3>
            <span className="pill-sm">턴 {game.stats.turnsCount}</span>
          </div>
          <div className="history-stats">
            <div>
              <span>낸 카드</span>
              <strong>{game.stats.totalPlayed}장</strong>
            </div>
            <div>
              <span>⚡ 10 역행</span>
              <strong>{game.stats.backwardsCount}회</strong>
            </div>
          </div>
          <ul className="history-list">
            {game.history.length === 0 && (
              <li className="history-empty">아직 낸 카드가 없어요. 화이팅!</li>
            )}
            {game.history.map((item) => (
              <li key={item.id} className={`history-item ${item.isBackwards ? 'is-backwards' : ''}`}>
                {item.type === 'play' ? (
                  <>
                    <strong>{item.playerName}</strong>님이{' '}
                    <span className={item.direction === 'asc' ? 'text-asc' : 'text-desc'}>
                      {item.direction === 'asc'
                        ? `오름 ${item.pileId + 1}`
                        : `내림 ${item.pileId - 1}`}
                    </span>
                    에 <strong>{item.card}</strong> 제출
                    {item.isBackwards && <span className="mini-zap">⚡역행!</span>}
                  </>
                ) : item.type === 'end_turn' ? (
                  <span className="history-turn-sep">
                    {item.playerName}님 턴 종료 ({item.playedCount}장 제출 · {item.drawnCount}장 보충)
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        </aside>
      </div>

      {/* Game End Modal */}
      {game.status !== 'playing' && (
        <div className="modal-backdrop">
          <div className={`modal-card result-modal ${game.status}`}>
            <div className="result-emoji">
              {game.status === 'won' ? '🏆' : game.remainingCards <= 10 ? '🔥' : '💔'}
            </div>
            <h2>{game.rankInfo?.title}</h2>
            <p className="result-sub">{game.rankInfo?.subtitle}</p>

            <div className="result-metrics">
              <div className="metric-box">
                <span>남은 카드</span>
                <strong>{game.remainingCards}장</strong>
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
      )}
    </div>
  );
}
