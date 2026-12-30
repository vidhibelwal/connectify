/** Fields that any signed-in user may see. Email is deliberately absent. */
export const publicUser = (u) => ({
  id: String(u._id),
  name: u.name,
  username: u.username,
  avatar: u.avatar,
  bio: u.bio,
  isOnline: u.isOnline,
  lastSeen: u.lastSeen,
  createdAt: u.createdAt,
});

/** Only ever returned to the account owner. */
export const privateUser = (u) => ({ ...publicUser(u), email: u.email });

export const serializeMessage = (m) => ({
  id: String(m._id),
  conversationId: String(m.conversationId),
  sender: String(m.sender),
  content: m.deletedAt ? '' : m.content,
  messageType: m.messageType,
  status: m.status,
  deliveredTo: (m.deliveredTo || []).map((r) => ({ user: String(r.user), at: r.at })),
  readBy: (m.readBy || []).map((r) => ({ user: String(r.user), at: r.at })),
  clientId: m.clientId || null,
  createdAt: m.createdAt,
  updatedAt: m.updatedAt,
  deletedAt: m.deletedAt,
});
