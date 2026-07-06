const crypto = require("crypto");
const db = require("./db");

// ── Token-based session system ──────────────────────────────────────────────
// Each user's Data.json stores a "TokenActive" array of active session
// records: [{ Hash, CreatedAt, ExpiresAt }]. The raw token is only ever sent
// to the client via an httpOnly cookie ("sid") — the cookie NEVER contains
// the user's Id, so it can't be guessed or forged like the old "userId"
// cookie could be.
//
// An in-memory index (hash -> { id, expiresAt }) avoids scanning every user
// on every request.

const tokenIndex = new Map();

function hashToken(raw) {
  return crypto.createHash("sha256").update(raw).digest("hex");
}

function getExpiryMs() {
  const s = db.getSettings();
  const mins = Number(s.tokenExpiryMinutes) > 0 ? Number(s.tokenExpiryMinutes) : 60;
  return mins * 60 * 1000;
}

function rebuildIndex() {
  tokenIndex.clear();
  for (const user of db.getAllUsers()) {
    if (!Array.isArray(user.TokenActive)) continue;
    for (const t of user.TokenActive) {
      if (t && t.Hash) tokenIndex.set(t.Hash, { id: user.Id, expiresAt: Date.parse(t.ExpiresAt) || 0 });
    }
  }
}

function pruneUserTokens(user) {
  if (!Array.isArray(user.TokenActive)) { user.TokenActive = []; return; }
  const now = Date.now();
  user.TokenActive = user.TokenActive.filter(t => t && t.ExpiresAt && Date.parse(t.ExpiresAt) > now);
}

function createSession(user) {
  const raw = crypto.randomBytes(32).toString("hex");
  const hash = hashToken(raw);
  const expiresAt = new Date(Date.now() + getExpiryMs()).toISOString();

  pruneUserTokens(user);
  user.TokenActive.push({ Hash: hash, CreatedAt: new Date().toISOString(), ExpiresAt: expiresAt });
  db.saveUser(user);

  tokenIndex.set(hash, { id: user.Id, expiresAt: Date.parse(expiresAt) });
  return { token: raw, expiresAt };
}

function getUserByToken(raw) {
  if (!raw || typeof raw !== "string") return null;
  const hash = hashToken(raw);
  let entry = tokenIndex.get(hash);

  // Fallback in case the in-memory index is stale (e.g. after a restart).
  if (!entry) {
    rebuildIndex();
    entry = tokenIndex.get(hash);
  }
  if (!entry) return null;

  if (Date.now() > entry.expiresAt) {
    tokenIndex.delete(hash);
    return null;
  }

  const user = db.getUser(entry.id);
  if (!user) { tokenIndex.delete(hash); return null; }

  pruneUserTokens(user);
  const stillValid = user.TokenActive.some(t => t.Hash === hash);
  if (!stillValid) { tokenIndex.delete(hash); return null; }

  return user;
}

function revokeSession(raw) {
  if (!raw) return;
  const hash = hashToken(raw);
  const entry = tokenIndex.get(hash);
  tokenIndex.delete(hash);
  const id = entry ? entry.id : null;
  if (id == null) return;
  const user = db.getUser(id);
  if (!user) return;
  pruneUserTokens(user);
  user.TokenActive = user.TokenActive.filter(t => t.Hash !== hash);
  db.saveUser(user);
}

function revokeAllSessions(user) {
  const list = Array.isArray(user.TokenActive) ? user.TokenActive : [];
  for (const t of list) if (t && t.Hash) tokenIndex.delete(t.Hash);
  user.TokenActive = [];
  db.saveUser(user);
}

const COOKIE_NAME = "sid";

function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: getExpiryMs(),
  };
}

module.exports = {
  COOKIE_NAME,
  cookieOptions,
  createSession,
  getUserByToken,
  revokeSession,
  revokeAllSessions,
  rebuildIndex,
  getExpiryMs,
};
