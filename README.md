# SyncTube — YouTube Watch Party

A modular full-stack YouTube Watch Party built for the Intern Assignment.

## Live Application

https://synctube-watch-party-oz45.onrender.com

## Stack

- React + Vite
- Node.js + Express
- Socket.IO WebSockets
- YouTube IFrame Player API
- PostgreSQL for persistent room state and active participant records

## Features

- Create and join rooms using a room code/link
- Creator becomes Host automatically
- Participant is the default joiner role
- Viewer is supported as a watch-only alias of Participant
- Host can promote users to Moderator, Participant, or Viewer
- Host can remove participants
- Host can transfer Host to another participant; the previous Host becomes Moderator
- Host and Moderator can play, pause, seek, and change the YouTube video
- Participant and Viewer are watch-only
- Backend validates every privileged WebSocket action
- Real-time participant/role updates
- Synchronized playback state
- Basic room chat bonus
- Responsive dark UI
- PostgreSQL-backed persistent room metadata/playback state
- PostgreSQL-backed active participant/role records while the server is running
- Automatic database schema initialization on startup

## Project structure

```text
youtube-watch-party/
├── client/
│   └── src/
│       ├── components/       # Presentational UI pieces
│       ├── hooks/            # Socket and YouTube player hooks
│       ├── pages/            # Page-level layouts
│       ├── services/         # Browser services
│       ├── utils/            # Client constants/helpers
│       ├── App.jsx
│       └── main.jsx
├── server/
│   └── src/
│       ├── config/           # Environment configuration
│       ├── constants/        # Roles and permission groups
│       ├── models/           # Room and Participant domain objects
│       ├── services/         # Room business logic + persistence orchestration
│       ├── websocket/        # WebSocket event handlers
│       ├── db.js             # PostgreSQL pool, schema and persistence queries
│       ├── app.js
│       └── server.js
├── render.yaml               # Render Web Service + PostgreSQL Blueprint
└── package.json
```

## Database design

The project uses PostgreSQL in production. The server automatically creates these tables when it starts:

### `rooms`

Stores persistent room metadata and playback state:

- `id`
- `host_user_id`
- `video_id`
- `play_state`
- `playback_time`
- `updated_at`
- `created_at`

### `participants`

Stores active room participants and their current roles:

- `user_id`
- `room_id`
- `username`
- `role`
- `last_seen_at`

Socket connections are ephemeral, so participant session rows are cleared when the server starts and recreated as users connect. Room metadata and playback state remain persistent.

## Local setup

### Option A — run without PostgreSQL for quick UI development

The app falls back to in-memory mode when `DATABASE_URL` is not set and `REQUIRE_DATABASE=false`.

Terminal 1:

```bash
cd server
npm install
npm run dev
```

Terminal 2:

```bash
cd client
npm install
npm run dev
```

Server: `http://localhost:4000`

Client: `http://localhost:5173`

### Option B — run with PostgreSQL

Create a local PostgreSQL database named `youtube_watch_party`, then set:

```env
DATABASE_URL=postgresql://postgres:password@localhost:5432/youtube_watch_party
REQUIRE_DATABASE=true
```

The server creates the required schema automatically on startup. No manual SQL migration is required for this assignment build.

## Production deployment on Render

The included `render.yaml` provisions:

1. A Node.js Web Service for the application.
2. A Render PostgreSQL database named `synctube-postgres`.
3. `DATABASE_URL` automatically connected to the database through Render's `fromDatabase` Blueprint reference.

Render Blueprint sync supplies the database connection string to the web service; no database password is committed to the repository.

The Blueprint wires `CLIENT_ORIGIN` to Render's own `RENDER_EXTERNAL_URL`, so the deployed service does not require a hard-coded `*.onrender.com` URL. `DATABASE_URL` is wired with `fromDatabase` to the Render Postgres internal connection string. Render documents both patterns for Blueprint-managed resources.

For a separately deployed frontend, set `VITE_SERVER_URL` to the public Socket.IO server URL and configure `CLIENT_ORIGIN` to the frontend origin in the frontend/backend deployment configuration.

## Demo flow

1. Open the live application.
2. Enter a name and create a Watch Party.
3. Copy the room link.
4. Open the link in a second browser/incognito window and join with another name.
5. Host pastes a public YouTube URL and changes the video.
6. Test play/pause and seeking in both windows.
7. Host promotes the second user to Moderator and test playback control.
8. Host can transfer Host; the previous Host becomes Moderator.
9. Host can remove a participant.
10. Test the room chat.
11. Restart the server and join the persisted room again to verify that the room's video/playback metadata remains available.

## WebSocket architecture

```text
YouTube Player
     ↓
React components/hooks
     ↓
Socket.IO client
     ↓
Node + Socket.IO server
     ↓
RoomService / Room
     ↓
PostgreSQL persistence
     ↓
Broadcast sync_state
     ↓
All clients in the room
```

The WebSocket layer handles real-time events. PostgreSQL is the persistence layer; it is not used as a replacement for WebSockets.

## Role model

| Role | Permissions |
|---|---|
| Host | Play/pause, seek, change video, assign roles, remove users, transfer Host |
| Moderator | Play/pause, seek, change video |
| Participant | Watch only |
| Viewer | Watch only; Participant alias |

The backend is authoritative. Disabling a UI control is not the security boundary.

## Persistence behavior

- Room creation writes a row to PostgreSQL.
- Join/leave/role changes update participant records.
- Play, pause, seek, and video changes persist room playback state.
- Host transfer persists the new host.
- Empty rooms remain in PostgreSQL so the room code and saved playback metadata can be reused after everyone leaves.
- On server restart, room metadata/playback state can be loaded from PostgreSQL.
- The persisted room playback position is retained, while active WebSocket participant sessions are intentionally recreated because a WebSocket connection cannot survive a server restart.
- If the Host disconnects, the next active participant is promoted to Host and that role change is persisted atomically in PostgreSQL.
- Host transfer updates the old Host, new Host, and room owner in one database transaction so the persisted RBAC state cannot be left half-updated.

## Environment variables

### Server

```env
PORT=4000
CLIENT_ORIGIN=http://localhost:5173
DATABASE_URL=postgresql://postgres:password@localhost:5432/youtube_watch_party
REQUIRE_DATABASE=false
DATABASE_SSL=false
```

In production, `NODE_ENV=production` makes PostgreSQL required.

### Client

```env
VITE_SERVER_URL=http://localhost:4000
```

For production, set `VITE_SERVER_URL` to the public URL of the Socket.IO server if the frontend is deployed separately.
