// DEMO DATA FOR DEVELOPMENT ONLY. These accounts have a public password.
import bcrypt from 'bcryptjs';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { env } from '../config/env.js';
import Conversation from '../models/Conversation.js';
import Message from '../models/Message.js';
import Session from '../models/Session.js';
import User from '../models/User.js';

export const DEMO_PASSWORD = 'Demo@12345';

const people = [
  ['aarav', 'Aarav Sharma', 'Final-year CSE student. Chai first, code second.'],
  ['priya', 'Priya Verma', 'UI designer who sketches everything on paper first.'],
  ['rohan', 'Rohan Gupta', 'Backend tinkerer. Ask me about indexes.'],
  ['neha', 'Neha Singh', 'Machine learning, badminton and long walks.'],
  ['kabir', 'Kabir Khan', 'Open source contributor and weekend photographer.'],
  ['ananya', 'Ananya Iyer', 'Product thinker. I like tidy to-do lists.'],
];

// [from, to, minutes ago, text]
const script = [
  ['priya', 'aarav', 190, 'Hey! Did you see the new project brief?'],
  ['aarav', 'priya', 186, 'Yes, just went through it. The real-time part looks fun.'],
  ['priya', 'aarav', 180, 'I can take the UI. Want to handle the sockets?'],
  ['aarav', 'priya', 176, 'Deal 🤝'],
  ['priya', 'aarav', 25, 'First mockups are ready. Shall we review at 6?'],
  ['rohan', 'aarav', 1500, 'Added the compound index, history loads much faster now.'],
  ['aarav', 'rohan', 1490, 'Nice work! I will test pagination tonight.'],
  ['neha', 'aarav', 3000, 'Can you share your DBMS notes?'],
  ['aarav', 'neha', 2990, 'Sure, sending them this evening.'],
  ['kabir', 'priya', 600, 'The photos from the tech fest came out great 📸'],
  ['priya', 'kabir', 590, 'Send me the best five!'],
  ['ananya', 'rohan', 80, 'Demo is on Friday. Are we on track?'],
];

async function seed() {
  if (env.isProduction) throw new Error('Refusing to seed: NODE_ENV is production.');
  await connectDatabase();
  await Promise.all([User.init(), Conversation.init(), Message.init()]);

  if (process.argv.includes('--if-empty') && (await User.estimatedDocumentCount()) > 0) {
    console.log('Database already has users, skipping the seed.');
    return;
  }

  // Only demo accounts and their data are replaced. Other accounts are left alone.
  const emails = people.map(([u]) => `${u}@demo.connectify.local`);
  const usernames = people.map(([u]) => u);
  const clash = await User.findOne({ username: { $in: usernames }, email: { $nin: emails } });
  if (clash) throw new Error(`A non-demo account already uses the username "${clash.username}". Nothing was changed.`);
  const old = await User.find({ email: { $in: emails } }).select('_id');
  const oldIds = old.map((u) => u._id);
  const oldChats = await Conversation.find({ participants: { $in: oldIds } }).select('_id');
  await Promise.all([
    Message.deleteMany({ conversationId: { $in: oldChats.map((c) => c._id) } }),
    Conversation.deleteMany({ _id: { $in: oldChats.map((c) => c._id) } }),
    Session.deleteMany({ user: { $in: oldIds } }),
    User.deleteMany({ _id: { $in: oldIds } }),
  ]);

  const password = await bcrypt.hash(DEMO_PASSWORD, 12);
  const users = {};
  for (const [username, name, bio] of people) {
    users[username] = await User.create({
      username,
      name,
      bio,
      password,
      email: `${username}@demo.connectify.local`,
      lastSeen: new Date(Date.now() - Math.floor(Math.random() * 3 * 3600_000)),
    });
  }

  const chats = new Map();
  for (const [from, to, minutesAgo, content] of [...script].sort((a, b) => b[2] - a[2])) {
    const a = users[from]._id;
    const b = users[to]._id;
    const participantsKey = [String(a), String(b)].sort().join(':');
    if (!chats.has(participantsKey)) {
      chats.set(participantsKey, await Conversation.create({ participants: [a, b], participantsKey, createdBy: a }));
    }
    const chat = chats.get(participantsKey);
    const createdAt = new Date(Date.now() - minutesAgo * 60_000);
    const unread = minutesAgo < 100; // The newest messages stay unread to show badges.
    const receipt = unread ? [] : [{ user: b, at: createdAt }];
    const [message] = await Message.insertMany(
      [
        {
          conversationId: chat._id,
          sender: a,
          content,
          status: unread ? 'sent' : 'read',
          deliveredTo: receipt,
          readBy: receipt,
          createdAt,
          updatedAt: createdAt,
        },
      ],
      { timestamps: false },
    );
    await Conversation.updateOne({ _id: chat._id }, { lastMessage: message._id, lastMessageAt: createdAt });
  }

  console.log(`Seeded ${people.length} users, ${chats.size} conversations and ${script.length} messages.`);
  console.log(`DEMO ONLY logins: ${usernames.join(', ')}  |  password: ${DEMO_PASSWORD}`);
}

seed()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(disconnectDatabase);
