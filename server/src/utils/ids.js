import crypto from 'crypto';

export function createRoomId(existingRooms) {
  let roomId;
  do {
    roomId = crypto.randomBytes(3).toString('hex').toUpperCase();
  } while (existingRooms.has(roomId));
  return roomId;
}

export function createUserId() {
  return crypto.randomUUID();
}
