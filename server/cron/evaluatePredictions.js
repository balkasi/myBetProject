const axios = require('axios');
const { format, subDays } = require('date-fns');
const { toZonedTime } = require('date-fns-tz');
const Match = require('../models/Match');
const Prediction = require('../models/Prediction');
const User = require('../models/User');
const Leaderboard = require('../models/Leaderboard');
const { notifyAllUsers } = require('../helpers/fcm');

const TIMEZONE = 'Europe/Istanbul';
const API_BASE = 'https://v3.football.api-sports.io';

function buildResult(homeGoals, awayGoals) {
  if (homeGoals === null || awayGoals === null) return null;
  const total = homeGoals + awayGoals;
  const ms = homeGoals > awayGoals ? '1' : homeGoals < awayGoals ? '2' : 'X';
  const kg = homeGoals > 0 && awayGoals > 0;
  return { ms, kg, total };
}

function evaluatePrediction(predictionType, result) {
  const { ms, kg, total } = result;
  switch (predictionType) {
    case 'ms1':   return ms === '1';
    case 'msX':   return ms === 'X';
    case 'ms2':   return ms === '2';
    case 'kgVar': return kg === true;
    case 'kgYok': return kg === false;
    case 'alt25': return total !== null && total < 2.5;
    case 'ust25': return total !== null && total > 2.5;
    default:      return false;
  }
}

async function evaluateAndNotify() {
  const nowInTurkey = toZonedTime(new Date(), TIMEZONE);
  const yesterday = subDays(nowInTurkey, 1);
  const dateStr = format(yesterday, 'yyyy-MM-dd');

  console.log(`[evaluateAndNotify] Tarih: ${dateStr}`);

  // Dünkü bitmemiş/live maçları API'den çek
  const apiRes = await axios.get(`${API_BASE}/fixtures`, {
    params: { date: dateStr, status: 'FT-AET-PEN', timezone: 'Europe/Istanbul' },
    headers: { 'x-apisports-key': process.env.API_FOOTBALL_KEY },
    timeout: 15000,
  });

  const fixtures = apiRes.data.response ?? [];
  console.log(`[evaluateAndNotify] ${fixtures.length} bitmiş maç.`);

  // İptal edilen maçları da işle
  const cancelledMatches = await Match.find({
    matchDate: dateStr,
    status: 'cancelled',
  }).select('_id').lean();

  // İptal edilen maçlara ait pending tahminleri iptal et (puan yok)
  if (cancelledMatches.length > 0) {
    const cancelledIds = cancelledMatches.map((m) => m._id);
    await Prediction.updateMany(
      { matchId: { $in: cancelledIds }, status: 'pending' },
      { $set: { status: 'cancelled', pointsEarned: 0 } }
    );
    console.log(`[evaluateAndNotify] ${cancelledMatches.length} iptal maç işlendi.`);
  }

  // Biten maçları işle
  const userPointDeltas = {}; // { userId: totalDelta }
  const userCorrectDeltas = {};

  for (const fixture of fixtures) {
    const apiFixtureId = fixture.fixture.id;
    const homeGoals = fixture.goals.home;
    const awayGoals = fixture.goals.away;

    const match = await Match.findOne({ apiFixtureId }).select('_id status').lean();
    if (!match) continue;

    const result = buildResult(homeGoals, awayGoals);
    if (!result) continue;

    // Maçı güncelle
    await Match.findByIdAndUpdate(match._id, {
      status: 'finished',
      'score.home': homeGoals,
      'score.away': awayGoals,
      result,
    });

    // Bu maça ait pending tahminleri çek ve değerlendir
    const predictions = await Prediction.find({
      matchId: match._id,
      status: 'pending',
    }).lean();

    const predictionOps = predictions.map((pred) => {
      const won = evaluatePrediction(pred.predictionType, result);
      const pointsEarned = won ? pred.oddsAtTime : 0;

      if (!userPointDeltas[pred.userId]) userPointDeltas[pred.userId] = 0;
      if (!userCorrectDeltas[pred.userId]) userCorrectDeltas[pred.userId] = 0;

      userPointDeltas[pred.userId] += pointsEarned;
      if (won) userCorrectDeltas[pred.userId] += 1;

      return {
        updateOne: {
          filter: { _id: pred._id },
          update: {
            $set: {
              status: won ? 'won' : 'lost',
              pointsEarned,
            },
          },
        },
      };
    });

    if (predictionOps.length > 0) {
      await Prediction.bulkWrite(predictionOps, { ordered: false });
    }
  }

  // Kullanıcı puanlarını bulk güncelle
  const userOps = Object.entries(userPointDeltas).map(([userId, delta]) => ({
    updateOne: {
      filter: { _id: userId },
      update: {
        $inc: {
          totalPoints: delta,
          weeklyPoints: delta,
          monthlyPoints: delta,
          correctCount: userCorrectDeltas[userId] ?? 0,
        },
      },
    },
  }));

  if (userOps.length > 0) {
    await User.bulkWrite(userOps, { ordered: false });
    console.log(`[evaluateAndNotify] ${userOps.length} kullanıcı puanı güncellendi.`);
  }

  // Leaderboard'u yeniden hesapla
  await Leaderboard.rebuildAll();

  // FCM: Tüm kullanıcılara "Sonuçları kontrol et" bildirimi gönder
  await notifyAllUsers({
    title: '⚽ Sonuçlar açıklandı!',
    body: 'Dünün maç sonuçları belli oldu. Tahminlerini kontrol et!',
    data: { screen: 'Predictions' },
  });

  console.log('[evaluateAndNotify] Tamamlandı.');
}

module.exports = { evaluateAndNotify };
