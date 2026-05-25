const crypto = require('crypto');
const User = require('../models/User');
const {
  FRONTEND_URL,
  REDIRECT_URI,
  SPOTIFY_CLIENT_ID,
} = require('../config/env');
const {
  exchangeCodeForTokens,
  getUserProfile,
} = require('../utils/spotifyApi');

const OAUTH_STATE_COOKIE = 'spotify_oauth_state';
const OAUTH_STATE_MAX_AGE_MS = 10 * 60 * 1000;

const SCOPES = [
  'user-read-private',
  'user-read-email',
  'playlist-modify-public',
  'playlist-modify-private',
].join(' ');

const cookieOptions = {
  httpOnly: true,
  maxAge: OAUTH_STATE_MAX_AGE_MS,
  sameSite: 'lax',
  path: '/',
};

const login = (req, res) => {
  try {
    const state = crypto.randomBytes(16).toString('hex');

    res.cookie(OAUTH_STATE_COOKIE, state, cookieOptions);

    const params = new URLSearchParams({
      response_type: 'code',
      client_id: SPOTIFY_CLIENT_ID,
      scope: SCOPES,
      redirect_uri: REDIRECT_URI,
      state,
    });

    res.redirect(`https://accounts.spotify.com/authorize?${params.toString()}`);
  } catch (error) {
    console.error('Login error:', error.message);
    res.redirect(
      `${FRONTEND_URL}/?error=${encodeURIComponent('Failed to initiate login')}`
    );
  }
};

const callback = async (req, res) => {
  try {
    const { code, state, error } = req.query;
    const cookieState = req.cookies[OAUTH_STATE_COOKIE];

    if (error) {
      res.clearCookie(OAUTH_STATE_COOKIE, { path: '/' });
      return res.redirect(
        `${FRONTEND_URL}/?error=${encodeURIComponent(error)}`
      );
    }

    if (!code || !state) {
      res.clearCookie(OAUTH_STATE_COOKIE, { path: '/' });
      return res.redirect(
        `${FRONTEND_URL}/?error=${encodeURIComponent('Missing authorization code or state')}`
      );
    }

    if (!cookieState || cookieState !== state) {
      res.clearCookie(OAUTH_STATE_COOKIE, { path: '/' });
      return res.redirect(
        `${FRONTEND_URL}/?error=${encodeURIComponent('Invalid or expired OAuth state. Please try logging in again.')}`
      );
    }

    res.clearCookie(OAUTH_STATE_COOKIE, { path: '/' });

    const tokens = await exchangeCodeForTokens(code);
    const profile = await getUserProfile(tokens.accessToken);

    const tokenExpiry = new Date(Date.now() + tokens.expiresIn * 1000);

    const user = await User.findOneAndUpdate(
      { spotifyId: profile.id },
      {
        spotifyId: profile.id,
        displayName: profile.display_name || 'Spotify User',
        email: profile.email || '',
        profileImage: profile.images?.[0]?.url || '',
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        tokenExpiry,
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    res.redirect(`${FRONTEND_URL}/dashboard?userId=${user._id}`);
  } catch (error) {
    console.error('Callback error:', error.message);
    res.clearCookie(OAUTH_STATE_COOKIE, { path: '/' });
    res.redirect(
      `${FRONTEND_URL}/?error=${encodeURIComponent(error.message || 'Authentication failed')}`
    );
  }
};

const getMe = async (req, res) => {
  try {
    const { userId } = req.params;

    const user = await User.findById(userId).select(
      '-accessToken -refreshToken'
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    res.json({
      success: true,
      user: {
        id: user._id,
        spotifyId: user.spotifyId,
        displayName: user.displayName,
        email: user.email,
        profileImage: user.profileImage,
      },
    });
  } catch (error) {
    console.error('GetMe error:', error.message);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch user',
    });
  }
};

const logout = async (req, res) => {
  try {
    const { userId } = req.params;

    await User.findByIdAndDelete(userId);

    res.json({
      success: true,
      message: 'Logged out successfully',
    });
  } catch (error) {
    console.error('Logout error:', error.message);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to logout',
    });
  }
};

module.exports = {
  login,
  callback,
  getMe,
  logout,
};
