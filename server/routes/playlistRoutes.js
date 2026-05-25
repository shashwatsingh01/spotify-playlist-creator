const express = require('express');
const {
  createPlaylist,
  getHistory,
} = require('../controllers/playlistController');

const router = express.Router();

router.post('/create', createPlaylist);
router.get('/history/:userId', getHistory);

module.exports = router;
