import React, { useEffect, useState, useRef, useCallback } from 'react';
import { io } from 'socket.io-client';
import LandingScreen from './components/LandingScreen';
import LobbyScreen from './components/LobbyScreen';
import GameBoard from './components/GameBoard';
import RulesModal from './components/RulesModal';
import { sound } from './utils/sound';

const SESSION_KEY = 'thegame_session_v1';
const NAME_KEY = 'thegame_nickname_v1';

function readInitialRoomFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const code = params.get('room');
  return code ? code.trim().toUpperCase().slice(0, 6) : '';
}

export default function App() {
  const socketRef = useRef(null);
  const lastSeenActionIdRef = useRef(null);
  const [connected, setConnected] = useState(false);
  const [room, setRoom] = useState(null);
  const [myPlayerId, setMyPlayerId] = useState(null);
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);
  const [reactions, setReactions] = useState([]);
  const [showRules, setShowRules] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [initialRoomCode] = useState(readInitialRoomFromUrl);
  const [savedName, setSavedName] = useState(() => localStorage.getItem(NAME_KEY) || '');

  const showToast = useCallback((msg, variant = 'info') => {
    setToast({ id: Date.now(), msg, variant });
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    sound.enabled = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    const socket = io({
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 800,
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      setConnected(true);
      // Auto-rejoin previous session on refresh / reconnect
      try {
        const raw = sessionStorage.getItem(SESSION_KEY);
        if (raw) {
          const saved = JSON.parse(raw);
          if (saved?.code && saved?.playerId) {
            socket.emit(
              'room:join',
              { code: saved.code, playerId: saved.playerId, name: saved.name },
              (res) => {
                if (res?.ok) {
                  setMyPlayerId(res.playerId);
                } else {
                  sessionStorage.removeItem(SESSION_KEY);
                  setRoom(null);
                  setMyPlayerId(null);
                }
              }
            );
          }
        }
      } catch {
        // ignore
      }
    });

    socket.on('disconnect', () => {
      setConnected(false);
    });

    socket.on('room:state', (nextRoom) => {
      setRoom(nextRoom);
      setError('');

      const act = nextRoom?.game?.lastAction;
      if (act && act.id && act.id !== lastSeenActionIdRef.current) {
        lastSeenActionIdRef.current = act.id;
        if (act.type === 'play') {
          const pileLabel =
            act.direction === 'asc'
              ? `오름 ${act.pileId + 1}`
              : `내림 ${act.pileId - 1}`;
          const bubble = {
            id: `play_${act.id}`,
            kind: act.isBackwards ? 'backwards' : act.direction,
            playerName: act.playerName,
            emoji: act.isBackwards ? '⚡' : act.direction === 'asc' ? '🔺' : '🔻',
            text: `${pileLabel}  ${act.prevTop} → ${act.card}${act.isBackwards ? ' 역행!' : ''}`,
          };
          setReactions((prev) => [...prev.slice(-4), bubble]);
          setTimeout(() => {
            setReactions((prev) => prev.filter((r) => r.id !== bubble.id));
          }, 3000);
        }
      }
    });

    socket.on('room:reaction', (item) => {
      sound.playPop();
      setReactions((prev) => [...prev.slice(-6), item]);
      setTimeout(() => {
        setReactions((prev) => prev.filter((r) => r.id !== item.id));
      }, 2800);
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  const persistSession = (code, playerId, name) => {
    setMyPlayerId(playerId);
    setSavedName(name);
    localStorage.setItem(NAME_KEY, name);
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({ code, playerId, name }));
    const url = new URL(window.location.href);
    url.searchParams.set('room', code);
    window.history.replaceState({}, '', url.toString());
  };

  const clearSession = () => {
    sessionStorage.removeItem(SESSION_KEY);
    setRoom(null);
    setMyPlayerId(null);
    const url = new URL(window.location.href);
    url.searchParams.delete('room');
    window.history.replaceState({}, '', url.toString());
  };

  const handleCreateRoom = (name) =>
    new Promise((resolve) => {
      setError('');
      socketRef.current.emit('room:create', { name }, (res) => {
        if (res?.ok) {
          persistSession(res.code, res.playerId, name);
        } else {
          setError(res?.error || '방을 만들지 못했어요.');
        }
        resolve(res);
      });
    });

  const handleJoinRoom = (code, name) =>
    new Promise((resolve) => {
      setError('');
      socketRef.current.emit('room:join', { code, name }, (res) => {
        if (res?.ok) {
          persistSession(res.code, res.playerId, name);
        } else {
          setError(res?.error || '방에 들어가지 못했어요.');
        }
        resolve(res);
      });
    });

  const handleStartSolo = async (name) => {
    const res = await handleCreateRoom(name);
    if (res?.ok) {
      socketRef.current.emit('game:start');
    }
  };

  const handleUpdateOptions = (opts) => {
    socketRef.current.emit('room:options', opts);
  };

  const handleStartGame = () => {
    socketRef.current.emit('game:start', {}, (res) => {
      if (res && !res.ok) showToast(res.error, 'error');
    });
  };

  const handleReturnLobby = () => {
    socketRef.current.emit('game:lobby');
  };

  const handleLeaveRoom = () => {
    socketRef.current.emit('room:leave');
    clearSession();
  };

  const handlePlayCard = (card, pileId, isBackwards) => {
    socketRef.current.emit('game:play', { card, pileId }, (res) => {
      if (res?.ok) {
        if (isBackwards) {
          sound.playBackwards();
          showToast('⚡ 10 역행 트릭 성공!', 'gold');
        } else {
          sound.playCard();
        }
      } else if (res?.error) {
        showToast(res.error, 'error');
      }
    });
  };

  const handleUndo = () => {
    socketRef.current.emit('game:undo', {}, (res) => {
      if (res?.ok) {
        sound.playUndo();
      } else if (res?.error) {
        showToast(res.error, 'error');
      }
    });
  };

  const handleEndTurn = () => {
    socketRef.current.emit('game:endTurn', {}, (res) => {
      if (res?.ok) {
        sound.playEndTurn();
      } else if (res?.error) {
        showToast(res.error, 'error');
      }
    });
  };

  const handleGiveUp = () => {
    socketRef.current.emit('game:giveUp');
  };

  const handleToggleSignal = (pileId, type) => {
    sound.playPop();
    socketRef.current.emit('game:signal', { pileId, type });
  };

  const handleSendReaction = (emoji, text) => {
    socketRef.current.emit('room:reaction', { emoji, text });
  };

  return (
    <div className="app-root">
      {/* Connection Warning */}
      {!connected && room && (
        <div className="reconnect-bar">연결이 잠깐 끊어졌어요. 자동으로 다시 연결 중...</div>
      )}

      {/* Floating Reactions & Live Play Alerts */}
      <div className="floating-reactions" aria-live="polite">
        {reactions.map((r) => (
          <div key={r.id} className={`floating-bubble ${r.kind ? `fb-${r.kind}` : ''}`}>
            <span className="fb-emoji">{r.emoji}</span>
            <span className="fb-name">{r.playerName}</span>
            <span className="fb-text">{r.text}</span>
          </div>
        ))}
      </div>

      {/* Toast Notification */}
      {toast && <div className={`toast-banner toast-${toast.variant}`}>{toast.msg}</div>}

      {/* Main Screens */}
      {!room ? (
        <LandingScreen
          initialRoomCode={initialRoomCode}
          savedName={savedName}
          connected={connected}
          error={error}
          onCreateRoom={handleCreateRoom}
          onJoinRoom={handleJoinRoom}
          onStartSolo={handleStartSolo}
          onOpenRules={() => setShowRules(true)}
        />
      ) : !room.game ? (
        <LobbyScreen
          room={room}
          myPlayerId={myPlayerId}
          onUpdateOptions={handleUpdateOptions}
          onStartGame={handleStartGame}
          onLeaveRoom={handleLeaveRoom}
          onOpenRules={() => setShowRules(true)}
        />
      ) : (
        <GameBoard
          room={room}
          myPlayerId={myPlayerId}
          soundEnabled={soundEnabled}
          onToggleSound={() => setSoundEnabled((v) => !v)}
          onPlayCard={handlePlayCard}
          onUndo={handleUndo}
          onEndTurn={handleEndTurn}
          onGiveUp={handleGiveUp}
          onToggleSignal={handleToggleSignal}
          onSendReaction={handleSendReaction}
          onRestartGame={handleStartGame}
          onReturnLobby={handleReturnLobby}
          onLeaveRoom={handleLeaveRoom}
          onOpenRules={() => setShowRules(true)}
        />
      )}

      {showRules && <RulesModal onClose={() => setShowRules(false)} />}
    </div>
  );
}
