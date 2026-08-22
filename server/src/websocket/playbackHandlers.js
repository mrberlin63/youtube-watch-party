import { CONTROL_ROLES } from '../constants/roles.js';
import { normalizeVideoId } from '../utils/validation.js';
import { requireRoles } from './permissions.js';
import { broadcastState } from './broadcast.js';

export function registerPlaybackHandlers({ io, socket, roomService }) {
  socket.on('play', async (_payload, ack) => {
    const result = requireRoles(roomService, socket, CONTROL_ROLES);
    if (!result.ok) return ack?.(result);
    result.room.setPlaying();
    await roomService.persistRoom(result.room);
    broadcastState(io, result.room);
    ack?.({ ok: true });
  });

  socket.on('pause', async (_payload, ack) => {
    const result = requireRoles(roomService, socket, CONTROL_ROLES);
    if (!result.ok) return ack?.(result);
    result.room.setPaused();
    await roomService.persistRoom(result.room);
    broadcastState(io, result.room);
    ack?.({ ok: true });
  });

  socket.on('seek', async ({ time }, ack) => {
    const result = requireRoles(roomService, socket, CONTROL_ROLES);
    if (!result.ok) return ack?.(result);
    const nextTime = Number(time);
    if (!Number.isFinite(nextTime) || nextTime < 0) return ack?.({ ok: false, error: 'Invalid seek time.' });
    result.room.seek(nextTime);
    await roomService.persistRoom(result.room);
    broadcastState(io, result.room);
    ack?.({ ok: true });
  });

  socket.on('change_video', async ({ videoId }, ack) => {
    const result = requireRoles(roomService, socket, CONTROL_ROLES);
    if (!result.ok) return ack?.(result);
    const normalizedVideoId = normalizeVideoId(videoId);
    if (!normalizedVideoId) return ack?.({ ok: false, error: 'Please provide a valid YouTube URL or 11-character video ID.' });
    result.room.changeVideo(normalizedVideoId);
    await roomService.persistRoom(result.room);
    broadcastState(io, result.room);
    ack?.({ ok: true, videoId: normalizedVideoId });
  });

  socket.on('request_sync', () => {
    const context = roomService.getContext(socket.id);
    if (context) socket.emit('sync_state', context.room.getPlaybackState());
  });
}
