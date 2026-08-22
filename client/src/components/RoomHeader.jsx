import React from 'react';

export default function RoomHeader({ connected, roomId, copied, copyRoomLink, leaveRoom }) {
  return <header className="topbar room-bar"><div className="brand"><span className="brand-mark">▶</span> SyncTube</div><div className="room-meta"><span className={`connection ${connected ? 'online' : ''}`}><span className="status-dot" /> {connected ? 'Connected' : 'Connecting…'}</span><button className="room-code" onClick={copyRoomLink}>ROOM {roomId} · {copied ? 'COPIED!' : 'COPY LINK'}</button><button className="leave-btn" onClick={leaveRoom}>Leave</button></div></header>;
}
