const axios = require('axios');
const User = require('../models/User');
const {
  SPOTIFY_CLIENT_ID,
  SPOTIFY_CLIENT_SECRET,
  REDIRECT_URI,
} = require('../config/env');

const createSpotifyError = (message, status, spotifyReason) => {
  const err = new Error(message);
  if (status) err.status = status;
  if (spotifyReason) err.spotifyReason = spotifyReason;
  return err;
};

const getSpotifyErrorDetails = (error) => {
  const spotifyError = error.response?.data?.error;
  const message =
    spotifyError?.message ||
    error.response?.data?.error_description ||
    error.message ||
    'Unknown Spotify API error';
  const reason = spotifyError?.reason || spotifyError?.status || null;
  const status = error.response?.status;
  return { message, reason, status };
};

const formatPlaylistError = (action, error) => {
  const { message, reason, status } = getSpotifyErrorDetails(error);
  let userMessage = `Failed to ${action}: ${message}`;

  if (status === 403) {
    userMessage =
      'Spotify returned forbidden. Log out, log in again, and confirm your account is added under User Management in the Spotify Developer Dashboard.';
    if (message && message !== 'Forbidden') {
      userMessage += ` (${message})`;
    }
  }

  return createSpotifyError(userMessage, status, reason);
};

const SPOTIFY_TOKEN_URL = 'https://accounts.spotify.com/api/token';
const SPOTIFY_API_BASE = 'https://api.spotify.com/v1';

const getBasicAuthHeader = () => {
  const credentials = Buffer.from(
    `${SPOTIFY_CLIENT_ID}:${SPOTIFY_CLIENT_SECRET}`
  ).toString('base64');
  return `Basic ${credentials}`;
};

const refreshAccessToken = async (refreshToken) => {
  try {
    const response = await axios.post(
      SPOTIFY_TOKEN_URL,
      new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: refreshToken,
      }),
      {
        headers: {
          Authorization: getBasicAuthHeader(),
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      }
    );

    return {
      accessToken: response.data.access_token,
      expiresIn: response.data.expires_in,
      refreshToken: response.data.refresh_token || refreshToken,
    };
  } catch (error) {
    const message =
      error.response?.data?.error_description ||
      error.response?.data?.error ||
      error.message;
    throw createSpotifyError(`Failed to refresh access token: ${message}`, error.response?.status);
  }
};

const getValidAccessToken = async (user) => {
  const now = new Date();
  const expiryBuffer = new Date(now.getTime() + 60 * 1000);

  if (user.tokenExpiry <= expiryBuffer) {
    const tokens = await refreshAccessToken(user.refreshToken);
    user.accessToken = tokens.accessToken;
    user.refreshToken = tokens.refreshToken;
    user.tokenExpiry = new Date(Date.now() + tokens.expiresIn * 1000);
    await user.save();
  }

  return user.accessToken;
};

const syncUserWithSpotifyProfile = async (user) => {
  const accessToken = await getValidAccessToken(user);
  const profile = await getUserProfile(accessToken);

  let updated = false;
  if (profile.id && user.spotifyId !== profile.id) {
    user.spotifyId = profile.id;
    updated = true;
  }
  if (profile.display_name && user.displayName !== profile.display_name) {
    user.displayName = profile.display_name;
    updated = true;
  }
  if (profile.images?.[0]?.url && user.profileImage !== profile.images[0].url) {
    user.profileImage = profile.images[0].url;
    updated = true;
  }
  if (updated) {
    await user.save();
  }

  return accessToken;
};

const searchTrack = async (accessToken, query) => {
  const trimmed = query.trim();
  if (!trimmed) {
    return null;
  }

  let searchQuery = trimmed;

  if (trimmed.includes(' - ')) {
    const parts = trimmed.split(' - ');
    const trackName = parts[0].trim();
    const artistName = parts.slice(1).join(' - ').trim();
    if (trackName && artistName) {
      searchQuery = `track:${trackName} artist:${artistName}`;
    }
  }

  try {
    let response = await axios.get(`${SPOTIFY_API_BASE}/search`, {
      params: {
        q: searchQuery,
        type: 'track',
        limit: 1,
      },
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    let items = response.data?.tracks?.items || [];

    if (items.length === 0 && searchQuery !== trimmed) {
      response = await axios.get(`${SPOTIFY_API_BASE}/search`, {
        params: {
          q: trimmed,
          type: 'track',
          limit: 1,
        },
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      });
      items = response.data?.tracks?.items || [];
    }

    if (items.length === 0) {
      return null;
    }

    const track = items[0];
    return {
      uri: track.uri,
      name: track.name,
      artist: track.artists.map((a) => a.name).join(', '),
      id: track.id,
    };
  } catch (error) {
    const message =
      error.response?.data?.error?.message ||
      error.message;
    throw createSpotifyError(`Search failed for "${trimmed}": ${message}`, error.response?.status);
  }
};

const createEmptyPlaylist = async (accessToken, name, description = '') => {
  const payload = {
    name,
    description: description || 'Generated from a song list',
    public: false,
  };

  try {
    const response = await axios.post(
      `${SPOTIFY_API_BASE}/me/playlists`,
      payload,
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
      }
    );

    return {
      id: response.data.id,
      name: response.data.name,
      url: response.data.external_urls.spotify,
    };
  } catch (error) {
    throw formatPlaylistError('create playlist', error);
  }
};

const addTracksToPlaylist = async (accessToken, playlistId, trackUris) => {
  const batchSize = 100;
  const batches = [];

  for (let i = 0; i < trackUris.length; i += batchSize) {
    batches.push(trackUris.slice(i, i + batchSize));
  }

  try {
    for (const batch of batches) {
      await axios.post(
        `${SPOTIFY_API_BASE}/playlists/${playlistId}/items`,
        { uris: batch },
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
        }
      );
    }
  } catch (error) {
    throw formatPlaylistError('add tracks to playlist', error);
  }
};

const getUserProfile = async (accessToken) => {
  try {
    const response = await axios.get(`${SPOTIFY_API_BASE}/me`, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    return response.data;
  } catch (error) {
    const message =
      error.response?.data?.error?.message ||
      error.message;
    throw createSpotifyError(`Failed to fetch user profile: ${message}`, error.response?.status);
  }
};

const exchangeCodeForTokens = async (code) => {
  try {
    const response = await axios.post(
      SPOTIFY_TOKEN_URL,
      new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: REDIRECT_URI,
      }),
      {
        headers: {
          Authorization: getBasicAuthHeader(),
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      }
    );

    return {
      accessToken: response.data.access_token,
      refreshToken: response.data.refresh_token,
      expiresIn: response.data.expires_in,
    };
  } catch (error) {
    const message =
      error.response?.data?.error_description ||
      error.response?.data?.error ||
      error.message;
    throw createSpotifyError(`Failed to exchange authorization code: ${message}`, error.response?.status);
  }
};

module.exports = {
  getBasicAuthHeader,
  refreshAccessToken,
  getValidAccessToken,
  syncUserWithSpotifyProfile,
  searchTrack,
  createEmptyPlaylist,
  addTracksToPlaylist,
  getUserProfile,
  exchangeCodeForTokens,
};
