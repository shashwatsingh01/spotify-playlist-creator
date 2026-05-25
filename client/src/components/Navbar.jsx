import { useNavigate } from 'react-router-dom';
import { authApi } from '../services/api';

function Navbar({ user, onLogout }) {
  const navigate = useNavigate();

  const getInitials = (name) => {
    if (!name) return '?';
    return name
      .split(' ')
      .map((part) => part[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  const handleLogout = async () => {
    try {
      if (user?.id) {
        await authApi.logout(user.id);
      }
    } catch {
      /* ignore */
    }
    localStorage.removeItem('userId');
    if (onLogout) onLogout();
    navigate('/');
  };

  return (
    <nav className="navbar">
      <div className="navbar-brand">
        🎵 <span>Spotify</span> Auto Playlist
      </div>
      <div className="navbar-user">
        {user.profileImage ? (
          <img
            src={user.profileImage}
            alt={user.displayName}
            className="user-avatar"
          />
        ) : (
          <div className="user-avatar">{getInitials(user.displayName)}</div>
        )}
        <span className="user-name">{user.displayName}</span>
        <button className="logout-btn" onClick={handleLogout}>
          Log out
        </button>
      </div>
    </nav>
  );
}

export default Navbar;
