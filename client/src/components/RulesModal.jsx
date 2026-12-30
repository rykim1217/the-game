import React from 'react';
import { X, ArrowUp, ArrowDown, Zap, Flame, MessageCircleOff } from 'lucide-react';

export default function RulesModal({ onClose }) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card rules-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>더 게임 (THE GAME) 규칙</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="닫기">
            <X size={20} />
          </button>
        </div>

        <div className="rules-body">
          <div className="rule-item">
            <div className="rule-icon rule-icon-goal">🎯</div>
            <div>
              <h3>목표: 98장 모두 내려놓기</h3>
              <p>
                플레이어들이 모두 한 팀! <strong>2~99 숫자 카드 98장</strong>을 4개 더미에
                전부 내려놓으면 승리해요. (10장 이하만 남겨도 고수!)
              </p>
            </div>
          </div>

          <div className="rule-item">
            <div className="rule-icon rule-icon-asc">
              <ArrowUp size={18} />
            </div>
            <div>
              <h3>오름차순 (1 ↑) & 내림차순 (100 ↓)</h3>
              <p>
                <span className="text-asc">1 ↑ 더미</span>에는 놓인 카드보다{' '}
                <strong>더 큰 숫자</strong>를,{' '}
                <span className="text-desc">100 ↓ 더미</span>에는{' '}
                <strong>더 작은 숫자</strong>를 올려야 해요.
              </p>
            </div>
          </div>

          <div className="rule-item">
            <div className="rule-icon rule-icon-gold">
              <Zap size={18} />
            </div>
            <div>
              <h3>핵심 기술: 10의 법칙 (역행 트릭)</h3>
              <p>
                정확히 <strong>10 차이</strong>가 나는 숫자는 반대 방향으로도 낼 수 있어요!
                <br />
                예: 오름차순 <strong>57</strong> 위에 <strong>47</strong> / 내림차순{' '}
                <strong>42</strong> 위에 <strong>52</strong>
              </p>
            </div>
          </div>

          <div className="rule-item">
            <div className="rule-icon rule-icon-turn">🃏</div>
            <div>
              <h3>내 차례 진행</h3>
              <p>
                매 턴 <strong>최소 2장</strong> 이상(어려움 모드는 3장) 내고{' '}
                <strong>턴 종료</strong>를 누르면 낸 만큼 새로 뽑아요.
                <br />
                더미(덱)에 남은 카드가 0장이 되면 <strong>최소 1장</strong>만 내도 돼요.
              </p>
            </div>
          </div>

          <div className="rule-item">
            <div className="rule-icon rule-icon-fire">
              <Flame size={18} />
            </div>
            <div>
              <h3>선택 규칙: 불타는 카드 🔥</h3>
              <p>
                22, 33, 44, 55, 66, 77 카드가 더미 맨 위에 남으면 다음 차례 플레이어가{' '}
                <strong>반드시 그 위에 카드를 덮어야</strong> 해요!
              </p>
            </div>
          </div>

          <div className="rule-item">
            <div className="rule-icon rule-icon-chat">
              <MessageCircleOff size={18} />
            </div>
            <div>
              <h3>소통 규칙</h3>
              <p>
                정확한 숫자나 범위는 말하지 말고, 더미 아래{' '}
                <strong>✋ 건드리지 마 / 👀 여기 쓸게 / ⚡ 10 점프!</strong> 신호로 호흡을
                맞춰보세요!
              </p>
            </div>
          </div>
        </div>

        <button type="button" className="btn btn-primary btn-full" onClick={onClose}>
          이해했어요!
        </button>
      </div>
    </div>
  );
}
