import React from 'react';

export default function LandingPage({ roomId, setRoomId, username, setUsername, error, notice, createRoom, joinRoom, setScreenHome }) {
  return (
    <div className="app-shell landing">
      <div className="noise" />
      <header className="topbar landing-bar"><div className="brand"><span className="brand-mark">▶</span> SyncTube</div><span className="status-pill"><span className="status-dot" /> Real-time Watch Party</span></header>
      <main className="landing-grid">
        <section className="hero-copy"><p className="eyebrow">WATCH TOGETHER · LIVE</p><h1>One video.<br /><span>Everyone in sync.</span></h1><p className="hero-subtitle">Create a private YouTube watch room, invite friends, and keep every play, pause, seek and video change synchronized in real time.</p><div className="feature-row"><span>⚡ WebSockets</span><span>🎬 YouTube</span><span>🛡️ Role control</span></div></section>
        <section className="auth-card">
          <div className="card-heading"><div><p className="eyebrow">GET STARTED</p><h2>{roomId ? 'Join this room' : 'Start a watch party'}</h2></div><div className="live-orb">●</div></div>
          {error && <div className="alert error">{error}</div>}{notice && <div className="alert success">{notice}</div>}
          <label>Your display name</label><input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="e.g. Junaid" maxLength={30} onKeyDown={(e) => e.key === 'Enter' && (roomId ? joinRoom() : createRoom())} />
          {roomId ? <><label>Room code</label><input value={roomId} onChange={(e) => setRoomId(e.target.value.toUpperCase())} placeholder="ABC123" maxLength={12} /><button className="primary-btn" onClick={joinRoom}>Join Watch Party <span>→</span></button><button className="ghost-btn" onClick={setScreenHome}>Create a new room</button></> : <><button className="primary-btn" onClick={createRoom}>Create Watch Party <span>→</span></button><div className="or-divider"><span>OR</span></div><label>Have a room code?</label><div className="inline-input"><input value={roomId} onChange={(e) => setRoomId(e.target.value.toUpperCase())} placeholder="ABC123" maxLength={12} /><button onClick={joinRoom}>Join</button></div></>}
          <p className="fine-print">No account required. Room metadata is persisted by the server.</p>
        </section>
      </main>
      <footer className="landing-footer">Built with React · Express · Socket.IO · YouTube IFrame API</footer>
    </div>
  );
}
