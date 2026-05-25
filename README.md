# Spotify Auto Playlist Creator

MERN app: sign in with Spotify, paste song names (one per line), and create a playlist with matching tracks.

## Stack

- React (Vite), React Router, Axios
- Node.js, Express
- MongoDB, Mongoose
- Spotify OAuth 2.0 + Web API

## Setup

### Spotify app

1. [Spotify Developer Dashboard](https://developer.spotify.com/dashboard) → Create app
2. Redirect URI (match your `server/.env`):
   ```
   http://127.0.0.1:5001/api/auth/callback
   ```
3. User Management → add your Spotify email (dev mode)
4. Copy Client ID and Client Secret

### MongoDB

Use Atlas or local. Set `MONGO_URI` in `server/.env`.

### Install & env

```bash
cd server && npm install && cp .env.example .env
cd ../client && npm install && cp .env.example .env
```

`server/.env`:

```env
PORT=5001
MONGO_URI=your_connection_string
SPOTIFY_CLIENT_ID=your_client_id
SPOTIFY_CLIENT_SECRET=your_client_secret
REDIRECT_URI=http://127.0.0.1:5001/api/auth/callback
FRONTEND_URL=http://127.0.0.1:5173
```

`client/.env`:

```env
VITE_BACKEND_URL=http://127.0.0.1:5001
```

### Run

```bash
# terminal 1
cd server && npm run dev

# terminal 2
cd client && npm run dev
```

Open http://127.0.0.1:5173

## Usage

1. Log in with Spotify
2. Name the playlist and paste songs (`Song - Artist` per line works best)
3. Create playlist → open in Spotify from the results screen

## API

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/auth/login` | Start OAuth |
| GET | `/api/auth/callback` | OAuth callback |
| GET | `/api/auth/me/:userId` | Current user |
| POST | `/api/auth/logout/:userId` | Logout |
| POST | `/api/playlist/create` | Create playlist |
| GET | `/api/playlist/history/:userId` | History |

## Notes

- macOS often uses port 5000 for AirPlay — this project defaults to **5001**
- Redirect URI in Spotify must match `.env` exactly (`127.0.0.1` vs `localhost`)
- Playlist 403: re-login, check User Management, or request Extended Quota on the Spotify app

## License

MIT
