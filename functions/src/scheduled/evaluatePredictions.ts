import * as admin from 'firebase-admin';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { format, subDays } from 'date-fns';
import { toZonedTime } from 'date-fns-tz';
import { fetchFinishedFixtures } from '../helpers/apiFootball';
import { buildMatchResult, evaluatePrediction } from '../helpers/predictionEvaluator';
import { rebuildLeaderboard } from '../helpers/leaderboard';
import { Prediction } from '../types';

const db = admin.firestore();
const TIMEZONE = 'Europe/Istanbul';

// Her gün 02:00 (Istanbul) — dünün bitmiş maçlarını çeker, tahminleri hesaplar.
// 21:45 başlayan + uzatmalar = en geç 23:45 biter. 02:00 tüm senaryoları kapsar.
export const evaluateDailyPredictions = onSchedule(
  {
    schedule: '0 2 * * *',
    timeZone: TIMEZONE,
    secrets: ['API_FOOTBALL_KEY'],
  },
  async () => {
    const nowInTurkey = toZonedTime(new Date(), TIMEZONE);
    // 02:00'da çalışıyoruz, dün = bir gün önce
    const yesterday = subDays(nowInTurkey, 1);
    const dateStr = format(yesterday, 'yyyy-MM-dd');

    console.log(`[evaluatePredictions] Değerlendirilen tarih: ${dateStr}`);

    const finishedFixtures = await fetchFinishedFixtures(dateStr);
    console.log(`[evaluatePredictions] ${finishedFixtures.length} biten maç.`);

    const userPointDeltas: Record<string, number> = {};

    for (const fixture of finishedFixtures) {
      const matchId = String(fixture.fixture.id);
      const homeGoals = fixture.goals.home;
      const awayGoals = fixture.goals.away;

      const result = buildMatchResult(homeGoals, awayGoals);
      if (!result) {
        console.warn(`[evaluatePredictions] Skor eksik: ${matchId}`);
        continue;
      }

      // Maçı Firestore'da güncelle
      const matchRef = db.collection('matches').doc(matchId);
      await matchRef.update({
        status: 'finished',
        'score.home': homeGoals,
        'score.away': awayGoals,
        result,
        updatedAt: admin.firestore.Timestamp.now(),
      });

      // Bu maça ait bekleyen tahminleri çek
      const predictionsSnap = await db
        .collection('predictions')
        .where('matchId', '==', matchId)
        .where('status', '==', 'pending')
        .get();

      if (predictionsSnap.empty) continue;

      const predBatch = db.batch();

      for (const doc of predictionsSnap.docs) {
        const prediction = doc.data() as Prediction;
        const won = evaluatePrediction(prediction.predictionType, result);
        const pointsEarned = won ? prediction.oddsAtTime : 0;

        predBatch.update(doc.ref, {
          status: won ? 'won' : 'lost',
          pointsEarned,
          updatedAt: admin.firestore.Timestamp.now(),
        });

        // Kullanıcı puan deltasını biriktir (tek batch write için)
        if (!userPointDeltas[prediction.userId]) {
          userPointDeltas[prediction.userId] = 0;
        }
        userPointDeltas[prediction.userId] += pointsEarned;
      }

      await predBatch.commit();
      console.log(
        `[evaluatePredictions] ${matchId}: ${predictionsSnap.size} tahmin değerlendirildi.`
      );
    }

    // Kullanıcı puanlarını güncelle
    await updateUserPoints(userPointDeltas);

    // Leaderboard'u yeniden hesapla
    await rebuildLeaderboard();

    console.log('[evaluatePredictions] Tamamlandı.');
  }
);

async function updateUserPoints(deltas: Record<string, number>): Promise<void> {
  if (Object.keys(deltas).length === 0) return;

  const batch = db.batch();

  for (const [userId, delta] of Object.entries(deltas)) {
    const userRef = db.collection('users').doc(userId);
    batch.update(userRef, {
      totalPoints: admin.firestore.FieldValue.increment(delta),
      weeklyPoints: admin.firestore.FieldValue.increment(delta),
      monthlyPoints: admin.firestore.FieldValue.increment(delta),
      // correctCount artışı prediction'lardan ayrı hesaplanır
      updatedAt: admin.firestore.Timestamp.now(),
    });
  }

  await batch.commit();
  console.log(`[updateUserPoints] ${Object.keys(deltas).length} kullanıcı güncellendi.`);
}
