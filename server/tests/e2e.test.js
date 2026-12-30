// End-to-end tests: real HTTP server, real Socket.IO clients and a real MongoDB.
// Uses MONGODB_TEST_URI if set, otherwise a temporary in-memory MongoDB.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { after, before, test } from 'node:test';
import mongoose from 'mongoose';
import { io as connect } from 'socket.io-client';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-that-is-longer-than-thirty-two-characters';
process.env.AUTH_RATE_LIMIT = '5';
process.env.COOKIE_SECURE = 'false';

const { createApp } = await import('../app.js');
const { createSocketServer } = await import('../sockets/index.js');

let server, io, base, memory;
const sockets = [];
const users = {};
const PASSWORD = 'Str0ngPass!';

before(async () => {
  let uri = process.env.MONGODB_TEST_URI;
  if (!uri) {
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    memory = await MongoMemoryServer.create();
    uri = memory.getUri();
  }
  await mongoose.connect(uri, { dbName: `connectify_test_${Date.now()}` });
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
  server = createServer(createApp());
  io = createSocketServer(server);
  await new Promise((r) => server.listen(0, r));
  base = `http://localhost:${server.address().port}`;
});

after(async () => {
  for (const s of sockets) s.close();
  io.cleanup();
  await new Promise((r) => io.close(r));
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  await memory?.stop();
});

async function api(method, path, { cookie, body, form, headers = {} } = {}) {
  const res = await fetch(`${base}/api${path}`, {
    method,
    headers: { ...(cookie && { cookie }), ...(body && { 'content-type': 'application/json' }), ...headers },
    body: form || (body && JSON.stringify(body)),
  });
  const json = res.headers.get('content-type')?.includes('json') ? await res.json() : null;
  return { status: res.status, ...json, cookie: res.headers.get('set-cookie')?.split(';')[0], headers: res.headers };
}

const register = (username, extra = {}) =>
  api('POST', '/auth/register', {
    body: { name: `${username} Test`, username, email: `${username}@example.com`, password: PASSWORD, confirmPassword: PASSWORD, ...extra },
  });

const socketFor = (cookie) =>
  new Promise((resolve, reject) => {
    const socket = connect(base, { extraHeaders: { cookie }, transports: ['websocket'], reconnection: false });
    sockets.push(socket);
    socket.on('connect', () => resolve(socket));
    socket.on('connect_error', reject);
  });
const next = (socket, event) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`timed out waiting for ${event}`)), 6000);
    socket.once(event, (data) => {
      clearTimeout(timer);
      resolve(data);
    });
  });
const emit = (socket, event, data) => socket.timeout(5000).emitWithAck(event, data);

test('registration validates input, detects duplicates and hides secrets', async () => {
  for (const name of ['alice', 'bob', 'mallory']) {
    const res = await register(name);
    assert.equal(res.status, 201, res.message);
    assert.equal(res.data.user.password, undefined);
    assert.match(res.headers.get('set-cookie'), /HttpOnly/);
    users[name] = { id: res.data.user.id, cookie: res.cookie };
  }
  const dup = await register('alice');
  assert.equal(dup.status, 409);
  assert.ok(dup.errors.email && dup.errors.username);
  assert.equal((await register('weak', { password: 'abc', confirmPassword: 'abc' })).status, 400);
  assert.equal((await register('nomail', { email: 'not-an-email' })).status, 400);
  assert.equal((await register('mismatch', { confirmPassword: 'Different1' })).status, 400);
  assert.equal((await api('POST', '/auth/register', { body: {} })).status, 400);
  const stored = await mongoose.connection.collection('users').findOne({ username: 'alice' });
  assert.match(stored.password, /^\$2[aby]\$12\$/);
});

test('avatar upload accepts images only', async () => {
  const form = (bytes) => {
    const f = new FormData();
    for (const [k, v] of Object.entries({ name: 'Pic User', username: 'picuser', email: 'pic@example.com', password: PASSWORD, confirmPassword: PASSWORD })) f.set(k, v);
    f.set('avatar', new Blob([bytes], { type: 'image/png' }), 'a.png');
    return f;
  };
  assert.equal((await api('POST', '/auth/register', { form: form('<svg onload=alert(1)></svg>') })).status, 400);
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhWpKIQAAAABJRU5ErkJggg==', 'base64');
  const ok = await api('POST', '/auth/register', { form: form(png) });
  assert.equal(ok.status, 201, ok.message);
  const image = await fetch(base + ok.data.user.avatar, { headers: { cookie: ok.cookie } });
  assert.equal(image.headers.get('content-type'), 'image/png');
});

