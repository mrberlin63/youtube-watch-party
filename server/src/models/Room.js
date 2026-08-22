export class Room {
  constructor({ id, hostId, videoId = null, playState = 'paused', currentTime = 0, updatedAt = Date.now(), createdAt = Date.now() }) {
    this.id = id;
    this.hostId = hostId;
    this.videoId = videoId;
    this.playState = playState;
    this.currentTime = Number(currentTime) || 0;
    this.updatedAt = new Date(updatedAt).getTime() || Date.now();
    this.createdAt = new Date(createdAt).getTime() || Date.now();
    this.participants = new Map();
  }

  addParticipant(participant) { this.participants.set(participant.userId, participant); }
  getParticipant(userId) { return this.participants.get(userId); }
  removeParticipant(userId) { return this.participants.delete(userId); }
  getPublicParticipants() { return [...this.participants.values()].map((participant) => participant.toJSON()); }

  getPlaybackState() {
    let currentTime = this.currentTime;
    if (this.playState === 'playing') currentTime += (Date.now() - this.updatedAt) / 1000;
    return {
      videoId: this.videoId,
      playState: this.playState,
      currentTime: Math.max(0, currentTime),
      updatedAt: Date.now()
    };
  }

  setPlaying() { this.currentTime = this.getPlaybackState().currentTime; this.playState = 'playing'; this.updatedAt = Date.now(); }
  setPaused() { this.currentTime = this.getPlaybackState().currentTime; this.playState = 'paused'; this.updatedAt = Date.now(); }
  seek(time) { this.currentTime = Number(time); this.updatedAt = Date.now(); }
  changeVideo(videoId) { this.videoId = videoId; this.currentTime = 0; this.playState = 'paused'; this.updatedAt = Date.now(); }
}
