import React from 'react';

export default function Chat({ chat, chatText, setChatText, sendChat }) {
  return <div className="chat-card"><div className="section-title"><h3>Room chat</h3><span>{chat.length} messages</span></div><div className="chat-list">{chat.length === 0 ? <p className="chat-empty">Say hello to the room 👋</p> : chat.map((message, index) => <div className="chat-message" key={`${message.userId}-${index}`}><strong>{message.username}</strong><span>{message.text}</span></div>)}</div><form className="chat-form" onSubmit={sendChat}><input value={chatText} onChange={(e) => setChatText(e.target.value)} placeholder="Send a message…" maxLength={300} /><button type="submit">↑</button></form></div>;
}
