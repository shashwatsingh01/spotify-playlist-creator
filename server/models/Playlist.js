const mongoose = require('mongoose');

const playlistSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    spotifyPlaylistId: {
      type: String,
      required: true,
    },
    name: {
      type: String,
      required: true,
    },
    url: {
      type: String,
      required: true,
    },
    totalSongs: {
      type: Number,
      default: 0,
    },
    songsAdded: {
      type: Number,
      default: 0,
    },
    notFound: {
      type: [String],
      default: [],
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Playlist', playlistSchema);
