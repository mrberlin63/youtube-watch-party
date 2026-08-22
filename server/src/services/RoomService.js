import { Room } from '../models/Room.js';
import { Participant } from '../models/Participant.js';
import { createRoomId, createUserId } from '../utils/ids.js';
import { ROLES } from '../constants/roles.js';
import {
  loadRooms,
  promoteParticipantToHost,
  removeParticipantRecord,
  saveParticipant,
  saveRoom,
  touchParticipant,
  transferHostAtomic,
  updateParticipantRole
} from '../db.js';

export class RoomService {
  constructor() {
    this.rooms = new Map();
    this.socketToUser = new Map();
  }

  async init() {
    const rows = await loadRooms();
    for (const row of rows) {
      const room = new Room({
        id: row.id,
        hostId: row.host_user_id,
        videoId: row.video_id,
        playState: 'paused',
        currentTime: row.playback_time,
        updatedAt: row.updated_at,
        createdAt: row.created_at
      });
      this.rooms.set(room.id, room);
    }
    if (rows.length) console.log(`Loaded ${rows.length} persisted room(s) from PostgreSQL.`);
  }

  async createRoom(username, socketId) {
    const roomId = createRoomId(this.rooms);
    const userId = createUserId();
    const room = new Room({ id: roomId, hostId: userId });
    const participant = new Participant({ userId, username, role: ROLES.HOST, socketId });
    room.addParticipant(participant);
    this.rooms.set(roomId, room);
    this.socketToUser.set(socketId, { roomId, userId });
    await saveRoom(room);
    await saveParticipant(room.id, participant);
    return { room, userId, role: ROLES.HOST };
  }

  async joinRoom(roomId, username, socketId) {
    const room = this.rooms.get(roomId);
    if (!room) return null;

    const userId = createUserId();
    const role = room.participants.size === 0 ? ROLES.HOST : ROLES.PARTICIPANT;
    const participant = new Participant({ userId, username, role, socketId });
    room.addParticipant(participant);
    if (role === ROLES.HOST) room.hostId = userId;
    this.socketToUser.set(socketId, { roomId, userId });
    await saveRoom(room);
    await saveParticipant(room.id, participant);
    return { room, userId, role };
  }

  getContext(socketId) {
    const identity = this.socketToUser.get(socketId);
    if (!identity) return null;
    const room = this.rooms.get(identity.roomId);
    if (!room) return null;
    const participant = room.getParticipant(identity.userId);
    if (!participant) return null;
    void touchParticipant(participant.userId);
    return { ...identity, room, participant };
  }

  removeSocket(socketId) { this.socketToUser.delete(socketId); }

  async removeParticipant(room, userId) {
    const removed = room.removeParticipant(userId);
    if (removed) await removeParticipantRecord(userId);
    return removed;
  }

  async assignRole(room, userId, role) {
    const participant = room.getParticipant(userId);
    if (!participant) return { ok: false, error: 'Participant not found.' };
    participant.role = role;
    await updateParticipantRole(userId, role);
    return { ok: true, participant };
  }

  async transferHost(room, newHostId) {
    const oldHost = room.getParticipant(room.hostId);
    const newHost = room.getParticipant(newHostId);
    if (!newHost) return { ok: false, error: 'Participant not found.' };

    await transferHostAtomic(room.id, oldHost?.userId || null, newHostId);

    if (oldHost) oldHost.role = ROLES.MODERATOR;
    newHost.role = ROLES.HOST;
    room.hostId = newHostId;
    await saveRoom(room);
    return { ok: true, oldHostId: oldHost?.userId, newHostId };
  }

  async promoteHostAfterDisconnect(room, newHostId) {
    const nextHost = room.getParticipant(newHostId);
    if (!nextHost) return false;

    await promoteParticipantToHost(room.id, newHostId);
    nextHost.role = ROLES.HOST;
    room.hostId = newHostId;
    await saveRoom(room);
    return true;
  }

  async persistRoom(room) { await saveRoom(room); }

  async deleteRoomIfEmpty(room) {
    if (room.participants.size === 0) {
      room.hostId = null;
      await saveRoom(room);
    }
  }
}
