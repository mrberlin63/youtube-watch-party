import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import { CLIENT_ORIGIN } from './config/env.js';
import { isDatabaseConnected } from './db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function createApp(roomService) {
  const app = express();
  app.use(cors({ origin: CLIENT_ORIGIN, credentials: true }));
  app.use(express.json());

  app.get('/health', (_req, res) => {
    res.json({ ok: true, rooms: roomService.rooms.size, database: isDatabaseConnected() ? 'postgresql' : 'in-memory', service: 'watch-party-server' });
  });

  app.get('/api/rooms/:roomId', (req, res) => {
    const room = roomService.rooms.get(String(req.params.roomId).toUpperCase());
    if (!room) return res.status(404).json({ error: 'Room not found.' });
    res.json({
      roomId: room.id,
      participants: room.getPublicParticipants(),
      state: room.getPlaybackState()
    });
  });

  const clientDist = path.resolve(__dirname, '../../client/dist');
  app.use(express.static(clientDist));
  app.get(/.*/, (req, res, next) => {
    if (req.path.startsWith('/api') || req.path === '/health') return next();
    res.sendFile(path.join(clientDist, 'index.html'), (err) => err && next());
  });

  return app;
}
