const express = require('express');
const http = require('http');
const path = require('path');
const fs = require('fs');
const { Server } = require('socket.io');
const {
  createGame,
  playCard,
  undoLastPlay,
  endTurn,
  giveUp,
  toggleSignal,
  serializeGameForPlayer,
} = require('./gameEngine');

const PORT = process.env.PORT || 3000;
const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
  },
  pingInterval: 15000,
  pingTimeout: 30000,
});

// In-memory room store (cleaned up after 4 hours of inactivity)
const rooms = new Map();
const ROOM_TTL_MS = 4 * 60 * 60 * 1000;

function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 4; i += 1) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return rooms.has(code) ? generateRoomCode() : code;
}

function generatePlayerId() {
  return `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function serializeRoomForPlayer(room, viewerId) {
  return {
    code: room.code,
    options: room.options,
    hostId: room.hostId,
    roundCount: room.roundCount,
    record: room.record,
    players: room.players.map((p) => ({
      id: p.id,
      name: p.name,
      connected: p.connected,
      isHost: p.id === room.hostId,
    })),
    game: room.game
      ? serializeGameForPlayer(
          room.game,
          viewerId,
          room.players.map((p) => ({
            id: p.id,
            connected: p.connected,
            isHost: p.id === room.hostId,
          }))
        )
      : null,
  };
}

function broadcastRoom(room) {
  room.updatedAt = Date.now();
  for (const player of room.players) {
    if (player.socketId) {
      io.to(player.socketId).emit('room:state', serializeRoomForPlayer(room, player.id));
    }
  }
}

function updateRoomRecordOnFinish(room) {
  if (!room.game || room.game._recordCounted) return;
  if (room.game.status !== 'won' && room.game.status !== 'lost') return;

  room.game._recordCounted = true;
  room.record.played += 1;
  const remaining =
    room.game.deck.length +
    room.game.players.reduce((s, p) => s + p.hand.length, 0);

  if (room.game.status === 'won') {
    room.record.wins += 1;
    room.record.bestRemaining = 0;
  } else if (
    room.record.bestRemaining === null ||
    remaining < room.record.bestRemaining
  ) {
    room.record.bestRemaining = remaining;
  }
}

// Cleanup inactive rooms periodically
setInterval(() => {
  const now = Date.now();
  for (const [code, room] of rooms.entries()) {
    const anyConnected = room.players.some((p) => p.connected);
    if (!anyConnected && now - room.updatedAt > ROOM_TTL_MS) {
      rooms.delete(code);
    }
  }
}, 10 * 60 * 1000);

// Health check API
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, rooms: rooms.size });
});

// Serve built client static files in production
const clientDistPath = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(clientDistPath)) {
  app.use(express.static(clientDistPath));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/') || req.path.startsWith('/socket.io')) {
      return next();
    }
    return res.sendFile(path.join(clientDistPath, 'index.html'));
  });
}

io.on('connection', (socket) => {
  let activeRoomCode = null;
  let activePlayerId = null;

  function getRoomAndPlayer() {
    if (!activeRoomCode || !activePlayerId) return null;
    const room = rooms.get(activeRoomCode);
    if (!room) return null;
    const player = room.players.find((p) => p.id === activePlayerId);
    if (!player) return null;
    return { room, player };
  }

  // Create a new room
  socket.on('room:create', ({ name, options } = {}, cb) => {
    const trimmedName = String(name || '').trim().slice(0, 14) || '플레이어 1';
    const code = generateRoomCode();
    const playerId = generatePlayerId();

    const room = {
      code,
      hostId: playerId,
      options: {
        mode: options?.mode === 'hard' ? 'hard' : 'normal',
        onFire: Boolean(options?.onFire),
      },
      players: [
        {
          id: playerId,
          name: trimmedName,
          socketId: socket.id,
          connected: true,
        },
      ],
      game: null,
      roundCount: 0,
      record: { played: 0, wins: 0, bestRemaining: null },
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    rooms.set(code, room);
    activeRoomCode = code;
    activePlayerId = playerId;
    socket.join(code);

    broadcastRoom(room);
    if (typeof cb === 'function') {
      cb({ ok: true, code, playerId });
    }
  });

  // Join or reconnect to an existing room
  socket.on('room:join', ({ code, name, playerId: existingPlayerId } = {}, cb) => {
    const normalizedCode = String(code || '').trim().toUpperCase();
    const room = rooms.get(normalizedCode);
    if (!room) {
      if (typeof cb === 'function') {
        cb({ ok: false, error: '방을 찾을 수 없어요. 방 코드를 다시 확인해주세요.' });
      }
      return;
    }

    // Reconnect check
    if (existingPlayerId) {
      const existing = room.players.find((p) => p.id === existingPlayerId);
      if (existing) {
        existing.socketId = socket.id;
        existing.connected = true;
        if (name && String(name).trim()) {
          existing.name = String(name).trim().slice(0, 14);
        }
        activeRoomCode = normalizedCode;
        activePlayerId = existing.id;
        socket.join(normalizedCode);
        broadcastRoom(room);
        if (typeof cb === 'function') {
          cb({ ok: true, code: normalizedCode, playerId: existing.id, reconnected: true });
        }
        return;
      }
    }

    // Joining as new player
    if (room.game && room.game.status === 'playing') {
      if (typeof cb === 'function') {
        cb({ ok: false, error: '이미 게임이 시작된 방이에요. 다음 판부터 함께할 수 있어요.' });
      }
      return;
    }
    if (room.players.length >= 5) {
      if (typeof cb === 'function') {
        cb({ ok: false, error: '방이 가득 찼어요 (최대 5명).' });
      }
      return;
    }

    const trimmedName =
      String(name || '').trim().slice(0, 14) || `플레이어 ${room.players.length + 1}`;
    const newPlayerId = generatePlayerId();

    room.players.push({
      id: newPlayerId,
      name: trimmedName,
      socketId: socket.id,
      connected: true,
    });

    activeRoomCode = normalizedCode;
    activePlayerId = newPlayerId;
    socket.join(normalizedCode);
    broadcastRoom(room);

    if (typeof cb === 'function') {
      cb({ ok: true, code: normalizedCode, playerId: newPlayerId });
    }
  });

  // Update room options (host only, when not playing)
  socket.on('room:options', ({ mode, onFire } = {}) => {
    const ctx = getRoomAndPlayer();
    if (!ctx) return;
    const { room, player } = ctx;
    if (room.hostId !== player.id) return;
    if (room.game && room.game.status === 'playing') return;

    if (mode === 'normal' || mode === 'hard') {
      room.options.mode = mode;
    }
    if (typeof onFire === 'boolean') {
      room.options.onFire = onFire;
    }
    broadcastRoom(room);
  });

  // Start or restart game
  socket.on('game:start', (_payload, cb) => {
    const ctx = getRoomAndPlayer();
    if (!ctx) return;
    const { room, player } = ctx;
    if (room.hostId !== player.id) {
      if (typeof cb === 'function') {
        cb({ ok: false, error: '방장만 게임을 시작할 수 있어요.' });
      }
      return;
    }
    if (room.players.length < 1) return;

    const startIndex = room.roundCount % room.players.length;
    room.roundCount += 1;
    room.game = createGame(room.players, {
      ...room.options,
      startIndex,
    });

    broadcastRoom(room);
    if (typeof cb === 'function') cb({ ok: true });
  });

  // Return to lobby
  socket.on('game:lobby', () => {
    const ctx = getRoomAndPlayer();
    if (!ctx) return;
    const { room, player } = ctx;
    if (room.hostId !== player.id) return;
    room.game = null;
    broadcastRoom(room);
  });

  // Play a card
  socket.on('game:play', ({ card, pileId } = {}, cb) => {
    const ctx = getRoomAndPlayer();
    if (!ctx || !ctx.room.game) return;
    const { room, player } = ctx;

    const res = playCard(room.game, player.id, Number(card), Number(pileId));
    if (!res.ok) {
      if (typeof cb === 'function') cb(res);
      return;
    }
    updateRoomRecordOnFinish(room);
    broadcastRoom(room);
    if (typeof cb === 'function') cb({ ok: true, action: res.action });
  });

  // Undo last card played in current turn
  socket.on('game:undo', (_payload, cb) => {
    const ctx = getRoomAndPlayer();
    if (!ctx || !ctx.room.game) return;
    const { room, player } = ctx;

    const res = undoLastPlay(room.game, player.id);
    if (!res.ok) {
      if (typeof cb === 'function') cb(res);
      return;
    }
    broadcastRoom(room);
    if (typeof cb === 'function') cb({ ok: true });
  });

  // End turn
  socket.on('game:endTurn', (_payload, cb) => {
    const ctx = getRoomAndPlayer();
    if (!ctx || !ctx.room.game) return;
    const { room, player } = ctx;

    const res = endTurn(room.game, player.id);
    if (!res.ok) {
      if (typeof cb === 'function') cb(res);
      return;
    }
    updateRoomRecordOnFinish(room);
    broadcastRoom(room);
    if (typeof cb === 'function') cb({ ok: true });
  });

  // Give up when stuck
  socket.on('game:giveUp', (_payload, cb) => {
    const ctx = getRoomAndPlayer();
    if (!ctx || !ctx.room.game) return;
    const { room, player } = ctx;

    const res = giveUp(room.game, player.id);
    if (!res.ok) {
      if (typeof cb === 'function') cb(res);
      return;
    }
    updateRoomRecordOnFinish(room);
    broadcastRoom(room);
    if (typeof cb === 'function') cb({ ok: true });
  });

  // Toggle signal on a pile (dont_touch, want, jump10)
  socket.on('game:signal', ({ pileId, type } = {}) => {
    const ctx = getRoomAndPlayer();
    if (!ctx || !ctx.room.game) return;
    const { room, player } = ctx;
    toggleSignal(room.game, player.id, player.name, Number(pileId), type);
    broadcastRoom(room);
  });

  // Floating emoji / quick non-numeric reaction
  socket.on('room:reaction', ({ emoji, text } = {}) => {
    const ctx = getRoomAndPlayer();
    if (!ctx) return;
    const { room, player } = ctx;
    const safeEmoji = String(emoji || '').slice(0, 6);
    const safeText = String(text || '').slice(0, 24);
    if (!safeEmoji && !safeText) return;

    io.to(room.code).emit('room:reaction', {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      playerId: player.id,
      playerName: player.name,
      emoji: safeEmoji,
      text: safeText,
      timestamp: Date.now(),
    });
  });

  // Leave room explicitly
  socket.on('room:leave', () => {
    const ctx = getRoomAndPlayer();
    if (!ctx) return;
    const { room, player } = ctx;
    socket.leave(room.code);

    if (!room.game || room.game.status !== 'playing') {
      room.players = room.players.filter((p) => p.id !== player.id);
      if (room.players.length === 0) {
        rooms.delete(room.code);
      } else {
        if (room.hostId === player.id) {
          room.hostId = room.players[0].id;
        }
        broadcastRoom(room);
      }
    } else {
      player.connected = false;
      player.socketId = null;
      broadcastRoom(room);
    }

    activeRoomCode = null;
    activePlayerId = null;
  });

  socket.on('disconnect', () => {
    const ctx = getRoomAndPlayer();
    if (!ctx) return;
    const { room, player } = ctx;
    if (player.socketId === socket.id) {
      player.connected = false;
      player.socketId = null;
      broadcastRoom(room);
    }
  });
});

server.listen(PORT, () => {
  console.log(`The Game server listening on http://localhost:${PORT}`);
});
