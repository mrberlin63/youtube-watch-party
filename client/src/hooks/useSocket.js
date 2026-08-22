import { useCallback, useRef, useState } from 'react';
import { createSocket } from '../services/socket.js';

export function useSocket({ onError } = {}) {
  const socketRef = useRef(null);
  const [connected, setConnected] = useState(false);

  const ensureSocket = useCallback(() => {
    if (socketRef.current) return socketRef.current;
    const socket = createSocket();
    socketRef.current = socket;
    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));
    socket.on('connect_error', () => onError?.('Unable to connect to the watch-party server.'));
    return socket;
  }, [onError]);

  const disconnect = useCallback(() => {
    socketRef.current?.disconnect();
    socketRef.current = null;
    setConnected(false);
  }, []);

  return { socketRef, ensureSocket, disconnect, connected };
}
