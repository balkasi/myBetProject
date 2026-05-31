import * as admin from 'firebase-admin';
import { format, getISOWeek, getYear } from 'date-fns';
import { LeaderboardEntry } from '../types';

const db = admin.firestore();

// Leaderboard periyot anahtarlarını üretir
function getPeriodKeys(): { alltime: string; monthly: string; weekly: string } {
  const now = new Date();
  const month = format(now, 'yyyy-MM');
  const week = `${getYear(now)}-W${String(getISOWeek(now)).padStart(2, '0')}`;
  return { alltime: 'alltime', monthly: `monthly_${month}`, weekly: `weekly_${week}` };
}

// Tüm users koleksiyonunu totalPoints'e göre sıralar ve leaderboard'a yazar.
// Büyük kullanıcı tabanında bu fonksiyon Cloud Task'a taşınabilir.
export async function rebuildLeaderboard(): Promise<void> {
  const usersSnap = await db
    .collection('users')
    .where('isActive', '==', true)
    .orderBy('totalPoints', 'desc')
    .limit(500) // İlk 500 sıra — gerisi sayfalama ile
    .get();

  const periods = getPeriodKeys();
  const now = admin.firestore.Timestamp.now();

  for (const [periodKey, periodId] of Object.entries(periods)) {
    const pointsField =
      periodKey === 'alltime'
        ? 'totalPoints'
        : periodKey === 'monthly'
        ? 'monthlyPoints'
        : 'weeklyPoints';

    // Periyoda göre yeniden sırala
    const sorted = [...usersSnap.docs].sort(
      (a, b) => (b.data()[pointsField] ?? 0) - (a.data()[pointsField] ?? 0)
    );

    const batch = db.batch();

    sorted.forEach((doc, index) => {
      const data = doc.data();
      const entry: LeaderboardEntry = {
        rank: index + 1,
        userId: doc.id,
        username: data['username'],
        avatarUrl: data['avatarUrl'],
        points: data[pointsField] ?? 0,
        predictionCount: data['predictionCount'] ?? 0,
        correctCount: data['correctCount'] ?? 0,
        updatedAt: now,
      };

      const entryRef = db
        .collection('leaderboard')
        .doc(periodId)
        .collection('entries')
        .doc(doc.id);

      batch.set(entryRef, entry);
    });

    await batch.commit();
    console.log(`[leaderboard] ${periodId} güncellendi (${sorted.length} kullanıcı).`);
  }
}
