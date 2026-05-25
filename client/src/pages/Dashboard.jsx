import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { authApi, playlistApi } from '../services/api';
import Navbar from '../components/Navbar';
import PlaylistForm from '../components/PlaylistForm';

function Dashboard() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [user, setUser] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const init = async () => {
      const urlUserId = searchParams.get('userId');
      const storedUserId = localStorage.getItem('userId');
      const userId = urlUserId || storedUserId;

      if (!userId) {
        navigate('/');
        return;
      }

      localStorage.setItem('userId', userId);

      if (urlUserId) {
        window.history.replaceState({}, '', '/dashboard');
      }

      try {
        const [userRes, historyRes] = await Promise.all([
          authApi.getMe(userId),
          playlistApi.getHistory(userId).catch(() => ({ data: { history: [] } })),
        ]);

        if (!userRes.data.success) {
          localStorage.removeItem('userId');
          navigate('/');
          return;
        }

        setUser(userRes.data.user);
        setHistory(historyRes.data.history || []);
      } catch {
        localStorage.removeItem('userId');
        navigate('/');
      } finally {
        setLoading(false);
      }
    };

    init();
  }, [searchParams, navigate]);

  if (loading) {
    return (
      <div className="loading-container">
        <div className="spinner" />
        <p>Loading your dashboard…</p>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <>
      <Navbar user={user} />
      <main className="dashboard">
        <header className="dashboard-header">
          <h1>Welcome, {user.displayName}!</h1>
          <p>Paste your songs below and we&apos;ll build your playlist automatically.</p>
        </header>

        <PlaylistForm userId={user.id} />

        {history.length > 0 && (
          <section className="history-section">
            <h3>Recent Playlists</h3>
            <ul className="history-list">
              {history.map((item) => (
                <li key={item.id} className="history-item">
                  <a href={item.url} target="_blank" rel="noopener noreferrer">
                    {item.name}
                  </a>
                  <span className="history-meta">
                    {item.songsAdded}/{item.totalSongs} added
                    {item.notFoundCount > 0 && ` · ${item.notFoundCount} not found`}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </>
  );
}

export default Dashboard;
