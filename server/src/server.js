import http from 'http';
import { Server } from 'socket.io';
import { PORT, CLIENT_ORIGIN } from './config/env.js';
import { initDatabase, closeDatabase, isDatabaseConnected } from './db.js';
import { RoomService } from './services/RoomService.js';
import { createApp } from './app.js';
import { registerSocketHandlers } from './websocket/connection.js';

await initDatabase();
const roomService = new RoomService();
await roomService.init();
const app = createApp(roomService);
const server = http.createServer(app);

const io = new Server(server, {
  cors: { origin: CLIENT_ORIGIN, methods: ['GET', 'POST'], credentials: true }
});

registerSocketHandlers({ io, roomService });

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Watch Party server listening on port ${PORT}`);
  console.log(`Database: ${isDatabaseConnected() ? 'PostgreSQL' : 'in-memory development mode'}`);
});

async function shutdown(signal) {
  console.log(`${signal} received. Shutting down gracefully...`);
  await new Promise((resolve) => server.close(resolve));
  await closeDatabase();
  process.exit(0);
}

process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));
