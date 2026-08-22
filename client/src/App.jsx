import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import LandingPage from './components/LandingPage.jsx';
import RoomPage from './pages/RoomPage.jsx';
import { useSocket } from './hooks/useSocket.js';
import { useYouTubePlayer } from './hooks/useYouTubePlayer.js';
import { getRoomFromUrl, ROLE, CAN_CONTROL } from './utils/constants.js';

function App() {
  const initialRoom = getRoomFromUrl();
  const [screen, setScreen] = useState(initialRoom ? 'join' : 'home');
  const [roomId, setRoomId] = useState(initialRoom);
  const [username, setUsername] = useState('');
  const [room, setRoom] = useState(null);
  const [participants, setParticipants] = useState([]);
  const [state, setState] = useState({ videoId: null, playState: 'paused', currentTime: 0 });
  const [videoUrl, setVideoUrl] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [chat, setChat] = useState([]);
  const [chatText, setChatText] = useState('');
  const roomRef = useRef(null);
  const pendingStateRef = useRef(null);
  const { socketRef, ensureSocket, disconnect, connected } = useSocket({ onError: setError });

  const showError = useCallback((message) => { setError(message || 'Something went wrong.'); setNotice(''); }, []);
  const showNotice = useCallback((message) => { setNotice(message); setError(''); }, []);
  const me = useMemo(() => participants.find((p) => p.userId === room?.userId), [participants, room?.userId]);
  const canControl = CAN_CONTROL.includes(me?.role);
  const isHost = me?.role === ROLE.HOST;

  const player = useYouTubePlayer({
    enabled: screen === 'room',
    videoId: state.videoId,
    onPlay: () => { if (CAN_CONTROL.includes(me?.role)) socketRef.current?.emit('play', {}, (r) => r?.ok === false && showError(r.error)); },
    onPause: () => { if (CAN_CONTROL.includes(me?.role)) socketRef.current?.emit('pause', {}, (r) => r?.ok === false && showError(r.error)); },
    onError: showError,
    applyRemoteState: pendingStateRef
  });

  useEffect(() => { roomRef.current = room; }, [room]);

  const attachSocketEvents = useCallback((socket) => {
    socket.on('sync_state', (nextState) => { setState(nextState); player.setCurrentTime(nextState.currentTime || 0); pendingStateRef.current = nextState; player.applyState(nextState); });
    socket.on('participants_updated', ({ participants: next }) => setParticipants(next));
    socket.on('user_joined', ({ username: name, participants: next }) => { setParticipants(next); showNotice(`${name} joined the party.`); });
    socket.on('user_left', ({ username: name, participants: next }) => { setParticipants(next); showNotice(`${name} left the party.`); });
    socket.on('role_assigned', ({ userId, role, participants: next }) => { setParticipants(next); if (userId === roomRef.current?.userId) showNotice(`Your role is now ${role}.`); });
    socket.on('host_transferred', ({ newHostId, participants: next }) => { setParticipants(next); if (newHostId === roomRef.current?.userId) showNotice('You are now the Host.'); else showNotice('Host role transferred.'); });
    socket.on('participant_removed', ({ userId, participants: next, reason }) => { if (userId === roomRef.current?.userId) { cleanupRoom(); showError(reason || 'You were removed from the room.'); } else if (next) setParticipants(next); });
    socket.on('chat_message', (message) => setChat((messages) => [...messages, message]));
  }, [player, showError, showNotice]);

  const connectAndAttach = useCallback(() => {
    const socket = ensureSocket();
    if (!socket.__watchPartyEventsAttached) { socket.__watchPartyEventsAttached = true; attachSocketEvents(socket); }
    return socket;
  }, [attachSocketEvents, ensureSocket]);

  function cleanupRoom() {
    disconnect();
    player.destroy();
    setRoom(null); setParticipants([]); setState({ videoId: null, playState: 'paused', currentTime: 0 }); setScreen('home'); setVideoUrl(''); setChat([]); setChatText('');
  }

  function createRoom() {
    setError('');
    if (!username.trim()) return showError('Enter your name first.');
    connectAndAttach().emit('create_room', { username }, (response) => {
      if (!response?.ok) return showError(response?.error);
      setRoom({ roomId: response.roomId, userId: response.userId, role: response.role }); setParticipants(response.participants); setState(response.state); setScreen('room');
    });
  }

  function joinRoom() {
    setError('');
    if (!username.trim()) return showError('Enter your name first.');
    if (!roomId.trim()) return showError('Enter a room code.');
    connectAndAttach().emit('join_room', { roomId, username }, (response) => {
      if (!response?.ok) return showError(response?.error);
      setRoom({ roomId: response.roomId, userId: response.userId, role: response.role }); setParticipants(response.participants); setState(response.state); setScreen('room');
    });
  }

  function leaveRoom() { socketRef.current?.emit('leave_room'); cleanupRoom(); }

  function setPlayback(action) {
    if (!canControl) return showError('Only the Host or Moderator can control playback.');
    socketRef.current?.emit(action, {}, (response) => response?.ok === false && showError(response.error));
  }

  function seekTo(value) {
    if (!canControl) return;
    const time = Number(value); player.setCurrentTime(time); player.seekLocal(time);
    socketRef.current?.emit('seek', { time }, (response) => response?.ok === false && showError(response.error));
  }

  function commitSeek() { if (!canControl || !player.playerRef.current) return; seekTo(player.playerRef.current.getCurrentTime?.() || 0); }

  function changeVideo(event) {
    event.preventDefault();
    if (!canControl) return showError('Only the Host or Moderator can change the video.');
    if (!videoUrl.trim()) return showError('Paste a YouTube URL first.');
    socketRef.current?.emit('change_video', { videoId: videoUrl }, (response) => { if (response?.ok === false) return showError(response.error); setVideoUrl(''); showNotice('Video changed for everyone.'); });
  }

  function assignRole(userId, role) { socketRef.current?.emit('assign_role', { userId, role }, (response) => response?.ok === false && showError(response.error)); }
  function removeParticipant(userId) { if (!window.confirm('Remove this participant from the room?')) return; socketRef.current?.emit('remove_participant', { userId }, (response) => response?.ok === false && showError(response.error)); }
  function transferHost(userId) { if (!window.confirm('Transfer Host to this participant? You will become Moderator.')) return; socketRef.current?.emit('transfer_host', { userId }, (response) => response?.ok === false && showError(response.error)); }

  async function copyRoomLink() {
    const link = `${window.location.origin}/room/${room.roomId}`;
    try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { showNotice(link); }
  }

  function sendChat(event) { event.preventDefault(); const text = chatText.trim(); if (!text) return; socketRef.current?.emit('chat_message', { text }, (response) => response?.ok === false && showError(response.error)); setChatText(''); }

  useEffect(() => { if (screen === 'room' && room?.roomId) window.history.replaceState({}, '', `/room/${room.roomId}`); }, [screen, room?.roomId]);

  if (screen !== 'room') return <LandingPage roomId={roomId} setRoomId={setRoomId} username={username} setUsername={setUsername} error={error} notice={notice} createRoom={createRoom} joinRoom={joinRoom} setScreenHome={() => { setRoomId(''); window.history.replaceState({}, '', '/'); setScreen('home'); }} />;

  return <RoomPage connected={connected} room={room} me={me} state={state} currentTime={player.currentTime} duration={player.duration} playerContainerRef={player.containerRef} canControl={canControl} isHost={isHost} copied={copied} copyRoomLink={copyRoomLink} leaveRoom={leaveRoom} setPlayback={setPlayback} seekTo={seekTo} commitSeek={commitSeek} videoUrl={videoUrl} setVideoUrl={setVideoUrl} changeVideo={changeVideo} participants={participants} assignRole={assignRole} removeParticipant={removeParticipant} transferHost={transferHost} chat={chat} chatText={chatText} setChatText={setChatText} sendChat={sendChat} error={error} notice={notice} />;
}

export default App;
