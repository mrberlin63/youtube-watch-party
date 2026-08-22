import { io } from 'socket.io-client';

export function createSocket() {
  const serverUrl = import.meta.env.VITE_SERVER_URL || window.location.origin;
  return io(serverUrl, { transports: ['websocket', 'polling'] });
}
