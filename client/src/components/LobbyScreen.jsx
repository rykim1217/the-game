import React, { useState } from 'react';
import {
  Copy,
  Check,
  Crown,
  Play,
  Flame,
  ShieldAlert,
  LogOut,
  HelpCircle,
  Trophy,
} from 'lucide-react';

export default function LobbyScreen({
  room,
  myPlayerId,
  onUpdateOptions,
  onStartGame,
  onLeaveRoom,
  onOpenRules,
}) {
  const [copiedType, setCopiedType] = useState(null);
  const isHost = room.hostId === myPlayerId;
  const inviteUrl = `${window.location.origin}/?room=${room.code}`;

  const copyText = async (text, type) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedType(type);
    setTimeout(() => setCopiedType(null), 2000);
  };

  const handSizeText =
    room.players.length <= 1
      ? '8장 (1인)'
      : room.players.length === 2
      ? '7장 (2인)'
      : `6장 (${room.players.length}인)`;

  return (
    <div className="lobby-wrap">
      <div className="lobby-card">
        <div className="lobby-top">
          <div>
            <span className="eyebrow">대기실</span>
            <h1 className="lobby-code-title">방 코드 {room.code}</h1>
          </div>
          <div className="lobby-top-actions">
            <button type="button" className="icon-btn" onClick={onOpenRules} title="규칙 보기">
              <HelpCircle size={20} />
            </button>
            <button type="button" className="icon-btn" onClick={onLeaveRoom} title="방 나가기">
              <LogOut size={20} />
            </button>
          </div>
        </div>

        <div className="invite-box">
          <div className="invite-info">
            <span className="invite-label">친구 초대 링크 (카톡에 그대로 보내세요!)</span>
            <code className="invite-url">{inviteUrl}</code>
          </div>
          <div className="invite-btns">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => copyText(inviteUrl, 'link')}
            >
              {copiedType === 'link' ? <Check size={16} /> : <Copy size={16} />}
              {copiedType === 'link' ? '복사됨!' : '링크 복사'}
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => copyText(room.code, 'code')}
            >
              {copiedType === 'code' ? '코드 복사됨' : '코드만 복사'}
            </button>
          </div>
        </div>

        {room.record && room.record.played > 0 && (
          <div className="record-banner">
            <Trophy size={16} />
            <span>
              이 방 기록: <strong>{room.record.played}전 {room.record.wins}승</strong>
              {room.record.bestRemaining !== null && (
                <> · 최고 기록 <strong>남은 카드 {room.record.bestRemaining}장</strong></>
              )}
            </span>
          </div>
        )}

        <div className="lobby-section">
          <div className="section-head">
            <h2>참가자 ({room.players.length}/5)</h2>
            <span className="pill">손패 {handSizeText}</span>
          </div>
          <div className="player-list">
            {room.players.map((p) => (
              <div key={p.id} className={`player-chip ${p.id === myPlayerId ? 'is-me' : ''}`}>
                <span className={`status-dot ${p.connected ? 'online' : 'offline'}`} />
                <span className="player-chip-name">
                  {p.name}
                  {p.id === myPlayerId && <em className="me-tag">나</em>}
                </span>
                {p.isHost && (
                  <span className="host-badge">
                    <Crown size={13} /> 방장
                  </span>
                )}
              </div>
            ))}
            {room.players.length === 1 && (
              <div className="waiting-hint">
                상대방이 들어오길 기다리고 있어요 — 혼자 바로 시작할 수도 있어요!
              </div>
            )}
          </div>
        </div>

        <div className="lobby-section">
          <div className="section-head">
            <h2>게임 설정</h2>
            {!isHost && <span className="muted-note">방장이 설정을 변경할 수 있어요</span>}
          </div>

          <div className="options-grid">
            <button
              type="button"
              disabled={!isHost}
              className={`option-tile ${room.options.mode === 'normal' ? 'selected' : ''}`}
              onClick={() => onUpdateOptions({ mode: 'normal' })}
            >
              <strong>기본 모드</strong>
              <span>매 턴 최소 2장 내기 (공식 룰)</span>
            </button>
            <button
              type="button"
              disabled={!isHost}
              className={`option-tile ${room.options.mode === 'hard' ? 'selected' : ''}`}
              onClick={() => onUpdateOptions({ mode: 'hard' })}
            >
              <div className="option-title-row">
                <ShieldAlert size={15} />
                <strong>어려움 모드</strong>
              </div>
              <span>매 턴 최소 3장 내기 (고수 도전!)</span>
            </button>
          </div>

          <label className={`fire-toggle ${room.options.onFire ? 'active' : ''} ${!isHost ? 'disabled' : ''}`}>
            <input
              type="checkbox"
              checked={room.options.onFire}
              disabled={!isHost}
              onChange={(e) => onUpdateOptions({ onFire: e.target.checked })}
            />
            <Flame size={18} className="fire-icon" />
            <div>
              <strong>불타는 카드 규칙 추가 (22, 33, 44, 55, 66, 77)</strong>
              <p>불타는 카드가 맨 위에 남으면 다음 사람이 꼭 덮어야 해요!</p>
            </div>
          </label>
        </div>

        {isHost ? (
          <button
            type="button"
            className="btn btn-primary btn-full btn-lg start-btn"
            onClick={onStartGame}
          >
            <Play size={18} />
            {room.players.length === 1 ? '솔로 게임 시작하기' : `${room.players.length}인 협력 게임 시작하기`}
          </button>
        ) : (
          <div className="guest-wait-box">
            방장이 게임을 시작하면 바로 시작돼요!
          </div>
        )}
      </div>
    </div>
  );
}