test('login, protected routes, injection and origin checks', async () => {
  for (const identifier of ['alice', 'ALICE@example.com']) {
    assert.equal((await api('POST', '/auth/login', { body: { identifier, password: PASSWORD } })).status, 200);
  }
  assert.equal((await api('POST', '/auth/login', { body: { identifier: 'alice', password: 'wrong' } })).status, 401);
  assert.equal((await api('POST', '/auth/login', { body: { identifier: { $ne: null }, password: 'x' } })).status, 400);
  assert.equal((await api('GET', '/auth/me')).status, 401);
  assert.equal((await api('GET', '/auth/me', { cookie: 'connectify_token=garbage' })).status, 401);
  assert.equal((await api('GET', '/auth/me', { cookie: users.alice.cookie })).data.user.username, 'alice');
  const evil = await api('POST', '/conversations', { cookie: users.alice.cookie, body: { userId: users.bob.id }, headers: { origin: 'https://evil.example' } });
  assert.equal(evil.status, 403);
});

test('user search never exposes email or password', async () => {
  const { cookie } = users.alice;
  const res = await api('GET', '/users/search?q=bo', { cookie });
  assert.deepEqual(res.data.users.map((u) => u.username), ['bob']);
  assert.equal(res.data.users[0].email, undefined);
  assert.equal(res.data.users[0].password, undefined);
  assert.equal((await api('GET', '/users/search?q=alice', { cookie })).data.users.length, 0);
  assert.equal((await api('GET', '/users/search?q=(.*', { cookie })).data.users.length, 0);
  assert.equal((await api('GET', `/users/${users.bob.id}`, { cookie })).data.user.email, undefined);
  assert.equal((await api('GET', '/users/nope', { cookie })).status, 400);
});

let chatId;
test('conversations are unique and private', async () => {
  const [a, b] = await Promise.all([
    api('POST', '/conversations', { cookie: users.alice.cookie, body: { userId: users.bob.id } }),
    api('POST', '/conversations', { cookie: users.bob.cookie, body: { userId: users.alice.id } }),
  ]);
  chatId = a.data.conversation.id;
  assert.equal(b.data.conversation.id, chatId);
  assert.equal((await api('POST', '/conversations', { cookie: users.alice.cookie, body: { userId: users.alice.id } })).status, 400);
  const { cookie } = users.mallory;
  assert.equal((await api('GET', `/conversations/${chatId}`, { cookie })).status, 404);
  assert.equal((await api('GET', `/messages/${chatId}`, { cookie })).status, 404);
  assert.equal((await api('POST', '/messages', { cookie, body: { conversationId: chatId, content: 'hi' } })).status, 404);
  assert.equal((await api('DELETE', `/conversations/${chatId}`, { cookie })).status, 404);
  assert.equal((await api('GET', '/messages/123', { cookie })).status, 400);
});

test('real-time delivery, statuses, typing, deletion and socket authorization', async () => {
  await assert.rejects(socketFor('connectify_token=bad'));
  const alice = await socketFor(users.alice.cookie);
  const mallory = await socketFor(users.mallory.cookie);
  const online = next(alice, 'user_online');
  const bob = await socketFor(users.bob.cookie);
  assert.ok((await online).userId);

  for (const [event, data] of [['join_conversation', { conversationId: chatId }], ['send_message', { conversationId: chatId, content: 'x' }], ['typing', { conversationId: chatId }], ['message_read', { conversationId: chatId }]]) {
    assert.equal((await emit(mallory, event, data)).success, false, event);
  }
  let leaked = false;
  mallory.on('receive_message', () => (leaked = true));

  assert.equal((await emit(alice, 'join_conversation', { conversationId: chatId })).success, true);
  const typing = next(bob, 'typing');
  alice.emit('typing', { conversationId: chatId });
  assert.equal((await typing).userId, users.alice.id);

  const incoming = next(bob, 'receive_message');
  const payload = { conversationId: chatId, content: '  <b>Hello</b> Bob  ', clientId: 'client-0001' };
  const sent = await emit(alice, 'send_message', payload);
  assert.equal(sent.message.status, 'sent');
  assert.equal(sent.message.content, '<b>Hello</b> Bob');
  const received = (await incoming).message;
  assert.equal(received.id, sent.message.id);

  // Retrying with the same clientId must not store a second copy.
  assert.equal((await emit(alice, 'send_message', payload)).message.id, sent.message.id);

  const delivered = next(alice, 'message_delivered');
  await emit(bob, 'message_delivered', { messageId: received.id });
  assert.deepEqual((await delivered).messageIds, [received.id]);

  let list = await api('GET', '/conversations', { cookie: users.bob.cookie });
  assert.equal(list.data.conversations[0].unreadCount, 1);

  const read = next(alice, 'message_read');
  await emit(bob, 'message_read', { conversationId: chatId });
  assert.deepEqual((await read).messageIds, [received.id]);

  const history = await api('GET', `/messages/${chatId}`, { cookie: users.bob.cookie });
  assert.equal(history.data.messages.length, 1);
  assert.equal(history.data.messages[0].status, 'read');
  list = await api('GET', '/conversations', { cookie: users.bob.cookie });
  assert.equal(list.data.conversations[0].unreadCount, 0);

  assert.equal((await api('DELETE', `/messages/${received.id}`, { cookie: users.bob.cookie })).status, 403);
  assert.equal((await api('DELETE', `/messages/${received.id}`, { cookie: users.mallory.cookie })).status, 404);
  assert.equal((await emit(mallory, 'delete_message', { messageId: received.id })).success, false);
  const deleted = next(bob, 'delete_message');
  assert.equal((await emit(alice, 'delete_message', { messageId: received.id })).success, true);
  assert.equal((await deleted).message.content, '');
  assert.equal(leaked, false);

  const offline = next(alice, 'user_offline');
  bob.close();
  assert.equal((await offline).userId, users.bob.id);
  assert.ok((await api('GET', `/users/${users.bob.id}`, { cookie: users.alice.cookie })).data.user.lastSeen);
});

