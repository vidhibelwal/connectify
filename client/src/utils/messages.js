const RANK = { failed: 0, sending: 1, sent: 2, delivered: 3, read: 4 };

export const keyOf = (m) => m.clientId || m.id;

const same = (a, b) => (a.id && a.id === b.id) || (a.clientId && a.clientId === b.clientId && a.sender === b.sender);

/** A message status never moves backwards, even if events arrive out of order. */
export function combine(old, incoming) {
  const status = RANK[old.status] > RANK[incoming.status] ? old.status : incoming.status;
  const deletedAt = old.deletedAt || incoming.deletedAt;
  return { ...old, ...incoming, status, deletedAt, content: deletedAt ? '' : incoming.content, error: undefined };
}

const order = (a, b) => new Date(a.createdAt) - new Date(b.createdAt) || String(a.id).localeCompare(String(b.id));

/** Inserts or updates messages without ever creating duplicates. */
export function mergeMessages(list, incoming) {
  const next = [...list];
  for (const message of incoming) {
    const index = next.findIndex((m) => same(m, message));
    if (index === -1) next.push(message);
    else next[index] = combine(next[index], message);
  }
  return next.sort(order);
}

export const sortConversations = (list) =>
  [...list].sort((a, b) => new Date(b.lastMessageAt) - new Date(a.lastMessageAt));

export function createClientId() {
  // crypto.randomUUID is missing on plain-HTTP LAN addresses.
  return crypto.randomUUID?.() || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}
