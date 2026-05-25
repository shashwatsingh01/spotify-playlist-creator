function PlaylistResult({ result }) {
  if (!result) return null;

  const { playlist, stats, foundTracks, notFound } = result;

  return (
    <div className="result-card">
      <h3>Playlist Created: {playlist.name}</h3>

      <div className="stat-boxes">
        <div className="stat-box">
          <span className="stat-value">{stats.requested}</span>
          <span className="stat-label">Requested</span>
        </div>
        <div className="stat-box added">
          <span className="stat-value">{stats.added}</span>
          <span className="stat-label">Added</span>
        </div>
        <div className="stat-box not-found">
          <span className="stat-value">{stats.notFoundCount}</span>
          <span className="stat-label">Not Found</span>
        </div>
      </div>

      <a
        href={playlist.url}
        target="_blank"
        rel="noopener noreferrer"
        className="spotify-link"
      >
        Open in Spotify ↗
      </a>

      {foundTracks && foundTracks.length > 0 && (
        <div className="track-section">
          <h4>Added Tracks ({foundTracks.length})</h4>
          <ul className="track-list">
            {foundTracks.map((track, index) => (
              <li key={`${track.name}-${index}`}>
                <div className="track-name">{track.name}</div>
                <div className="track-artist">{track.artist}</div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {notFound && notFound.length > 0 && (
        <div className="track-section">
          <h4>Not Found ({notFound.length})</h4>
          <ul className="track-list not-found-list">
            {notFound.map((song, index) => (
              <li key={`notfound-${index}`}>{song}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export default PlaylistResult;
