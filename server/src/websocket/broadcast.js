export function publicParticipants(room) {
  return room.getPublicParticipants();
}

export function broadcastState(io, room) {
  io.to(room.id).emit('sync_state', room.getPlaybackState());
}

export function broadcastParticipants(io, room) {
  io.to(room.id).emit('participants_updated', {
    participants: publicParticipants(room)
  });
}
