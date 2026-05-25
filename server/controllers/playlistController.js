const User = require('../models/User');
const Playlist = require('../models/Playlist');
const {
  syncUserWithSpotifyProfile,
  searchTrack,
  createEmptyPlaylist,
  addTracksToPlaylist,
} = require('../utils/spotifyApi');

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const createPlaylist = async (req, res) => {
  try {
    const { userId, playlistName, description, songs } = req.body;

    if (!userId) {
      return res.status(400).json({
        success: false,
        message: 'User ID is required',
      });
    }

    if (!playlistName || !playlistName.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Playlist name is required',
      });
    }

    if (!songs || !Array.isArray(songs) || songs.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'At least one song is required',
      });
    }

    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found. Please log in again.',
      });
    }

    let accessToken;
    try {
      accessToken = await syncUserWithSpotifyProfile(user);
    } catch (tokenError) {
      const status = tokenError.status === 401 ? 401 : 500;
      return res.status(status).json({
        success: false,
        message:
          tokenError.status === 401
            ? 'Session expired. Please log in with Spotify again.'
            : tokenError.message || 'Failed to verify Spotify session',
      });
    }

    const foundTracks = [];
    const notFound = [];

    for (const song of songs) {
      const trimmed = song.trim();
      if (!trimmed) continue;

      try {
        const track = await searchTrack(accessToken, trimmed);
        if (track) {
          foundTracks.push({
            query: trimmed,
            name: track.name,
            artist: track.artist,
            uri: track.uri,
          });
        } else {
          notFound.push(trimmed);
        }
      } catch (searchError) {
        if (searchError.status === 401) {
          return res.status(401).json({
            success: false,
            message: 'Session expired. Please log in with Spotify again.',
          });
        }
        notFound.push(trimmed);
      }

      await delay(50);
    }

    if (foundTracks.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No tracks were found for the provided songs',
        stats: {
          requested: songs.filter((s) => s.trim()).length,
          added: 0,
          notFoundCount: notFound.length,
        },
        foundTracks: [],
        notFound,
      });
    }

    let spotifyPlaylist;
    try {
      spotifyPlaylist = await createEmptyPlaylist(
        accessToken,
        playlistName.trim(),
        description?.trim() || ''
      );
    } catch (createError) {
      if (createError.status === 401) {
        return res.status(401).json({
          success: false,
          message: 'Session expired. Please log in with Spotify again.',
        });
      }
      if (createError.status === 403) {
        return res.status(403).json({
          success: false,
          message: createError.message,
          requiresReauth: true,
        });
      }
      throw createError;
    }

    const trackUris = foundTracks.map((t) => t.uri);

    try {
      await addTracksToPlaylist(accessToken, spotifyPlaylist.id, trackUris);
    } catch (addError) {
      if (addError.status === 401) {
        return res.status(401).json({
          success: false,
          message: 'Session expired. Please log in with Spotify again.',
        });
      }
      if (addError.status === 403) {
        return res.status(403).json({
          success: false,
          message: addError.message,
          requiresReauth: true,
        });
      }
      throw addError;
    }

    const requestedCount = songs.filter((s) => s.trim()).length;

    await Playlist.create({
      user: user._id,
      spotifyPlaylistId: spotifyPlaylist.id,
      name: spotifyPlaylist.name,
      url: spotifyPlaylist.url,
      totalSongs: requestedCount,
      songsAdded: foundTracks.length,
      notFound,
    });

    res.json({
      success: true,
      playlist: {
        id: spotifyPlaylist.id,
        name: spotifyPlaylist.name,
        url: spotifyPlaylist.url,
      },
      stats: {
        requested: requestedCount,
        added: foundTracks.length,
        notFoundCount: notFound.length,
      },
      foundTracks: foundTracks.map((t) => ({
        name: t.name,
        artist: t.artist,
        query: t.query,
      })),
      notFound,
    });
  } catch (error) {
    console.error('Create playlist error:', error.message);

    if (error.status === 401) {
      return res.status(401).json({
        success: false,
        message: 'Session expired. Please log in with Spotify again.',
      });
    }

    res.status(500).json({
      success: false,
      message: error.message || 'Failed to create playlist',
    });
  }
};

const getHistory = async (req, res) => {
  try {
    const { userId } = req.params;

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    const playlists = await Playlist.find({ user: userId })
      .sort({ createdAt: -1 })
      .limit(20);

    res.json({
      success: true,
      history: playlists.map((p) => ({
        id: p._id,
        name: p.name,
        url: p.url,
        totalSongs: p.totalSongs,
        songsAdded: p.songsAdded,
        notFoundCount: p.notFound.length,
        createdAt: p.createdAt,
      })),
    });
  } catch (error) {
    console.error('Get history error:', error.message);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch playlist history',
    });
  }
};

module.exports = {
  createPlaylist,
  getHistory,
};
