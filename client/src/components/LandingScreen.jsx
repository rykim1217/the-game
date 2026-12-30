import React, { useState, useEffect } from 'react';
import { Users, Sparkles, LogIn, HelpCircle, User } from 'lucide-react';

export default function LandingScreen({
  initialRoomCode,
  savedName,
  connected,
  error,
  onCreateRoom,
  onJoinRoom,
  onStartSolo,
  onOpenRules,
}) {
  const [name, setName] = useState(savedName || '');
  const [roomCode, setRoomCode] = useState(initialRoomCode || '');
  const [tab, setTab] = useState(initialRoomCode ? 'join' : 'create');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (initialRoomCode) {
      setRoomCode(initialRoomCode);
      setTab('join');
    }
  }, [initialRoomCode]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!connected || submitting) return;
    setSubmitting(true);
    try {
      if (tab === 'create') {
        await onCreateRoom(name.trim() || '플레이어 1');
      } else {
        await onJoinRoom(roomCode.trim().toUpperCase(), name.trim() || '플레이어 2');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSolo = async () => {
    if (!connected || submitting) return;
    setSubmitting(true);
    try {
      await onStartSolo(name.trim() || '솔로 도전자');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="landing-wrap">
      <div className="landing-hero">
        <div className="hero-cards-deco" aria-hidden="true">
          <div className="deco-card deco-asc">
            <span className="deco-arrow">↑</span>
            <span>1</span>
          </div>
          <div className="deco-card deco-mid">
            <span className="deco-arrow">⚡</span>
            <span>47</span>
          </div>
          <div className="deco-card deco-desc">
            <span className="deco-arrow">↓</span>
            <span>100</span>
          </div>
        </div>

        <h1 className="hero-title">THE GAME</h1>
        <p className="hero-subtitle">
          둘이서, 혹은 다 같이 98장의 카드를 모두 내려놓는 협력 보드게임
        </p>

        <div className="landing-card">
          <div className="tab-row">
            <button
              type="button"
              className={`tab-btn ${tab === 'create' ? 'active' : ''}`}
              onClick={() => setTab('create')}
            >
              <Users size={16} />
              새 방 만들기
            </button>
            <button
              type="button"
              className={`tab-btn ${tab === 'join' ? 'active' : ''}`}
              onClick={() => setTab('join')}
            >
              <LogIn size={16} />
              초대 코드로 참여
            </button>
          </div>

          <form onSubmit={handleSubmit} className="landing-form">
            <label className="field-label">
              <span>내 닉네임</span>
              <input
                type="text"
                maxLength={14}
                placeholder="예: 민지, 현우"
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="nickname"
              />
            </label>

            {tab === 'join' && (
              <label className="field-label">
                <span>방 코드 (4자리)</span>
                <input
                  type="text"
                  maxLength={6}
                  placeholder="예: K7M2"
                  value={roomCode}
                  onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                  className="code-input"
                  required
                />
              </label>
            )}

            {error && <div className="form-error">{error}</div>}

            <button
              type="submit"
              className="btn btn-primary btn-full btn-lg"
              disabled={!connected || submitting || (tab === 'join' && roomCode.trim().length < 4)}
            >
              {!connected
                ? '서버 연결 중...'
                : tab === 'create'
                ? '방 만들고 초대 링크 받기'
                : '방에 들어가기'}
            </button>
          </form>

          <div className="divider-row">
            <span>또는</span>
          </div>

          <div className="secondary-actions">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={handleSolo}
              disabled={!connected || submitting}
            >
              <User size={16} />
              혼자 연습하기 (솔로)
            </button>
            <button type="button" className="btn btn-ghost" onClick={onOpenRules}>
              <HelpCircle size={16} />
              게임 규칙 보기
            </button>
          </div>
        </div>

        <div className="landing-tips">
          <Sparkles size={14} />
          <span>PC에서도, 휴대폰에서도 링크 하나로 바로 같이 플레이할 수 있어요!</span>
        </div>
      </div>
    </div>
  );
}
