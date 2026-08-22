export function requireRoles(roomService, socket, allowedRoles) {
  const context = roomService.getContext(socket.id);
  if (!context) return { ok: false, error: 'You are not in a room.' };
  if (!allowedRoles.includes(context.participant.role)) {
    return { ok: false, error: 'You do not have permission for this action.' };
  }
  return { ok: true, ...context };
}
