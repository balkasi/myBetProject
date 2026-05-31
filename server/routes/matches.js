const express = require('express');
const { format } = require('date-fns');
const Match = require('../models/Match');
const { requireAuth } = require('../middleware/authMiddleware');

const router = express.Router();

// GET /api/matches?date=YYYY-MM-DD
// Belirli tarihin maçlarını döner (varsayılan: bugün)
router.get('/', requireAuth, async (req, res) => {
  const date = req.query.date ?? format(new Date(), 'yyyy-MM-dd');

  // Basit format kontrolü
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return res.status(400).json({ error: 'Geçersiz tarih formatı. YYYY-MM-DD kullanın.' });
  }

  const matches = await Match.find({ matchDate: date })
    .select('-__v')
    .sort({ kickoffTime: 1 })
    .lean();

  res.json(matches);
});

module.exports = router;
