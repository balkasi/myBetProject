const mongoose = require('mongoose');

// ── Ana Schema ────────────────────────────────────────────────────────────────
// Her periyot + kullanıcı için bir kayıt tutulur.
// Cron job bittikten sonra tüm kayıtlar upsert ile yenilenir.
//
// period örnekleri:
//   "alltime"          → Tüm zamanlar
//   "monthly_2026-05"  → Mayıs 2026
//   "weekly_2026-W22"  → 22. hafta 2026
const leaderboardSchema = new mongoose.Schema(
  {
    period: {
      type: String,
      required: true,
      // Örn: "alltime", "monthly_2026-05", "weekly_2026-W22"
    },

    rank: { type: Number, required: true, min: 1 },

    // User referansı — populate ile genişletilebilir
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },

    // Denormalize alanlar — leaderboard sorgusu User join'i gerektirmez
    username: { type: String, required: true },
    avatarUrl: { type: String, default: '' },
    points: { type: Number, required: true, default: 0 },
    predictionCount: { type: Number, default: 0 },
    correctCount: { type: Number, default: 0 },

    // Bu kayıt ne zaman hesaplandı
    rebuiltAt: { type: Date, default: Date.now },
  },
  {
    timestamps: false, // rebuiltAt yeterli
  }
);

// ── Indexler ──────────────────────────────────────────────────────────────────

// Unique: Bir kullanıcı bir periyotta tek bir sıra kaydına sahip olur.
// Upsert işlemleri bu index sayesinde güvenle çalışır.
leaderboardSchema.index({ period: 1, userId: 1 }, { unique: true });

// Leaderboard listeleme: Periyota göre filtrele, puana göre sırala
leaderboardSchema.index({ period: 1, rank: 1 });

// Kullanıcının kendi sırasını bul (profil sayfası)
leaderboardSchema.index({ userId: 1, period: 1 });

// ── Static: Leaderboard yeniden oluştur ──────────────────────────────────────
leaderboardSchema.statics.rebuild = async function (period, pointsField) {
  const User = mongoose.model('User');

  const users = await User.find({ isActive: true })
    .select(`username avatarUrl ${pointsField} predictionCount correctCount`)
    .sort({ [pointsField]: -1 })
    .limit(500)
    .lean();

  if (users.length === 0) return;

  const now = new Date();
  const ops = users.map((user, index) => ({
    updateOne: {
      filter: { period, userId: user._id },
      update: {
        $set: {
          rank: index + 1,
          username: user.username,
          avatarUrl: user.avatarUrl ?? '',
          points: user[pointsField] ?? 0,
          predictionCount: user.predictionCount ?? 0,
          correctCount: user.correctCount ?? 0,
          rebuiltAt: now,
        },
      },
      upsert: true,
    },
  }));

  await mongoose.model('Leaderboard').bulkWrite(ops, { ordered: false });
  console.log(`[Leaderboard] "${period}" periyotu güncellendi (${users.length} kullanıcı).`);
};

// ── Static: 3 periyot birden yeniden oluştur ─────────────────────────────────
leaderboardSchema.statics.rebuildAll = async function () {
  const { format, getISOWeek, getYear } = require('date-fns');
  const now = new Date();

  const monthly = `monthly_${format(now, 'yyyy-MM')}`;
  const weekly = `weekly_${getYear(now)}-W${String(getISOWeek(now)).padStart(2, '0')}`;

  await Promise.all([
    mongoose.model('Leaderboard').rebuild('alltime', 'totalPoints'),
    mongoose.model('Leaderboard').rebuild(monthly, 'monthlyPoints'),
    mongoose.model('Leaderboard').rebuild(weekly, 'weeklyPoints'),
  ]);
};

// ── Static: Manuel sezon sıfırlama (Admin butonundan tetiklenir) ──────────────
leaderboardSchema.statics.resetSeason = async function (adminUserId) {
  const User = mongoose.model('User');

  // Tüm kullanıcıların haftalık ve aylık puanlarını sıfırla
  await User.updateMany(
    {},
    { $set: { weeklyPoints: 0, monthlyPoints: 0 } }
  );

  // Eski haftalık ve aylık leaderboard kayıtlarını temizle
  await mongoose.model('Leaderboard').deleteMany({
    period: { $ne: 'alltime' },
  });

  // Sıfırlamanın ardından leaderboard'u yenile
  await mongoose.model('Leaderboard').rebuildAll();

  console.log(`[Leaderboard] Sezon sıfırlandı. Admin: ${adminUserId}`);
};

const Leaderboard = mongoose.model('Leaderboard', leaderboardSchema);
module.exports = Leaderboard;
