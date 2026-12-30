// Lets services push events without depending on the Socket.IO setup code.
let io = null;

export const setIo = (instance) => {
  io = instance;
};
export const userRoom = (id) => `user:${id}`;
export const sessionRoom = (id) => `session:${id}`;

export const emitToUsers = (userIds, event, payload) => {
  if (io && userIds.length) io.to(userIds.map((id) => userRoom(id))).emit(event, payload);
};
export const emitToAll = (event, payload) => io?.emit(event, payload);
export const disconnectSessions = (sessionIds) => {
  for (const id of sessionIds) io?.in(sessionRoom(id)).disconnectSockets(true);
};
