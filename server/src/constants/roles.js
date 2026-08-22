export const ROLES = Object.freeze({
  HOST: 'Host',
  MODERATOR: 'Moderator',
  PARTICIPANT: 'Participant',
  VIEWER: 'Viewer'
});

export const ALL_ROLES = Object.values(ROLES);
export const CONTROL_ROLES = [ROLES.HOST, ROLES.MODERATOR];
