# Connectify

> Conversations that bring us closer.

A real-time one-to-one chat application built with React, Express, MongoDB and Socket.IO.

## Quick start (Windows PowerShell)

Install [Node.js 22 LTS or newer](https://nodejs.org) first. Then, inside the `connectify` folder:

```powershell
npm install
npm run seed
npm run dev
```

Open <http://localhost:5173> and sign in as `aarav` with password `Demo@12345`. To watch real-time features, sign in as `priya` in a private window. Or just double-click **`start.bat`**, which does all of the above.

- **No MongoDB installation is needed for development.** If `MONGODB_URI` is empty, a local MongoDB is downloaded once (several hundred MB, so the first run takes a while) and its data is kept in `server/.data`.
- If PowerShell says *running scripts is disabled*, use `npm.cmd` in place of `npm`.

## Features

- Sign up and sign in (email or username), with password rules and optional avatar
- User search, profile preview, one conversation per pair of users
- Instant messaging with history, infinite scroll, emoji, multi-line messages
- Sent, delivered and read ticks; typing indicator; online status and last seen
- Unread badges, tab title counter, in-app and browser notifications
- Delete your own messages; delete a conversation (for yourself only)
- Offline handling: automatic reconnect, retry, no duplicate messages
- Profile editing and password change
- Light and dark themes; desktop, tablet and mobile layouts

## Technology stack

| Layer | Tools |
|---|---|
| Frontend | React 19, Vite, Tailwind CSS 4, React Router, Axios, Socket.IO Client, Lucide, React Hot Toast, emoji-picker-react |
| Backend | Node.js, Express 5, Mongoose, Socket.IO, JWT, bcryptjs, Helmet, express-rate-limit, CORS, express-validator, Multer |
| Tooling | npm workspaces, Nodemon, ESLint, Node test runner |

## Architecture

```
React SPA ──REST (Axios)──────┐
          ──Socket.IO ────────┤
                              ▼
          routes → controllers ┐
          socket handlers ─────┴→ services → Mongoose models → MongoDB
```

REST and socket requests share one service layer, so authorization and live events behave the same for both. In development Vite proxies `/api` and `/socket.io` to the server. In production Express serves the built client from the same origin.

**Security**

- Passwords are hashed with bcrypt (cost 12).
- The JWT lives in an `httpOnly`, `SameSite=Lax` cookie. Each token is tied to a server-side session, so logout and password changes revoke it.
- Every conversation and message operation checks membership. Outsiders get "not found".
- Input is validated, MongoDB operator keys are rejected, request origins are checked, and uploads are verified by file content.
- Messages are rendered as text, never as HTML.
- Failed logins are rate limited, as are API requests and socket messages.

Messages are **not** end-to-end encrypted: anyone with database access can read them.

## Folder structure

```
connectify/
├── client/src/
│   ├── components/   chat, sidebar, settings, user, common
│   ├── context/      Auth, Chat (socket and state), Settings
│   ├── hooks/  layouts/  pages/  services/  utils/
├── server/
│   ├── config/  controllers/  middleware/  models/  routes/
│   ├── services/  sockets/  utils/  scripts/seed.js  tests/
├── scripts/setup-env.js
├── .env.example
└── start.bat
```

## Prerequisites

- Node.js `^20.19` or `>=22.12`
- Internet access for the first install
- For the built-in database: 64-bit Windows 10/11, macOS or Linux, on a CPU with AVX support. On Windows you may need the [Microsoft Visual C++ Redistributable](https://learn.microsoft.com/cpp/windows/latest-supported-vc-redist).

## Environment variables

`npm install` creates `.env` from `.env.example` and generates a random `JWT_SECRET`. Restart after editing it.

| Variable | Default | Purpose |
|---|---|---|
| `NODE_ENV` | `development` | `production` serves the built client |
| `PORT` | `5050` | API port |
| `MONGODB_URI` | empty | Your database. Required in production |
| `EMBEDDED_DB_PORT` | `27018` | Port of the built-in database |
| `JWT_SECRET` | generated | At least 32 characters |
| `JWT_EXPIRES_IN_DAYS` | `7` | Session lifetime |
| `CLIENT_URL` | `http://localhost:5173` | Allowed origins, comma separated |
| `COOKIE_SECURE` | on in production | HTTPS-only cookie |
| `TRUST_PROXY` | `0` | Set to `1` behind a hosting proxy |
| `API_RATE_LIMIT` / `AUTH_RATE_LIMIT` | `1000` / `10` | Per IP per 15 minutes |

## MongoDB setup (optional)

- **Built in:** leave `MONGODB_URI` empty.
- **Local server:** install MongoDB Community Server, then set `MONGODB_URI=mongodb://127.0.0.1:27017/connectify`.
- **MongoDB Atlas:** create a free cluster, add a database user, allow your IP, and paste the `mongodb+srv://...` string (include `/connectify` before the `?`).

## Running

```powershell
npm run dev          # server (5050) and client (5173), with reload
npm run dev -w server   # server only
npm run dev -w client   # client only
npm run seed         # reset the demo accounts and their chats
npm test             # API and Socket.IO end-to-end tests
npm run lint
npm run build        # production client in client/dist
```

### Production

Set `NODE_ENV=production`, `MONGODB_URI`, a strong `JWT_SECRET` and `CLIENT_URL` (your public URL), then:

```powershell
npm install
npm run build
npm start            # everything on http://localhost:5050
```

Use HTTPS when deploying. Online status and socket rooms are held in memory, so run a single server instance.

## Demo accounts (development only)

Password for all: **`Demo@12345`**. Usernames: `aarav`, `priya`, `rohan`, `neha`, `kabir`, `ananya` (email `<username>@demo.connectify.local`).

The seed script refuses to run when `NODE_ENV=production`. Never create these accounts on a public server.

## API

Base path `/api`. Responses are `{ success, data, message?, meta? }`, errors `{ success: false, message, errors? }`. All routes except register, login and health need the session cookie.

| Method | Path | Body / query | Result |
|---|---|---|---|
| GET | `/health` | | Status |
| POST | `/auth/register` | `name, username, email, password, confirmPassword`, file `avatar?` (JSON or multipart) | 201 user |
| POST | `/auth/login` | `identifier, password` | user |
| POST | `/auth/logout` | | |
| GET | `/auth/me` | | user |
| GET | `/users`, `/users/search` | `q, page, limit` | users (no emails) |
| GET | `/users/:id` | | user |
| PUT | `/users/profile` | `name?, username?, bio?, removeAvatar?`, file `avatar?` | user |
| PUT | `/users/password` | `currentPassword, newPassword, confirmPassword` | |
| GET | `/avatars/:id` | | image |
| POST | `/conversations` | `userId` | 201 new, 200 existing |
| GET | `/conversations` | `page, limit` | list with unread counts |
| GET | `/conversations/:id` | | conversation and message count |
| DELETE | `/conversations/:id` | | hides and clears for you |
| GET | `/messages/:conversationId` | `before, limit` | page of messages, `meta.hasMore` |
| POST | `/messages` | `conversationId, content, clientId?` | 201 message |
| PUT | `/messages/:id/read` | | message |
| DELETE | `/messages/:id` | | soft delete (sender only) |

Status codes used: 200, 201, 400, 401, 403, 404, 409, 413, 429, 500, 503.

## Socket.IO events

The connection is authenticated by the session cookie. Client events accept an acknowledgement callback that receives `{ success, ... }`.

**Client to server**

| Event | Payload |
|---|---|
| `join_conversation`, `leave_conversation` | `{ conversationId }` |
| `send_message` | `{ conversationId, content, clientId }` |
| `typing`, `stop_typing` | `{ conversationId }` |
| `message_delivered` | `{ messageId }`, or `{}` for all pending |
| `message_read` | `{ conversationId }` |
| `delete_message` | `{ messageId }` |

**Server to client**

| Event | Payload |
|---|---|
| `receive_message`, `delete_message` | `{ message }` |
| `message_delivered`, `message_read` | `{ conversationId, messageIds, userId, at }` |
| `typing`, `stop_typing` | `{ conversationId, userId }` |
| `user_online`, `user_offline` | `{ userId, isOnline, lastSeen }` |
| `user_updated` | `{ user }` |
| `conversation_deleted` | `{ conversationId }` |

A message is *sent* once stored, *delivered* when the recipient's app confirms receipt, and *read* when they open the chat with the tab visible.

## Screenshots

| Light | Dark |
|---|---|
| ![Chat, light theme](docs/screenshots/chat-light.png) | ![Chat, dark theme](docs/screenshots/chat-dark.png) |

| Login | Mobile |
|---|---|
| ![Login](docs/screenshots/login.png) | ![Mobile chat](docs/screenshots/mobile-chat.png) |

## Troubleshooting

- **Built-in database fails to start:** check the prerequisites above, or set `MONGODB_URI` to Atlas or a local server.
- **Port already in use:** change `PORT`. The client must stay on 5173, or update `CLIENT_URL` and `client/vite.config.js`.
- **Start completely fresh:** stop the app and delete `server/.data`.

## Future enhancements

Group chats, file and image messages, message editing and replies, search within messages, email verification and password reset, Web Push when the app is closed, end-to-end encryption, and a Redis adapter for multiple server instances.
