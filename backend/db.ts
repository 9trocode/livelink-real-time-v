import Database from 'better-sqlite3';
import { User, Session, Invite } from './types.js';

const dbPath = process.env.TEMP_DB || './db/echolive.db';
export const db: Database.Database = new Database(dbPath);

// Enable WAL mode for better concurrency
db.pragma('journal_mode = WAL');

// Initialize database tables
function initDatabase() {
  // Users table
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      display_name TEXT NOT NULL
    )
  `);

  // Sessions table
  db.exec(`
    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      host_id TEXT NOT NULL,
      type TEXT NOT NULL CHECK (type IN ('public', 'private', 'mock')),
      status TEXT NOT NULL CHECK (status IN ('waiting', 'live', 'ended')) DEFAULT 'waiting',
      participants TEXT NOT NULL DEFAULT '[]',
      invite_code TEXT,
      mock_config TEXT,
      created_at INTEGER NOT NULL,
      title TEXT NOT NULL,
      description TEXT,
      max_participants INTEGER NOT NULL DEFAULT 50,
      FOREIGN KEY (host_id) REFERENCES users (id)
    )
  `);

  // Invites table
  db.exec(`
    CREATE TABLE IF NOT EXISTS invites (
      session_id TEXT NOT NULL,
      code TEXT PRIMARY KEY,
      used INTEGER DEFAULT 0,
      created_at INTEGER NOT NULL,
      FOREIGN KEY (session_id) REFERENCES sessions (id) ON DELETE CASCADE
    )
  `);

  // Create indexes for better performance
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_sessions_host_id ON sessions (host_id);
    CREATE INDEX IF NOT EXISTS idx_sessions_status ON sessions (status);
    CREATE INDEX IF NOT EXISTS idx_sessions_type ON sessions (type);
    CREATE INDEX IF NOT EXISTS idx_invites_session_id ON invites (session_id);
  `);
}

// Initialize database on import (must be called before creating prepared statements)
initDatabase();

// Prepared statements for better performance
const insertUser = db.prepare(`
  INSERT OR REPLACE INTO users (id, display_name) VALUES (?, ?)
`);

const insertSession = db.prepare(`
  INSERT INTO sessions (
    id, host_id, type, title, description, max_participants, 
    invite_code, mock_config, created_at
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

const getSessionById = db.prepare(`
  SELECT 
    id,
    host_id as hostId,
    type,
    status,
    participants,
    invite_code as inviteCode,
    mock_config as mockConfig,
    created_at as createdAt,
    title,
    description,
    max_participants as maxParticipants
  FROM sessions WHERE id = ?
`);

const getSessionsByHostId = db.prepare(`
  SELECT 
    id,
    host_id as hostId,
    type,
    status,
    participants,
    invite_code as inviteCode,
    mock_config as mockConfig,
    created_at as createdAt,
    title,
    description,
    max_participants as maxParticipants
  FROM sessions WHERE host_id = ? ORDER BY created_at DESC
`);

const getActivePublicSessions = db.prepare(`
  SELECT 
    id,
    host_id as hostId,
    type,
    status,
    participants,
    invite_code as inviteCode,
    mock_config as mockConfig,
    created_at as createdAt,
    title,
    description,
    max_participants as maxParticipants
  FROM sessions 
  WHERE status = 'live' AND type = 'public' 
  ORDER BY created_at DESC
`);

const updateSessionStatus = db.prepare(`
  UPDATE sessions SET status = ? WHERE id = ?
`);

const updateSessionParticipants = db.prepare(`
  UPDATE sessions SET participants = ? WHERE id = ?
`);

const deleteSession = db.prepare(`
  DELETE FROM sessions WHERE id = ?
`);

const insertInvite = db.prepare(`
  INSERT INTO invites (session_id, code, created_at) VALUES (?, ?, ?)
`);

const getInviteByCode = db.prepare(`
  SELECT 
    session_id as sessionId,
    code,
    used,
    created_at as createdAt
  FROM invites WHERE code = ? AND used = 0
`);

const markInviteAsUsed = db.prepare(`
  UPDATE invites SET used = 1 WHERE code = ?
`);

// Database functions
export function createUser(user: User): void {
  insertUser.run(user.id, user.displayName);
}

export function createSession(session: Omit<Session, 'id' | 'createdAt'> & { id: string; createdAt: number }): Session {
  insertSession.run(
    session.id,
    session.hostId,
    session.type,
    session.title,
    session.description || null,
    session.maxParticipants,
    session.inviteCode || null,
    session.mockConfig || null,
    session.createdAt
  );
  
  const result = getSessionById.get(session.id);
  if (!result) {
    throw new Error(`Failed to retrieve created session with id: ${session.id}`);
  }
  return result as Session;
}

export function getSession(id: string): Session | undefined {
  return getSessionById.get(id) as Session | undefined;
}

export function getSessionsByHost(hostId: string): Session[] {
  return getSessionsByHostId.all(hostId) as Session[];
}

export function getActiveSessions(): Session[] {
  return getActivePublicSessions.all() as Session[];
}

export function updateSession(id: string, updates: Partial<Session>): void {
  if (updates.status) {
    updateSessionStatus.run(updates.status, id);
  }
  if (updates.participants) {
    updateSessionParticipants.run(updates.participants, id);
  }
}

export function removeSession(id: string): void {
  deleteSession.run(id);
}

export function createInvite(sessionId: string, code: string): void {
  insertInvite.run(sessionId, code, Date.now());
}

export function validateInvite(code: string): Invite | null {
  return getInviteByCode.get(code) as Invite | null;
}

export function useInvite(code: string): void {
  markInviteAsUsed.run(code);
}

export function closeDatabase(): void {
  db.close();
}

export { db as default };