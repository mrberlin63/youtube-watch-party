import { broadcastParticipants, publicParticipants } from './broadcast.js';
import { registerRoomHandlers } from './roomHandlers.js';
import { registerPlaybackHandlers } from './playbackHandlers.js';
import { registerChatHandlers } from './chatHandlers.js';

export function registerSocketHandlers({ io, roomService }) {
  io.on('connection', (socket) => {
    registerRoomHandlers({ io, socket, roomService });
    registerPlaybackHandlers({ io, socket, roomService });
    registerChatHandlers({ io, socket, roomService });

    socket.on('leave_room', async (_payload, ack) => {
      const context = roomService.getContext(socket.id);
      if (!context) return ack?.({ ok: true });
      await removeUser(io, socket, roomService, context, 'left');
      ack?.({ ok: true });
    });

    socket.on('disconnect', async () => {
      const context = roomService.getContext(socket.id);
      if (context) await removeUser(io, socket, roomService, context, 'disconnected');
      roomService.removeSocket(socket.id);
    });
  });
}

async function removeUser(io, socket, roomService, context, reason) {
  const { room, userId, participant } = context;
  const wasHost = userId === room.hostId;
  const previousHostId = wasHost ? userId : null;

  await roomService.removeParticipant(room, userId);
  socket.leave(room.id);

  if (wasHost) {
    const next = room.participants.values().next().value;
    if (next) {
      await roomService.promoteHostAfterDisconnect(room, next.userId);
      io.to(room.id).emit('host_transferred', {
        newHostId: next.userId,
        oldHostId: previousHostId,
        reason: 'previous_host_left',
        participants: publicParticipants(room)
      });
    } else {
      room.hostId = null;
      await roomService.persistRoom(room);
    }
  } else {
    await roomService.persistRoom(room);
  }

  io.to(room.id).emit('user_left', {
    username: participant.username,
    userId,
    reason,
    participants: publicParticipants(room)
  });
  broadcastParticipants(io, room);
}
