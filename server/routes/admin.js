const express = require('express');
const mongoose = require('mongoose');
const User = require('../models/User');
const Match = require('../models/Match');
const Prediction = require('../models/Prediction');
const Leaderboard = require('../models/Leaderboard');
const { requireAuth, requireAdmin } = require('../middleware/authMiddleware');

const router = express.Router();

// Tüm admin route'ları auth + admin kontrolünden geçer
router.use(requireAuth, requireAdmin);

// ── GET /api/admin/stats ──────────────────────────────────────────────────────
router.get('/stats', async (_req, res) => {
  const today = new Date().toISOString().slice(0, 10);

  const [totalUsers, totalMatches, todayMatches, totalPredictions, pointsAgg] =
    await Promise.all([
      User.countDocuments({ role: 'user' }),
      Match.countDocuments(),
      Match.countDocuments({ matchDate: today }),
      Prediction.countDocuments(),
      Prediction.aggregate([
        { $match: { status: 'won' } },
        { $group: { _id: null, total: { $sum: '$pointsEarned' } } },
      ]),
    ]);

  res.json({
    totalUsers,
    totalMatches,
    todayMatches,
    totalPredictions,
    totalPointsDistributed: pointsAgg[0]?.total?.toFixed(2) ?? '0.00',
  });
});

// ── GET /api/admin/users?search=&page=&limit= ─────────────────────────────────
router.get('/users', async (req, res) => {
  const search = req.query.search?.trim() ?? '';
  const page = Math.max(1, parseInt(req.query.page ?? '1', 10));
  const limit = Math.min(50, parseInt(req.query.limit ?? '20', 10));
  const skip = (page - 1) * limit;

  const filter = { role: 'user' };

  if (search) {
    filter.$or = [
      { username: { $regex: search, $options: 'i' } },
      { firstName: { $regex: search, $options: 'i' } },
      { lastName: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
      { phone: { $regex: search, $options: 'i' } },
    ];
  }

  const [users, total] = await Promise.all([
    User.find(filter)
      .select(User.ADMIN_FIELDS)
      .sort({ totalPoints: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    User.countDocuments(filter),
  ]);

  res.json({
    users,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});

// ── GET /api/admin/users/:id ──────────────────────────────────────────────────
router.get('/users/:id', async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ error: 'Geçersiz kullanıcı ID.' });
  }

  const user = await User.findById(req.params.id)
    .select(User.ADMIN_FIELDS)
    .lean();

  if (!user) return res.status(404).json({ error: 'Kullanıcı bulunamadı.' });

  res.json(user);
});

// ── GET /api/admin/users/:id/predictions?page= ───────────────────────────────
router.get('/users/:id/predictions', async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ error: 'Geçersiz kullanıcı ID.' });
  }

  const page = Math.max(1, parseInt(req.query.page ?? '1', 10));
  const limit = 20;
  const skip = (page - 1) * limit;

  const [predictions, total] = await Promise.all([
    Prediction.find({ userId: req.params.id })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .select('-__v')
      .lean(),
    Prediction.countDocuments({ userId: req.params.id }),
  ]);

  res.json({
    predictions,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});

// ── PATCH /api/admin/users/:id/suspend ───────────────────────────────────────
router.patch('/users/:id/suspend', async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ error: 'Geçersiz kullanıcı ID.' });
  }

  const user = await User.findById(req.params.id);
  if (!user) return res.status(404).json({ error: 'Kullanıcı bulunamadı.' });
  if (user.role === 'admin') return res.status(403).json({ error: 'Admin hesabı askıya alınamaz.' });

  user.isActive = !user.isActive;
  user.suspendedAt = user.isActive ? null : new Date();
  user.suspendedBy = user.isActive ? null : req.user.id;
  await user.save();

  res.json({
    success: true,
    isActive: user.isActive,
    message: user.isActive ? 'Hesap aktif edildi.' : 'Hesap askıya alındı.',
  });
});

// ── POST /api/admin/season/reset ─────────────────────────────────────────────
router.post('/season/reset', async (req, res) => {
  await Leaderboard.resetSeason(req.user.id);
  res.json({ success: true, message: 'Sezon sıfırlandı. Haftalık ve aylık puanlar temizlendi.' });
});

module.exports = router;