test('pagination, REST send/read and per-user conversation delete', async () => {
  const { alice, bob } = users;
  for (let i = 1; i <= 7; i += 1) {
    assert.equal((await api('POST', '/messages', { cookie: alice.cookie, body: { conversationId: chatId, content: `m${i}` } })).status, 201);
  }
  const first = await api('GET', `/messages/${chatId}?limit=3`, { cookie: bob.cookie });
  assert.deepEqual(first.data.messages.map((m) => m.content), ['m5', 'm6', 'm7']);
  assert.equal(first.meta.hasMore, true);
  const older = await api('GET', `/messages/${chatId}?limit=3&before=${first.data.messages[0].id}`, { cookie: bob.cookie });
  assert.deepEqual(older.data.messages.map((m) => m.content), ['m2', 'm3', 'm4']);
  const read = await api('PUT', `/messages/${first.data.messages[2].id}/read`, { cookie: bob.cookie });
  assert.equal(read.data.message.status, 'read');

  assert.equal((await api('DELETE', `/conversations/${chatId}`, { cookie: bob.cookie })).status, 200);
  assert.equal((await api('GET', '/conversations', { cookie: bob.cookie })).data.conversations.length, 0);
  assert.equal((await api('GET', `/messages/${chatId}`, { cookie: bob.cookie })).data.messages.length, 0);
  assert.ok((await api('GET', `/messages/${chatId}`, { cookie: alice.cookie })).data.messages.length > 0);
  await api('POST', '/messages', { cookie: alice.cookie, body: { conversationId: chatId, content: 'again' } });
  const back = await api('GET', '/conversations', { cookie: bob.cookie });
  assert.equal(back.data.conversations[0].unreadCount, 1);
});

test('profile update, password change and logout revoke correctly', async () => {
  const other = await api('POST', '/auth/login', { body: { identifier: 'alice', password: PASSWORD } });
  const { cookie } = users.alice;
  const updated = await api('PUT', '/users/profile', { cookie, body: { name: 'Alice Liddell', bio: 'Curious' } });
  assert.equal(updated.data.user.name, 'Alice Liddell');
  assert.equal((await api('PUT', '/users/profile', { cookie, body: { username: 'bob' } })).status, 409);
  const body = { currentPassword: PASSWORD, newPassword: 'An0therPass!', confirmPassword: 'An0therPass!' };
  assert.equal((await api('PUT', '/users/password', { cookie, body })).status, 200);
  assert.equal((await api('GET', '/auth/me', { cookie: other.cookie })).status, 401);
  assert.equal((await api('POST', '/auth/logout', { cookie })).status, 200);
  assert.equal((await api('GET', '/auth/me', { cookie })).status, 401);
});

test('repeated failed logins are rate limited', async () => {
  let status;
  for (let i = 0; i < 8; i += 1) {
    status = (await api('POST', '/auth/login', { body: { identifier: 'bob', password: 'nope' } })).status;
  }
  assert.equal(status, 429);
});
