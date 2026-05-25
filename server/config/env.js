require('dotenv').config({ override: true });

const PORT = parseInt(process.env.PORT, 10) || 5001;
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://127.0.0.1:5173';
const REDIRECT_URI =
  process.env.REDIRECT_URI || `http://127.0.0.1:${PORT}/api/auth/callback`;

const required = ['MONGO_URI', 'SPOTIFY_CLIENT_ID', 'SPOTIFY_CLIENT_SECRET'];
const missing = required.filter((key) => !process.env[key]);

if (missing.length > 0) {
  console.error(
    `Missing required environment variables: ${missing.join(', ')}`
  );
  process.exit(1);
}

if (REDIRECT_URI.includes(':5000/')) {
  console.warn(
    'Warning: REDIRECT_URI uses port 5000. On macOS, AirPlay often occupies that port and returns HTTP 403. Use port 5001 instead.'
  );
}

const allowedOrigins = [
  FRONTEND_URL,
  'http://127.0.0.1:5173',
  'http://localhost:5173',
];

module.exports = {
  PORT,
  FRONTEND_URL,
  REDIRECT_URI,
  MONGO_URI: process.env.MONGO_URI,
  SPOTIFY_CLIENT_ID: process.env.SPOTIFY_CLIENT_ID,
  SPOTIFY_CLIENT_SECRET: process.env.SPOTIFY_CLIENT_SECRET,
  allowedOrigins,
};
