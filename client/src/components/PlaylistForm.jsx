import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { playlistApi } from '../services/api';
import PlaylistResult from './PlaylistResult';

function PlaylistForm({ userId }) {
  const navigate = useNavigate();
  const [playlistName, setPlaylistName] = useState('');
  const [description, setDescription] = useState('');
  const [songsText, setSongsText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  const songs = songsText
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setResult(null);

    if (!playlistName.trim()) {
      setError('Please enter a playlist name');
      return;
    }

    if (songs.length === 0) {
      setError('Please enter at least one song');
      return;
    }

    setLoading(true);

    try {
      const response = await playlistApi.create({
        userId,
        playlistName: playlistName.trim(),
        description: description.trim(),
        songs,
      });

      setResult(response.data);
    } catch (err) {
      if (
        err.response?.status === 401 ||
        (err.response?.status === 403 && err.response?.data?.requiresReauth)
      ) {
        localStorage.removeItem('userId');
        navigate(
          err.response?.status === 403
            ? '/?error=' +
                encodeURIComponent(
                  err.response?.data?.message ||
                    'Please log in again to grant playlist permissions.'
                )
            : '/'
        );
        return;
      }

      const message =
        err.response?.data?.message ||
        err.message ||
        'Failed to create playlist';
      setError(message);

      if (err.response?.data?.notFound) {
        setResult({
          success: false,
          playlist: { name: playlistName, url: '' },
          stats: err.response.data.stats || {
            requested: songs.length,
            added: 0,
            notFoundCount: err.response.data.notFound.length,
          },
          foundTracks: err.response.data.foundTracks || [],
          notFound: err.response.data.notFound,
        });
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <div className="form-card">
        <h2>Create New Playlist</h2>

        {error && <div className="form-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="playlistName">Playlist Name</label>
            <input
              id="playlistName"
              type="text"
              value={playlistName}
              onChange={(e) => setPlaylistName(e.target.value)}
              placeholder="My Awesome Playlist"
              disabled={loading}
            />
          </div>

          <div className="form-group">
            <label htmlFor="description">Description (optional)</label>
            <input
              id="description"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional playlist description"
              disabled={loading}
            />
          </div>

          <div className="form-group">
            <label htmlFor="songs">Songs (one per line)</label>
            <textarea
              id="songs"
              value={songsText}
              onChange={(e) => setSongsText(e.target.value)}
              placeholder={'Bohemian Rhapsody - Queen\nBlinding Lights - The Weeknd\nShape of You - Ed Sheeran'}
              disabled={loading}
            />
            <p className="song-count">
              {songs.length} song{songs.length !== 1 ? 's' : ''} detected
              {songs.length > 0 && ' — use "Song - Artist" for best results'}
            </p>
          </div>

          <button type="submit" className="submit-btn" disabled={loading}>
            {loading ? (
              <>
                <span className="spinner spinner-small" />
                Creating playlist…
              </>
            ) : (
              'Create Playlist'
            )}
          </button>
        </form>
      </div>

      {result && result.success !== false && <PlaylistResult result={result} />}
      {result && result.success === false && result.notFound?.length > 0 && (
        <PlaylistResult result={result} />
      )}
    </>
  );
}

export default PlaylistForm;
