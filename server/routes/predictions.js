const express = require('express');
const { format } = require('date-fns');
const Prediction = require('../models/Prediction');
const Match = require('../models/Match');
const { requireAuth } = require('../middleware/authMiddleware');

const router = express.Router();

const VALID_TYPES = ['ms1', 'msX', 'ms2', 'kgVar', 'kgYok', 'alt25', 'ust25'];

// GET /api/predictions/me?date=YYYY-MM-DD
// Giriş yapan kullanıcının belirli tarihteki tahminleri
router.get('/me', requireAuth, async (req, res) => {
  const date = req.query.date ?? format(new Date(), 'yyyy-MM-dd');

  // Tarihe ait match ID'lerini bul, sonra o maçlara ait tahminleri çek
  const matchIds = await Match.find({ matchDate: date }).select('_id').lean();
  const ids = matchIds.map((m) => m._id);

  const predictions = await Prediction.find({
    userId: req.user.id,
    matchId: { $in: ids },
  })
    .select('-__v -snapshot')
    .lean();

  res.json(predictions);
});

// POST /api/predictions
// Yeni tahmin oluştur
router.post('/', requireAuth, async (req, res) => {
  const { matchId, predictionType } = req.body;

  if (!matchId || !predictionType) {
    return res.status(400).json({ error: 'matchId ve predictionType zorunludur.' });
  }
  if (!VALID_TYPES.includes(predictionType)) {
    return res.status(400).json({ error: 'Geçersiz tahmin türü.' });
  }

  const match = await Match.findById(matchId).lean();
  if (!match) return res.status(404).json({ error: 'Maç bulunamadı.' });
  if (match.status !== 'scheduled') {
    return res.status(409).json({ error: 'Maç başladı veya bitti, tahmin yapılamaz.' });
  }
  if (new Date() >= new Date(match.kickoffTime)) {
    return res.status(409).json({ error: 'Tahmin süresi doldu.' });
  }

  // Aynı kullanıcı + maç için unique index — çift tahmin engellenir
  const existing = await Prediction.findOne({ userId: req.user.id, matchId });
  if (existing) {
    return res.status(409).json({ error: 'Bu maç için zaten bir tahmin yaptınız. Güncellemek için PATCH kullanın.' });
  }

  const oddsAtTime = match.odds?.[predictionType] ?? 0;

  const prediction = await Prediction.create({
    userId: req.user.id,
    matchId,
    snapshot: {
      homeTeam: match.homeTeam,
      awayTeam: match.awayTeam,
      league: match.league,
      kickoffTime: match.kickoffTime,
    },
    predictionType,
    oddsAtTime,
  });

  res.status(201).json(prediction);
});

// PATCH /api/predictions/:id
// Mevcut tahmini güncelle (maç başlamadıysa)
router.patch('/:id', requireAuth, async (req, res) => {
  const { predictionType } = req.body;

  if (!predictionType || !VALID_TYPES.includes(predictionType)) {
    return res.status(400).json({ error: 'Geçerli bir predictionType gönderin.' });
  }

  const prediction = await Prediction.findById(req.params.id);
  if (!prediction) return res.status(404).json({ error: 'Tahmin bulunamadı.' });
  if (String(prediction.userId) !== req.user.id) {
    return res.status(403).json({ error: 'Bu tahmin size ait değil.' });
  }

  const match = await Match.findById(prediction.matchId).lean();
  if (!match || match.status !== 'scheduled' || new Date() >= new Date(match.kickoffTime)) {
    return res.status(409).json({ error: 'Tahmin artık düzenlenemez.' });
  }

  prediction.predictionType = predictionType;
  prediction.oddsAtTime = match.odds?.[predictionType] ?? 0;
  await prediction.save();

  res.json(prediction);
});

module.exports = router;
