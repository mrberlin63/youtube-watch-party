import pg from 'pg';
import { DATABASE_URL, DATABASE_REQUIRED, DATABASE_SSL } from './config/env.js';

const { Pool } = pg;

let pool = null;
let connected = false;

const schemaSql = `
CREATE TABLE IF NOT EXISTS rooms (
  id VARCHAR(32) PRIMARY KEY,
  host_user_id VARCHAR(64),
  video_id VARCHAR(32),
  play_state VARCHAR(16) NOT NULL DEFAULT 'paused',
  playback_time DOUBLE PRECISION NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS participants (
  user_id VARCHAR(64) PRIMARY KEY,
  room_id VARCHAR(32) NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  username VARCHAR(30) NOT NULL,
  role VARCHAR(32) NOT NULL,
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_participants_room_id ON participants(room_id);
`;

export async function initDatabase() {
  if (!DATABASE_URL) {
    if (DATABASE_REQUIRED) {
      throw new Error('DATABASE_URL is required in production. Add a PostgreSQL connection string.');
    }
    console.warn('DATABASE_URL not configured; using in-memory mode for local development.');
    return false;
  }

  pool = new Pool({
    connectionString: DATABASE_URL,
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
    ssl: DATABASE_SSL ? { rejectUnauthorized: false } : false
  });

  await pool.query(schemaSql);
  // WebSocket sessions are ephemeral and cannot survive a process restart.
  // Persistent room metadata/playback state remains available for future joins.
  await pool.query('DELETE FROM participants');
  connected = true;
  console.log('PostgreSQL database connected and schema is ready.');
  return true;
}

export function isDatabaseConnected() {
  return connected;
}

export async function closeDatabase() {
  if (!pool) return;
  await pool.end();
  pool = null;
  connected = false;
}

function requirePool() {
  if (!pool) throw new Error('Database pool is not initialized.');
  return pool;
}

export async function saveRoom(room) {
  if (!pool) return;
  const state = room.getPlaybackState();
  await requirePool().query(
    `INSERT INTO rooms (id, host_user_id, video_id, play_state, playback_time, updated_at)
     VALUES ($1, $2, $3, $4, $5, NOW())
     ON CONFLICT (id) DO UPDATE SET
       host_user_id = EXCLUDED.host_user_id,
       video_id = EXCLUDED.video_id,
       play_state = EXCLUDED.play_state,
       playback_time = EXCLUDED.playback_time,
       updated_at = NOW()`,
    [room.id, room.hostId, state.videoId, state.playState, state.currentTime]
  );
}

export async function deleteRoom(roomId) {
  if (!pool) return;
  await requirePool().query('DELETE FROM rooms WHERE id = $1', [roomId]);
}

export async function saveParticipant(roomId, participant) {
  if (!pool) return;
  await requirePool().query(
    `INSERT INTO participants (user_id, room_id, username, role, last_seen_at)
     VALUES ($1, $2, $3, $4, NOW())
     ON CONFLICT (user_id) DO UPDATE SET
       room_id = EXCLUDED.room_id,
       username = EXCLUDED.username,
       role = EXCLUDED.role,
       last_seen_at = NOW()`,
    [participant.userId, roomId, participant.username, participant.role]
  );
}

export async function removeParticipantRecord(userId) {
  if (!pool) return;
  await requirePool().query('DELETE FROM participants WHERE user_id = $1', [userId]);
}

export async function updateParticipantRole(userId, role) {
  if (!pool) return;
  await requirePool().query(
    'UPDATE participants SET role = $2, last_seen_at = NOW() WHERE user_id = $1',
    [userId, role]
  );
}

export async function touchParticipant(userId) {
  if (!pool) return;
  await requirePool().query('UPDATE participants SET last_seen_at = NOW() WHERE user_id = $1', [userId]);
}

export async function transferHostAtomic(roomId, oldHostId, newHostId) {
  if (!pool) return;
  const client = await requirePool().connect();
  try {
    await client.query('BEGIN');
    if (oldHostId) {
      await client.query(
        'UPDATE participants SET role = $2, last_seen_at = NOW() WHERE user_id = $1 AND room_id = $3',
        [oldHostId, 'Moderator', roomId]
      );
    }
    await client.query(
      'UPDATE participants SET role = $2, last_seen_at = NOW() WHERE user_id = $1 AND room_id = $3',
      [newHostId, 'Host', roomId]
    );
    await client.query(
      'UPDATE rooms SET host_user_id = $2, updated_at = NOW() WHERE id = $1',
      [roomId, newHostId]
    );
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function promoteParticipantToHost(roomId, newHostId) {
  if (!pool) return;
  const client = await requirePool().connect();
  try {
    await client.query('BEGIN');
    await client.query(
      'UPDATE participants SET role = $2, last_seen_at = NOW() WHERE user_id = $1 AND room_id = $3',
      [newHostId, 'Host', roomId]
    );
    await client.query(
      'UPDATE rooms SET host_user_id = $2, updated_at = NOW() WHERE id = $1',
      [roomId, newHostId]
    );
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function clearRoomHost(roomId) {
  if (!pool) return;
  await requirePool().query(
    'UPDATE rooms SET host_user_id = NULL, updated_at = NOW() WHERE id = $1',
    [roomId]
  );
}

export async function loadRooms() {
  if (!pool) return [];
  const { rows } = await requirePool().query(
    `SELECT id, host_user_id, video_id, play_state, playback_time, updated_at, created_at
     FROM rooms ORDER BY created_at ASC`
  );
  return rows;
}
