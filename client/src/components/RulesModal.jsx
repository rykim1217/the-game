import React from 'react';
import { X, ArrowUpDown, Zap, Flame, Hand, Layers } from 'lucide-react';

export default function RulesModal({ onClose }) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card rules-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>게임 규칙 (한눈에 보기)</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="닫기">
            <X size={20} />
          </button>
        </div>

        <div className="rules-body">
          <div className="rule-item">
            <div className="rule-icon rule-icon-goal">🎯</div>
            <div>
              <h3>목표</h3>
              <p>2~99 카드 <strong>98장</strong>을 다 함께 모두 내려놓기</p>
            </div>
          </div>

          <div className="rule-item">
            <div className="rule-icon rule-icon-asc">
              <ArrowUpDown size={17} />
            </div>
            <div>
              <h3>올리는 방향</h3>
              <p>
                <span className="text-asc">1 ↑</span> 더 큰 수 ·{' '}
                <span className="text-desc">100 ↓</span> 더 작은 수
              </p>
            </div>
          </div>

          <div className="rule-item">
            <div className="rule-icon rule-icon-gold">
              <Zap size={17} />
            </div>
            <div>
              <h3>10의 법칙 (역행)</h3>
              <p>
                정확히 <strong>10 차이</strong>면 반대 방향도 가능 (57→47 / 42→52)
              </p>
            </div>
          </div>

          <div className="rule-item">
            <div className="rule-icon rule-icon-turn">
              <Layers size={17} />
            </div>
            <div>
              <h3>내 차례</h3>
              <p>
                최소 <strong>2장</strong> 내고 턴 종료 · 덱이 비면 <strong>1장</strong>
              </p>
            </div>
          </div>

          <div className="rule-item">
            <div className="rule-icon rule-icon-chat">
              <Hand size={17} />
            </div>
            <div>
              <h3>소통</h3>
              <p>
                숫자 말하기 금지! <strong>✋ 건드리지 마</strong>와 이모지로 소통
              </p>
            </div>
          </div>

          <div className="rule-item">
            <div className="rule-icon rule-icon-fire">
              <Flame size={17} />
            </div>
            <div>
              <h3>불타는 카드 (선택)</h3>
              <p>
                <strong>22~77</strong>이 맨 위면 다음 차례에 반드시 덮기
              </p>
            </div>
          </div>
        </div>

        <button type="button" className="btn btn-primary btn-full" onClick={onClose}>
          확인
        </button>
      </div>
    </div>
  );
}
