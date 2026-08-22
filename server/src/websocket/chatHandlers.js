export function registerChatHandlers({ io, socket, roomService }) {
  socket.on('chat_message', ({ text }, ack) => {
    const context = roomService.getContext(socket.id);
    if (!context) return ack?.({ ok: false, error: 'You are not in a room.' });
    const cleanText = String(text || '').trim().slice(0, 300);
    if (!cleanText) return ack?.({ ok: false, error: 'Message cannot be empty.' });

    io.to(context.room.id).emit('chat_message', {
      userId: context.userId,
      username: context.participant.username,
      text: cleanText,
      sentAt: Date.now()
    });
    ack?.({ ok: true });
  });
}
