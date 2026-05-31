const express = require('express');
const jwt = require('jsonwebtoken');
const User = require('../models/User');

const router = express.Router();

function signToken(userId, role) {
  return jwt.sign(
    { userId, role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN ?? '30d' }
  );
}

// ── POST /api/auth/register ───────────────────────────────────────────────────
router.post('/register', async (req, res) => {
  const { firstName, lastName, username, email, phone, password, kvkkVersion } = req.body;

  if (!firstName || !lastName || !username || !email || !phone || !password || !kvkkVersion) {
    return res.status(400).json({ error: 'Tüm alanlar zorunludur.' });
  }

  // Kullanıcı adı ve e-posta benzersizliği — tek sorguda
  const existing = await User.findOne({
    $or: [
      { username: username.trim().toLowerCase() },
      { email: email.trim().toLowerCase() },
    ],
  }).select('username email').lean();

  if (existing) {
    const conflict =
      existing.username === username.trim().toLowerCase()
        ? 'Bu kullanıcı adı zaten alınmış.'
        : 'Bu e-posta adresi zaten kayıtlı.';
    return res.status(409).json({ error: conflict });
  }

  const user = new User({
    firstName: firstName.trim(),
    lastName: lastName.trim(),
    username: username.trim().toLowerCase(),
    email: email.trim().toLowerCase(),
    phone: phone.trim(),
    passwordHash: password, // pre-save hook bcrypt ile hashler
    kvkkApprovedAt: new Date(),
    kvkkVersion,
  });

  await user.save();

  const token = signToken(user._id, user.role);

  res.status(201).json({
    success: true,
    token,
    user: {
      id: user._id,
      username: user.username,
      avatarUrl: user.avatarUrl,
      totalPoints: user.totalPoints,
    },
  });
});

// ── POST /api/auth/login ──────────────────────────────────────────────────────
router.post('/login', async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'E-posta ve şifre zorunludur.' });
  }

  // passwordHash alanı select:false — açıkça seçilmesi gerekir
  const user = await User.findOne({ email: email.trim().toLowerCase() })
    .select('+passwordHash');

  if (!user) {
    return res.status(401).json({ error: 'E-posta veya şifre hatalı.' });
  }
  if (!user.isActive) {
    return res.status(403).json({ error: 'Hesabınız askıya alınmıştır.' });
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    return res.status(401).json({ error: 'E-posta veya şifre hatalı.' });
  }

  user.lastLoginAt = new Date();
  await user.save();

  const token = signToken(user._id, user.role);

  res.json({
    success: true,
    token,
    user: {
      id: user._id,
      username: user.username,
      avatarUrl: user.avatarUrl,
      totalPoints: user.totalPoints,
      rank: user.rank,
    },
  });
});

// ── GET /api/auth/check-username ──────────────────────────────────────────────
// Kullanıcı adı canlı kontrol (RegisterScreen live preview için)
router.get('/check-username', async (req, res) => {
  const { username } = req.query;

  if (!username || username.trim().length < 3) {
    return res.json({ available: false });
  }

  const exists = await User.findOne({
    username: username.trim().toLowerCase(),
  }).select('_id').lean();

  res.json({ available: !exists });
});

module.exports = router;
