const mongoose = require('mongoose');

// ── Sub-schema: Maç anlık kopyası ────────────────────────────────────────────
// Maç silinse veya değişse bile tahmin geçmişi doğru görünmeye devam eder.
const snapshotSchema = new mongoose.Schema(
  {
    homeTeam: { type: String, required: true },
    awayTeam: { type: String, required: true },
    league: { type: String, required: true },
    kickoffTime: { type: Date, required: true },
  },
  { _id: false }
);

// ── Ana Schema ────────────────────────────────────────────────────────────────
const predictionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    matchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Match',
      required: true,
    },

    // Tahmin yapıldığı andaki maç bilgisi (denormalize kopya)
    snapshot: { type: snapshotSchema, required: true },

    // Tahmin türü
    predictionType: {
      type: String,
      enum: ['ms1', 'msX', 'ms2', 'kgVar', 'kgYok', 'alt25', 'ust25'],
      required: true,
    },

    // Tahmin anındaki oran — sonradan değişse bile bu değer kullanılır
    oddsAtTime: {
      type: Number,
      required: true,
      min: [1.0, 'Oran 1.0\'dan küçük olamaz.'],
    },

    // pending   → Maç bitmedi
    // won       → Tahmin tuttu, puan verildi
    // lost      → Tahmin tutmadı
    // cancelled → Maç iptal edildi, puan yok
    status: {
      type: String,
      enum: ['pending', 'won', 'lost', 'cancelled'],
      default: 'pending',
    },

    // won ise oddsAtTime değeri, lost/cancelled ise 0
    pointsEarned: { type: Number, default: null },
  },
  {
    timestamps: true,
  }
);

// ── Indexler ──────────────────────────────────────────────────────────────────

// TEK TAHMİN KURALI — veritabanı düzeyinde garanti
// Aynı kullanıcı aynı maça ikinci kez tahmin yapamaz.
predictionSchema.index({ userId: 1, matchId: 1 }, { unique: true });

// 02:00 cron job: Bir maça ait tüm pending tahminleri çek
predictionSchema.index({ matchId: 1, status: 1 });

// Kullanıcı tahmin geçmişi sayfası (yeniden eskiye sıralı)
predictionSchema.index({ userId: 1, createdAt: -1 });

// Admin paneli: Kullanıcının tüm tahminlerini status'a göre filtrele
predictionSchema.index({ userId: 1, status: 1 });

// ── Pre-save Validation: Maç başlamadan önce mi? ──────────────────────────────
// Not: Bu kontrol servis katmanında da yapılır; bu hook ikinci bir güvencedir.
predictionSchema.pre('save', async function (next) {
  if (!this.isNew) return next(); // Güncelleme işlemlerinde skip

  const Match = mongoose.model('Match');
  const match = await Match.findById(this.matchId).select('status kickoffTime').lean();

  if (!match) return next(new Error('Maç bulunamadı.'));
  if (match.status !== 'scheduled') {
    return next(new Error('Maç başladı veya bitti, tahmin yapılamaz.'));
  }
  if (new Date() >= match.kickoffTime) {
    return next(new Error('Tahmin süresi doldu.'));
  }

  next();
});

const Prediction = mongoose.model('Prediction', predictionSchema);
module.exports = Prediction;
