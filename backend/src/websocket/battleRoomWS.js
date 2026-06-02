const WebSocket = require('ws');
const jwt = require('jsonwebtoken');
const BattleRoom = require('../models/BattleRoom');
const User = require('../models/User');

/**
 * Battle Room WebSocket Server
 *
 * Message types:
 * CLIENT → SERVER:
 *   join_room     {roomCode, token}
 *   code_update   {roomCode, code, language}
 *   review_comment {roomCode, comment}
 *   phase_ready   {roomCode}
 *   ping          {}
 *
 * SERVER → CLIENT:
 *   room_state    {room, participants}
 *   code_updated  {userId, code, language}
 *   comment_added {userId, userName, comment}
 *   phase_changed {phase, timeRemaining}
 *   participant_joined  {userId, name, role}
 *   participant_left    {userId}
 *   debrief       {aiDebrief}
 *   error         {message}
 *   pong          {}
 */

// Map: roomCode -> Set of WebSocket clients
const roomClients = new Map();

// Map: ws -> {userId, roomCode, userName}
const clientMeta = new WeakMap();

function initWebSocket(server) {
  const wss = new WebSocket.Server({ server, path: '/battle' });

  wss.on('connection', (ws, req) => {
    console.log('🔌 WS: New connection');

    ws.on('message', async (data) => {
      try {
        const msg = JSON.parse(data.toString());
        await handleMessage(ws, msg, wss);
      } catch (err) {
        safeSend(ws, { type: 'error', message: 'Invalid message format' });
      }
    });

    ws.on('close', () => handleDisconnect(ws, wss));
    ws.on('error', (err) => console.error('WS error:', err));

    // Ping to keep connection alive
    ws.on('pong', () => { ws.isAlive = true; });
  });

  // Heartbeat interval
  const interval = setInterval(() => {
    wss.clients.forEach((ws) => {
      if (!ws.isAlive) return ws.terminate();
      ws.isAlive = false;
      ws.ping();
    });
  }, 30000);

  wss.on('close', () => clearInterval(interval));
  console.log('🔌 WebSocket server initialized at /battle');
}

async function handleMessage(ws, msg, wss) {
  const { type } = msg;

  switch (type) {
    case 'join_room':
      await handleJoinRoom(ws, msg);
      break;

    case 'code_update':
      await handleCodeUpdate(ws, msg);
      break;

    case 'review_comment':
      await handleReviewComment(ws, msg);
      break;

    case 'phase_ready':
      await handlePhaseReady(ws, msg);
      break;

    case 'ping':
      safeSend(ws, { type: 'pong' });
      break;

    default:
      safeSend(ws, { type: 'error', message: `Unknown message type: ${type}` });
  }
}

async function handleJoinRoom(ws, msg) {
  const { roomCode, token } = msg;

  // Authenticate
  let userId, userName;
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.userId, 'name _id');
    if (!user) throw new Error('User not found');
    userId = user._id.toString();
    userName = user.name;
  } catch {
    return safeSend(ws, { type: 'error', message: 'Authentication failed' });
  }

  // Get room
  const room = await BattleRoom.findOne({ roomCode: roomCode.toUpperCase() });
  if (!room) return safeSend(ws, { type: 'error', message: 'Room not found' });
  if (room.status === 'completed') {
    return safeSend(ws, { type: 'error', message: 'Room has ended' });
  }

  // Register client
  clientMeta.set(ws, { userId, roomCode: roomCode.toUpperCase(), userName });

  if (!roomClients.has(roomCode)) {
    roomClients.set(roomCode, new Set());
  }
  roomClients.get(roomCode).add(ws);

  // Update participant connected status
  const participant = room.participants.find(p => p.userId.toString() === userId);
  if (participant) {
    participant.connected = true;
  }
  await room.save();

  // Send current room state to joining client
  safeSend(ws, {
    type: 'room_state',
    room: {
      roomCode: room.roomCode,
      problemId: room.problemId,
      problemTitle: room.problemTitle,
      status: room.status,
      currentPhase: room.currentPhase,
    },
    participants: room.participants.map(p => ({
      userId: p.userId,
      name: p.name,
      role: p.role,
      connected: p.connected,
    })),
  });

  // Notify others
  broadcastToRoom(roomCode, {
    type: 'participant_joined',
    userId,
    name: userName,
  }, ws);
}

async function handleCodeUpdate(ws, msg) {
  const meta = clientMeta.get(ws);
  if (!meta) return;

  const { code, language } = msg;
  const { roomCode, userId } = meta;

  // Update in DB (debounced in production — here we update every change)
  await BattleRoom.updateOne(
    { roomCode, 'participants.userId': userId },
    {
      $set: {
        'participants.$.code': code,
        'participants.$.language': language || 'python',
      },
    }
  );

  // Broadcast to room (except sender)
  broadcastToRoom(roomCode, {
    type: 'code_updated',
    userId,
    code,
    language: language || 'python',
  }, ws);
}

async function handleReviewComment(ws, msg) {
  const meta = clientMeta.get(ws);
  if (!meta) return;

  const { comment } = msg;
  const { roomCode, userId, userName } = meta;

  if (!comment || comment.trim().length === 0) return;

  await BattleRoom.updateOne(
    { roomCode, 'participants.userId': userId },
    { $push: { 'participants.$.reviewComments': comment } }
  );

  broadcastToRoom(roomCode, {
    type: 'comment_added',
    userId,
    userName,
    comment,
    timestamp: new Date().toISOString(),
  });
}

async function handlePhaseReady(ws, msg) {
  const meta = clientMeta.get(ws);
  if (!meta) return;

  const { roomCode } = meta;
  const clients = roomClients.get(roomCode) || new Set();

  // Check if all participants have sent phase_ready
  // Simple impl: if 2+ clients are connected and both sent ready
  // In production, track ready states per client
  broadcastToRoom(roomCode, {
    type: 'phase_changed',
    phase: 'review',
  });
}

async function handleDisconnect(ws, wss) {
  const meta = clientMeta.get(ws);
  if (!meta) return;

  const { userId, roomCode, userName } = meta;
  console.log(`🔌 WS: ${userName} disconnected from room ${roomCode}`);

  // Remove from room
  const clients = roomClients.get(roomCode);
  if (clients) {
    clients.delete(ws);
    if (clients.size === 0) roomClients.delete(roomCode);
  }

  // Update DB
  await BattleRoom.updateOne(
    { roomCode, 'participants.userId': userId },
    { $set: { 'participants.$.connected': false } }
  );

  // Notify room
  broadcastToRoom(roomCode, { type: 'participant_left', userId, name: userName });
}

function broadcastToRoom(roomCode, message, excludeWs = null) {
  const clients = roomClients.get(roomCode);
  if (!clients) return;

  const data = JSON.stringify(message);
  for (const client of clients) {
    if (client !== excludeWs && client.readyState === WebSocket.OPEN) {
      client.send(data);
    }
  }
}

function safeSend(ws, message) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(message));
  }
}

module.exports = { initWebSocket, broadcastToRoom };
