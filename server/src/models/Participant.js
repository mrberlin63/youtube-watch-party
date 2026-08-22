export class Participant {
  constructor({ userId, username, role, socketId }) {
    this.userId = userId;
    this.username = username;
    this.role = role;
    this.socketId = socketId;
  }

  toJSON() {
    return {
      userId: this.userId,
      username: this.username,
      role: this.role
    };
  }
}
