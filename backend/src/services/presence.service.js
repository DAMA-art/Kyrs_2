const crypto = require('crypto');

const sessions = new Map();
const TTL_MS = 20000;

const dropExpired = () => {
  const now = Date.now();
  for (const [sessionId, row] of sessions) {
    if (now - row.seenAt > TTL_MS) sessions.delete(sessionId);
  }
};

const openSession = (userId) => {
  dropExpired();
  const sessionId = crypto.randomUUID();
  sessions.set(sessionId, { userId: Number(userId), seenAt: Date.now() });
  return sessionId;
};

const touchSession = (sessionId) => {
  dropExpired();
  const row = sessions.get(sessionId);
  if (!row) return false;
  row.seenAt = Date.now();
  return true;
};

const closeSession = (sessionId) => {
  if (sessionId) sessions.delete(sessionId);
};

const onlineUserIds = () => {
  dropExpired();
  return new Set([...sessions.values()].map((row) => row.userId));
};

module.exports = {
  openSession,
  touchSession,
  closeSession,
  onlineUserIds,
};
