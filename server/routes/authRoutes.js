const express = require('express');
const {
  login,
  callback,
  getMe,
  logout,
} = require('../controllers/authController');

const router = express.Router();

router.get('/login', login);
router.get('/callback', callback);
router.get('/me/:userId', getMe);
router.post('/logout/:userId', logout);

module.exports = router;
