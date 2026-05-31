const express = require('express');
const Leaderboard = require('../models/Leaderboard');
const { requireAuth } = require('../middleware/authMiddleware');

const router = express.Router();

const PAGE_SIZE = 50;

// GET /api/leaderboard/:period?page=1
// Sıralama listesi — sayfalı
router.get('/:period', requireAuth, async (req, res) => {
  const { period } = req.params;
  const page = Math.max(1, parseInt(req.query.page ?? '1', 10));
  const skip = (page - 1) * PAGE_SIZE;

  const [entries, total] = await Promise.all([
    Leaderboard.find({ period })
      .sort({ rank: 1 })
      .skip(skip)
      .limit(PAGE_SIZE)
      .select('-_id -__v -userId')   // userId gizli — sadece username gösterilir
      .lean(),
    Leaderboard.countDocuments({ period }),
  ]);

  res.json({
    entries,
    pagination: {
      page,
      pageSize: PAGE_SIZE,
      total,
      totalPages: Math.ceil(total / PAGE_SIZE),
    },
  });
});

// GET /api/leaderboard/:period/me
// Giriş yapan kullanıcının bu periyottaki sırası
router.get('/:period/me', requireAuth, async (req, res) => {
  const { period } = req.params;

  const entry = await Leaderboard.findOne({ period, userId: req.user.id })
    .select('rank points predictionCount correctCount rebuiltAt')
    .lean();

  if (!entry) {
    return res.json({ rank: null, points: 0, predictionCount: 0, correctCount: 0 });
  }

  res.json(entry);
});

module.exports = router;
