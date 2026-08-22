import { ROLES, ALL_ROLES } from '../constants/roles.js';
import { sanitizeUsername, isValidRole } from '../utils/validation.js';
import { requireRoles } from './permissions.js';
import { broadcastParticipants, broadcastState, publicParticipants } from './broadcast.js';

export function registerRoomHandlers({ io, socket, roomService }) {
  socket.on('create_room', async ({ username }, ack) => {
    try {
      const result = await roomService.createRoom(sanitizeUsername(username), socket.id);
      socket.join(result.room.id);
      ack?.({ ok: true, roomId: result.room.id, userId: result.userId, role: result.role, state: result.room.getPlaybackState(), participants: publicParticipants(result.room) });
    } catch (error) {
      console.error('create_room failed:', error);
      ack?.({ ok: false, error: 'Could not create the room.' });
    }
  });

  socket.on('join_room', async ({ roomId, username }, ack) => {
    try {
      const normalizedRoomId = String(roomId || '').trim().toUpperCase();
      const cleanName = sanitizeUsername(username);
      const result = await roomService.joinRoom(normalizedRoomId, cleanName, socket.id);
      if (!result) return ack?.({ ok: false, error: 'Room not found. Check the room code.' });

      socket.join(normalizedRoomId);
      ack?.({ ok: true, roomId: normalizedRoomId, userId: result.userId, role: result.role, state: result.room.getPlaybackState(), participants: publicParticipants(result.room) });
      socket.to(normalizedRoomId).emit('user_joined', { username: cleanName, userId: result.userId, role: result.role, participants: publicParticipants(result.room) });
      broadcastState(io, result.room);
    } catch (error) {
      console.error('join_room failed:', error);
      ack?.({ ok: false, error: 'Could not join the room.' });
    }
  });

  socket.on('assign_role', async ({ userId, role }, ack) => {
    try {
      const result = requireRoles(roomService, socket, [ROLES.HOST]);
      if (!result.ok) return ack?.(result);
      if (!isValidRole(role, ALL_ROLES)) return ack?.({ ok: false, error: 'Invalid role.' });
      if (role === ROLES.HOST) return ack?.({ ok: false, error: 'Use Transfer Host to change the room owner.' });

      const target = result.room.getParticipant(userId);
      if (!target) return ack?.({ ok: false, error: 'Participant not found.' });
      if (target.userId === result.room.hostId) return ack?.({ ok: false, error: 'Host role cannot be changed here.' });

      await roomService.assignRole(result.room, userId, role);
      io.to(result.room.id).emit('role_assigned', { userId: target.userId, username: target.username, role: target.role, participants: publicParticipants(result.room) });
      ack?.({ ok: true });
    } catch (error) {
      console.error('assign_role failed:', error);
      ack?.({ ok: false, error: 'Could not assign the role.' });
    }
  });

  socket.on('transfer_host', async ({ userId }, ack) => {
    try {
      const result = requireRoles(roomService, socket, [ROLES.HOST]);
      if (!result.ok) return ack?.(result);
      if (userId === result.room.hostId) return ack?.({ ok: false, error: 'You are already the host.' });
      if (!result.room.getParticipant(userId)) return ack?.({ ok: false, error: 'Participant not found.' });

      const transfer = await roomService.transferHost(result.room, userId);
      if (!transfer.ok) return ack?.(transfer);
      io.to(result.room.id).emit('host_transferred', { newHostId: transfer.newHostId, oldHostId: transfer.oldHostId, participants: publicParticipants(result.room) });
      ack?.({ ok: true });
    } catch (error) {
      console.error('transfer_host failed:', error);
      ack?.({ ok: false, error: 'Could not transfer Host.' });
    }
  });

  socket.on('remove_participant', async ({ userId }, ack) => {
    try {
      const result = requireRoles(roomService, socket, [ROLES.HOST]);
      if (!result.ok) return ack?.(result);
      const target = result.room.getParticipant(userId);
      if (!target) return ack?.({ ok: false, error: 'Participant not found.' });
      if (target.userId === result.room.hostId) return ack?.({ ok: false, error: 'Host cannot remove themselves.' });

      const targetSocket = io.sockets.sockets.get(target.socketId);
      if (targetSocket) {
        targetSocket.emit('participant_removed', { userId: target.userId, reason: 'You were removed from the room by the host.' });
        targetSocket.leave(result.room.id);
        roomService.removeSocket(target.socketId);
      }
      await roomService.removeParticipant(result.room, target.userId);
      io.to(result.room.id).emit('participant_removed', { userId: target.userId, participants: publicParticipants(result.room) });
      await roomService.persistRoom(result.room);
      ack?.({ ok: true });
    } catch (error) {
      console.error('remove_participant failed:', error);
      ack?.({ ok: false, error: 'Could not remove participant.' });
    }
  });
}
